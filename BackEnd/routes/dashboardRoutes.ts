import { Router, Response } from 'express';
import { db } from '../../DataBase/repository.ts';
import { authMiddleware, AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';

export const dashboardRouter = Router();

dashboardRouter.use(authMiddleware, (req: AuthenticatedRequest, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (req.user?.role === 'Customer') {
    return res.status(403).json({ error: 'Your role does not have access to the management dashboard.' });
  }
  next();
});

// GET /api/dashboard/stats
dashboardRouter.get('/stats', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const ownerId = req.user?.role === 'Partner' ? req.user.id : undefined;
  return res.json(await db.getDashboardStats(ownerId));
}));

// GET /api/dashboard/recent-properties
dashboardRouter.get('/recent-properties', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const ownerId = req.user?.role === 'Partner' ? req.user.id : undefined;
  return res.json(await db.getRecentProperties(5, ownerId));
}));

// GET /api/dashboard/recent-users
dashboardRouter.get('/recent-users', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (req.user?.role !== 'Admin') return res.status(403).json({ error: 'Forbidden: Admin access required.' });
  return res.json(await db.getRecentUsers(5));
}));

// GET /api/dashboard/chart
dashboardRouter.get('/chart', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const ownerId = req.user?.role === 'Partner' ? req.user.id : undefined;
  return res.json(await db.getListingsOverviewChart(ownerId));
}));
