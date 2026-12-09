import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import apiRoutes from './routes/index.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

const app = express();

// Security & middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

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
