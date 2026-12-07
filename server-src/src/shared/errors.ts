export class GameError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly closeConnection = false,
  ) {
    super(message);
    this.name = 'GameError';
  }
}

export class ProtocolError extends GameError {
  constructor(message: string, closeConnection = true) {
    super(message, 'PROTOCOL_ERROR', closeConnection);
    this.name = 'ProtocolError';
  }
}

export class ValidationError extends GameError {
  constructor(message: string, code = 'VALIDATION_ERROR') {
    super(message, code, false);
    this.name = 'ValidationError';
  }
}

export class AuthenticationError extends GameError {
  constructor(message = 'authentication failed', closeConnection = false) {
    super(message, 'AUTHENTICATION_FAILED', closeConnection);
    this.name = 'AuthenticationError';
  }
}

export class NotFoundError extends GameError {
  constructor(message: string) {
    super(message, 'NOT_FOUND', false);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends GameError {
  constructor(message: string, code = 'CONFLICT') {
    super(message, code, false);
    this.name = 'ConflictError';
  }
}
