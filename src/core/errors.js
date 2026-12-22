export const EXIT_CODES = Object.freeze({
  OK: 0,
  ERROR: 1,
  USAGE: 2,
  VERIFICATION_FAILED: 3,
  NOT_FOUND: 4,
  PAYLOAD_TOO_LARGE: 5,
  TIMEOUT: 6,
});

export class HookForgeError extends Error {
  constructor(message, { code = 'HOOKFORGE_ERROR', exitCode = EXIT_CODES.ERROR, details = null } = {}) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.exitCode = exitCode;
    this.details = details;
  }
}

export class UsageError extends HookForgeError {
  constructor(message, details = null) {
    super(message, { code: 'USAGE_ERROR', exitCode: EXIT_CODES.USAGE, details });
  }
}

export class NotFoundError extends HookForgeError {
  constructor(message, details = null) {
    super(message, { code: 'NOT_FOUND', exitCode: EXIT_CODES.NOT_FOUND, details });
  }
}

export class PayloadTooLargeError extends HookForgeError {
  constructor(message, details = null) {
    super(message, {
      code: 'PAYLOAD_TOO_LARGE',
      exitCode: EXIT_CODES.PAYLOAD_TOO_LARGE,
      details,
    });
  }
}

export class VerificationError extends HookForgeError {
  constructor(message, details = null) {
    super(message, {
      code: 'VERIFICATION_FAILED',
      exitCode: EXIT_CODES.VERIFICATION_FAILED,
      details,
    });
  }
}

export class TimeoutError extends HookForgeError {
  constructor(message, details = null) {
    super(message, { code: 'TIMEOUT', exitCode: EXIT_CODES.TIMEOUT, details });
  }
}
