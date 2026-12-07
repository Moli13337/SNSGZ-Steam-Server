export interface MessageSender {
  sendFrame(frame: Uint8Array): void;
  close(): void;
}
