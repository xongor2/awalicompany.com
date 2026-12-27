import express from 'express';
import { authRouter } from './routes/authRoutes.ts';
import { propertyRouter } from './routes/propertyRoutes.ts';
import { serviceRouter } from './routes/serviceRoutes.ts';
import { agencyRouter } from './routes/agencyRoutes.ts';
import { blogRouter } from './routes/blogRoutes.ts';
import { dashboardRouter } from './routes/dashboardRoutes.ts';
import { inquiryRouter } from './routes/inquiryRoutes.ts';
import { userRouter } from './routes/userRoutes.ts';
import { roleRouter } from './routes/roleRoutes.ts';
import { propertyLocationRouter } from './routes/propertyLocationRoutes.ts';
import { educationRouter } from './routes/educationRoutes.ts';
import { healthSpecialtyRouter } from './routes/healthSpecialtyRoutes.ts';
import { healthRecordRouter } from './routes/healthRecordRoutes.ts';
import { consultingRecordRouter } from './routes/consultingRecordRoutes.ts';
import { propertyRecordRouter } from './routes/propertyRecordRoutes.ts';
import { quickPopupRouter } from './routes/quickPopupRoutes.ts';
import { quotationRouter } from './routes/quotationRoutes.ts';
import { invitationRouter } from './routes/invitationRoutes.ts';
import { customerRouter } from './routes/customerRoutes.ts';
import { commissionRouter } from './routes/commissionRoutes.ts';
import { paymentRouter } from './routes/paymentRoutes.ts';
import { paymentGatewayRouter } from './routes/paymentGatewayRoutes.ts';
import { waafiWebhookRouter } from './routes/waafiWebhookRoutes.ts';
import { publicShopRouter, shoppingProductRouter } from './routes/shoppingProductRoutes.ts';
import { shopCheckoutRouter, shoppingOrderActivityRouter, shoppingOrderRouter } from './routes/shoppingOrderRoutes.ts';
import { testMySQLConnection } from '../DataBase/mysql.ts';

export function createExpressApp() {
  const app = express();

  // Middleware
  app.use('/api/shop/waafipay/webhook', waafiWebhookRouter);
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));

  // CORS headers
  app.use((req, res, next) => {
    const requestOrigin = req.headers.origin;
    const configuredOrigins = (process.env.CORS_ORIGIN || process.env.APP_URL || '')
      .split(',').map(value => value.trim()).filter(Boolean);
    let sameOrigin = false;
    if (requestOrigin) {
      try { sameOrigin = new URL(requestOrigin).host === req.get('host'); } catch { sameOrigin = false; }
    }
    if (requestOrigin && (sameOrigin || configuredOrigins.includes(requestOrigin))) {
      res.header('Access-Control-Allow-Origin', requestOrigin);
      res.header('Vary', 'Origin');
    }
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    res.header('X-Content-Type-Options', 'nosniff');
    res.header('X-Frame-Options', 'SAMEORIGIN');
    res.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(200);
    }
    next();
  });

  // Health and database diagnostics endpoint
  app.get('/api/health', async (req, res) => {
    const isMySQLUp = await testMySQLConnection();
    res.json({
      status: 'OK',
      timestamp: new Date().toISOString(),
      backend: 'Node.js Express',
      database: isMySQLUp ? 'MySQL (Connected)' : 'MySQL (Unavailable)',
      mysqlConfigured: !!process.env.DB_HOST,
    });
  });

  // Mount API routers
  app.use('/api/auth', authRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/properties', propertyRouter);
  app.use('/api/property-locations', propertyLocationRouter);
  app.use('/api/services', serviceRouter);
  app.use('/api/education', educationRouter);
  app.use('/api/health-specialties', healthSpecialtyRouter);
  app.use('/api/health-records', healthRecordRouter);
  app.use('/api/consulting-records', consultingRecordRouter);
  app.use('/api/property-records', propertyRecordRouter);
  app.use('/api/quotations', quotationRouter);
  app.use('/api/invitations', invitationRouter);
  app.use('/api/customers', customerRouter);
  app.use('/api/commissions', commissionRouter);
  app.use('/api/payments', paymentRouter);
  app.use('/api/payment-gateway', paymentGatewayRouter);
  app.use('/api/shop/checkout', shopCheckoutRouter);
  app.use('/api/shop', publicShopRouter);
  app.use('/api/shopping/products', shoppingProductRouter);
  app.use('/api/shopping/orders', shoppingOrderRouter);
  app.use('/api/shopping', shoppingOrderActivityRouter);
  app.use('/api/popups', quickPopupRouter);
  app.use(['/api/partners', '/api/agencies'], agencyRouter);
  app.use('/api/blogs', blogRouter);
  app.use('/api', userRouter); // mounts /api/users and /api/profile
  app.use('/api/roles', roleRouter);
  app.use('/api/inquiries', inquiryRouter);
  app.use('/api/newsletter', inquiryRouter);

  app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (req.path === '/api/property-records' || req.path.startsWith('/api/property-records/')) {
      console.error('[Properties records] Request could not be completed.');
      return res.status(err?.type === 'entity.parse.failed' ? 400 : 500).json({ error: 'The viewing request could not be processed.' });
    }
    if (req.path === '/api/consulting-records' || req.path.startsWith('/api/consulting-records/')) {
      console.error('[Consulting records] Request could not be completed.');
      return res.status(err?.type === 'entity.parse.failed' ? 400 : 500).json({ error: 'The consultation request could not be processed.' });
    }
    if (req.path === '/api/health-records' || req.path.startsWith('/api/health-records/')) {
      console.error('[Health records] Request could not be completed.');
      return res.status(err?.type === 'entity.parse.failed' ? 400 : 500).json({ error: 'The medical request could not be processed.' });
    }
    if (req.path === '/api/payment-gateway' || req.path.startsWith('/api/payment-gateway/')) {
      console.error('[Payment gateway] Request could not be completed.');
      return res.status(err?.type === 'entity.parse.failed' ? 400 : 500).json({ error: 'Codsiga lama dhamaystirin.' });
    }
    console.error('[API]', err);
    res.status(500).json({ error: 'The server could not complete this request.' });
  });

  return app;
}

export default createExpressApp;
