import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

import { validateEnv, getCorsOrigin } from './lib/env.js';
import authRoutes from './routes/auth.routes.js';
import projectRoutes from './routes/project.routes.js';
import commentRoutes from './routes/comment.routes.js';
import setupSocket from './socket/collaboration.js';
import setupTerminalSocket from './socket/terminal.js';

validateEnv();

const app = express();
const server = http.createServer(app);
const corsOrigin = getCorsOrigin();

app.use(cors({ origin: corsOrigin }));
app.use(express.json());

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/projects', commentRoutes);

// Socket setup
const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST']
  }
});

// Collaboration socket
setupSocket(io);

// Terminal socket
setupTerminalSocket(io);

const PORT = process.env.PORT || 5000;

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on http://127.0.0.1:${PORT}`);
});
