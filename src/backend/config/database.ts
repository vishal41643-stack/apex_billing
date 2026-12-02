import { PrismaClient } from '@prisma/client';
import { logger } from './logger.js';

export const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'error' },
    { emit: 'event', level: 'warn' },
  ],
});

prisma.$on('error', (e) => {
  logger.error({ error: e.message }, 'Database Error');
});

prisma.$on('warn', (e) => {
  logger.warn({ warning: e.message }, 'Database Warning');
});
