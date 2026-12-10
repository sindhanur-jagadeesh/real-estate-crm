import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import apiRoutes from './routes/index.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

const app = express();

// Security & middleware
app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    credentials: true
  })
);
app.use(express.json());
app.use(cookieParser());

// Root service info
app.get('/', (req, res) => {
  res.json({ name: 'Real Estate CRM API', version: '0.1.0', status: 'running' });
});

// API routes
app.use('/api', apiRoutes);

// 404 + centralised error handling
app.use(notFound);
app.use(errorHandler);

export default app;
