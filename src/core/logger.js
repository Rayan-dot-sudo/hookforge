const LEVELS = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
};

const COLORS = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
};

export function createLogger(options = {}) {
  const levelName = options.level ?? 'info';
  const threshold = LEVELS[levelName] ?? LEVELS.info;
  const json = Boolean(options.json);
  const useColor = options.color ?? (process.stdout.isTTY && !json);
  const stream = options.stream ?? process.stdout;

  function emit(level, message, meta) {
    if ((LEVELS[level] ?? LEVELS.info) < threshold) return;
    const timestamp = new Date().toISOString();

    if (json) {
      const payload = { ts: timestamp, level, msg: message };
      if (meta && Object.keys(meta).length > 0) payload.meta = meta;
      stream.write(`${JSON.stringify(payload)}\n`);
      return;
    }

    const color =
      level === 'error'
        ? COLORS.red
        : level === 'warn'
          ? COLORS.yellow
          : level === 'debug'
            ? COLORS.cyan
            : COLORS.green;

    const prefix = useColor
      ? `${COLORS.dim}${timestamp}${COLORS.reset} ${color}${level.toUpperCase().padEnd(5)}${COLORS.reset}`
      : `${timestamp} ${level.toUpperCase().padEnd(5)}`;

    const suffix = meta && Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
    stream.write(`${prefix} ${message}${suffix}\n`);
  }

  return {
    debug: (msg, meta) => emit('debug', msg, meta),
    info: (msg, meta) => emit('info', msg, meta),
    warn: (msg, meta) => emit('warn', msg, meta),
    error: (msg, meta) => emit('error', msg, meta),
  };
}
