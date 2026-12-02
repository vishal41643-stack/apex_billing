import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Server as SocketIOServer } from 'socket.io';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { apiRoutes } from './routes/index.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';

export const app = express();
export const server = http.createServer(app);

// Initialize Socket.IO with CORS for LAN clients
export const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  },
});

io.on('connection', (socket) => {
  logger.info({ socketId: socket.id }, 'LAN Client terminal connected via WebSocket');

  socket.on('disconnect', () => {
    logger.info({ socketId: socket.id }, 'LAN Client terminal disconnected');
  });
});

// Middleware Pipeline
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request Logging
app.use((req, _res, next) => {
  if (env.NODE_ENV !== 'test') {
    logger.info({ method: req.method, path: req.path, ip: req.ip }, 'Incoming Request');
  }
  next();
});

// API Routes
app.use('/api/v1', apiRoutes);

// Error Handling
app.use(notFoundHandler);
app.use(errorHandler);

// Start Server if not imported by test suite
if (process.env.NODE_ENV !== 'test') {
  server.listen(env.PORT, '0.0.0.0', () => {
    logger.info(`🚀 ApexBilling Server running on http://0.0.0.0:${env.PORT}`);
    logger.info(`📡 Accessible over LAN at port ${env.PORT}`);
  });
}
