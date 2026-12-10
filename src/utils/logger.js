const write = (level, message, context = {}) => {
    const entry = {
        ...context,
        timestamp: new Date().toISOString(),
        level,
        message,
    };

    const output = JSON.stringify(entry);
    if (level === 'error') {
        console.error(output);
    } else if (level === 'warn') {
        console.warn(output);
    } else {
        console.log(output);
    }
};

export const logger = {
    info: (message, context) => write('info', message, context),
    warn: (message, context) => write('warn', message, context),
    error: (message, context) => write('error', message, context),
};
