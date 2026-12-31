import express from 'express';
import cors from 'cors';
import productRoutes from './routes/productRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import inventoryRoutes from './routes/inventoryRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import { getStorageInfo } from './config/db.js';

export function createApiApp() {
  const app = express();

  const allowedOrigins = new Set(
    [
      process.env.APP_URL,
      'http://localhost:3000',
      'http://localhost:5173',
      'http://127.0.0.1:3000',
    ].filter(Boolean)
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin) || /\.run\.app$/.test(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: false,
    })
  );

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, storage: getStorageInfo() });
  });

  app.use('/api/products', productRoutes);
  app.use('/api/transactions', transactionRoutes);
  app.use('/api', inventoryRoutes);

  // Return JSON 404 only for unknown /api/* routes so SPA routes still fall through to Vite/index.html
  app.use('/api/*', notFoundHandler);
  app.use(errorHandler);

  return app;
}
