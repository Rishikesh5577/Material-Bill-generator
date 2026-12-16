import express from 'express';
import cors from 'cors';
import { authMiddleware } from './middleware/auth.js';
import authRoutes from './routes/authRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import customerRoutes from './routes/customerRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import roomUnitRoutes from './routes/roomUnitRoutes.js';
import measurementRoutes from './routes/measurementRoutes.js';
import invoicePaymentRoutes from './routes/invoicePaymentRoutes.js';

export function createApp() {
  const app = express();

  const allowedOrigins = process.env.CLIENT_ORIGIN
    ? process.env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
    : [];

  const isLanDevOrigin = (origin) =>
    process.env.NODE_ENV !== 'production' &&
    /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/i.test(
      origin
    );

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin) || isLanDevOrigin(origin)) {
          return cb(null, true);
        }
        return cb(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'material-billing-server' });
  });

  // Public auth status/login/logout/setup; /me and /users apply authMiddleware internally
  app.use('/api/auth', authRoutes);
  app.use('/api/settings', authMiddleware, settingsRoutes);
  app.use('/api/customers', authMiddleware, customerRoutes);
  app.use('/api/categories', authMiddleware, categoryRoutes);
  app.use('/api/projects', authMiddleware, projectRoutes);
  app.use('/api', authMiddleware, roomUnitRoutes);
  app.use('/api', authMiddleware, measurementRoutes);
  app.use('/api', authMiddleware, invoicePaymentRoutes);

  app.use((err, _req, res, _next) => {
    const status = err.status || (err.name === 'ValidationError' ? 400 : 500);
    if (status >= 500) {
      console.error('[API Error]', err);
    }
    res.status(status).json({ error: err.message || 'Internal server error' });
  });

  return app;
}
