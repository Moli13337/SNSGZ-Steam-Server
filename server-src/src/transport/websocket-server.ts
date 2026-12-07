import { randomUUID } from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import type { ServerConfig } from '../config.js';
import type { Logger } from '../shared/logger.js';
import { GameError, ProtocolError } from '../shared/errors.js';
import { FrameDecoder } from '../protocol/frame.js';
import { GameSession } from '../application/game-session.js';
import type { MessageRegistry } from '../application/message-registry.js';
import type { SessionRegistry } from '../application/session-registry.js';
import type { Clock } from '../application/ports/clock.js';
import { CG_MESSAGE_NAMES, GC_MESSAGE_NAMES } from '../protocol/message-ids.js';
import { DISCONNECT_CODE, GC_DISCONNECT } from '../protocol/system.js';

interface ConnectionState {
  readonly session: GameSession;
  readonly decoder: FrameDecoder;
  queue: Promise<void>;
}

export class GameWebSocketServer {
  private wss: WebSocketServer | null = null;
  private readonly connections = new Map<WebSocket, ConnectionState>();
  private heartbeatTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly config: ServerConfig,
    private readonly registry: MessageRegistry,
    private readonly sessions: SessionRegistry,
    private readonly clock: Clock,
    private readonly logger: Logger,
  ) {}

  attach(httpServer: HttpServer): void {
    if (this.wss) throw new Error('WebSocket server already attached');
    this.wss = new WebSocketServer({ noServer: true, maxPayload: this.config.maxFrameBytes });
    httpServer.on('upgrade', (request, socket, head) => {
      const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
      if (pathname !== '/ws') {
        socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
      const origin = request.headers.origin;
      if (origin && !this.isOriginAllowed(origin)) {
        this.logger.warn('websocket origin rejected', { origin });
        socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
      this.wss?.handleUpgrade(request, socket, head, ws => {
        this.wss?.emit('connection', ws, request);
      });
    });

    this.wss.on('connection', (ws, request) => this.onConnection(ws, request.socket.remoteAddress));
    this.heartbeatTimer = setInterval(() => this.checkTimeouts(), 2_000);
    this.heartbeatTimer.unref();
  }

  async close(): Promise<void> {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;
    for (const state of this.connections.values()) state.session.close();
    this.connections.clear();
    this.sessions.clear();
    if (!this.wss) return;
    await new Promise<void>(resolve => {
      this.wss?.close(() => resolve());
      for (const client of this.wss?.clients ?? []) client.terminate();
    });
    this.wss = null;
  }

  connectionCount(): number {
    return this.connections.size;
  }

  private isOriginAllowed(origin: string): boolean {
    if (this.config.allowedOrigins.has(origin)) return true;
    try {
      const host = new URL(origin).hostname.toLowerCase();
      return [...this.config.allowedOrigins].some(allowed => {
        try {
          return new URL(allowed).hostname.toLowerCase() === host;
        } catch {
          return false;
        }
      });
    } catch {
      return false;
    }
  }

  private onConnection(ws: WebSocket, remoteAddress?: string): void {
    const connectionId = randomUUID();
    const logger = this.logger.child({ component: 'ws', connectionId });
    const session = new GameSession(
      connectionId,
      {
        sendFrame: frame => {
          if (ws.readyState === WebSocket.OPEN) ws.send(frame);
        },
        close: () => ws.close(1000),
      },
      remoteAddress ?? 'unknown',
      logger,
      this.clock.now(),
    );
    const state: ConnectionState = {
      session,
      decoder: new FrameDecoder(this.config.maxFrameBytes),
      queue: Promise.resolve(),
    };
    this.connections.set(ws, state);
    logger.info('connection opened', { remoteAddress: session.remoteAddress });

    ws.binaryType = 'nodebuffer';
    ws.on('message', (data, isBinary) => {
      if (!isBinary) {
        this.protocolFailure(state, new ProtocolError('text frames are not supported'));
        return;
      }
      const chunk = Array.isArray(data) ? Buffer.concat(data) : Buffer.from(data as Buffer);
      let frames;
      try {
        frames = state.decoder.push(chunk);
      } catch (error) {
        this.protocolFailure(state, error);
        return;
      }
      for (const frame of frames) this.enqueue(state, frame.messageId, frame.payload);
    });

    ws.on('pong', () => session.touch(this.clock.now()));
    ws.on('close', () => this.onClosed(ws));
    ws.on('error', error => {
      logger.warn('websocket error', { error: error.message });
      this.onClosed(ws);
    });
  }

  private enqueue(state: ConnectionState, messageId: number, payload: Uint8Array): void {
    const { session } = state;
    state.queue = state.queue.then(async () => {
      if (session.closed) return;
      session.touch(this.clock.now());
      this.logger.debug('message received', {
        connectionId: session.id,
        messageId,
        messageName: CG_MESSAGE_NAMES[messageId] ?? GC_MESSAGE_NAMES[messageId] ?? 'UNKNOWN_CG',
        payloadBytes: payload.byteLength,
      });
      const context = { session, logger: this.logger.child({ messageId }) };
      try {
        if (!session.isAuthenticated && !this.registry.isPublic(messageId)) {
          session.sendWith(GC_DISCONNECT, {
            code: DISCONNECT_CODE.AUTH_FAILED,
            message: 'not authenticated',
          });
          session.close();
          return;
        }
        const handled = await this.registry.dispatch(messageId, payload, context, context.logger);
        if (!handled) {
          this.logger.info('unhandled message', {
            connectionId: session.id,
            messageId,
            messageName: GC_MESSAGE_NAMES[messageId] ?? 'UNKNOWN',
            payloadBytes: payload.byteLength,
          });
        }
      } catch (error) {
        this.handleMessageError(state, messageId, error);
      }
    }).catch(error => {
      this.logger.error('message queue failure', { connectionId: session.id, error });
      session.close();
    });
  }

  private handleMessageError(state: ConnectionState, messageId: number, error: unknown): void {
    const gameError = error instanceof GameError ? error : null;
    this.logger.warn('message processing failed', {
      connectionId: state.session.id,
      messageId,
      error: error instanceof Error ? error.message : String(error),
      code: gameError?.code ?? 'INTERNAL_ERROR',
    });
    if (gameError?.closeConnection || error instanceof ProtocolError) {
      state.session.close();
    }
  }

  private protocolFailure(state: ConnectionState, error: unknown): void {
    this.logger.warn('frame decoding failed', {
      connectionId: state.session.id,
      error: error instanceof Error ? error.message : String(error),
    });
    state.session.close();
  }

  private onClosed(ws: WebSocket): void {
    const state = this.connections.get(ws);
    if (!state) return;
    this.connections.delete(ws);
    state.session.closed = true;
    this.sessions.remove(state.session);
    this.logger.info('connection closed', { connectionId: state.session.id });
  }

  private checkTimeouts(): void {
    const now = this.clock.now();
    for (const [ws, state] of this.connections) {
      if (state.session.closed) continue;
      if (now - state.session.lastSeenAt > this.config.heartbeatTimeoutMs) {
        this.logger.info('heartbeat timeout', { connectionId: state.session.id });
        state.session.close();
      } else if (ws.readyState === WebSocket.OPEN) {
        try { ws.ping(); } catch { state.session.close(); }
      }
    }
  }
}
