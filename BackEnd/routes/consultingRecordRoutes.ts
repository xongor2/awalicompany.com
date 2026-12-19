import { Router } from 'express';
import { consultingRecords } from '../../DataBase/consultingRecords.ts';
import type { ConsultingRecordInput } from '../../DataBase/models.ts';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';
import { isSingleEmail } from '../services/transactionalEmail.ts';

export const consultingRecordRouter = Router();

function parseRecord(body: unknown): ConsultingRecordInput | null {
  if (!body || typeof body !== 'object') return null;
  const { id, serviceId, fullName, phone, email, notes } = body as Record<string, unknown>;
  if (typeof id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) ||
      typeof serviceId !== 'string' || typeof fullName !== 'string' || typeof phone !== 'string' ||
      (email !== undefined && typeof email !== 'string') || (notes !== undefined && typeof notes !== 'string')) return null;
  const name = fullName.trim();
  const number = phone.trim();
  const service = serviceId.trim();
  const address = typeof email === 'string' ? email.trim() : '';
  const requirements = typeof notes === 'string' ? notes.trim() : '';
  const digits = number.replace(/\D/g, '');
  if (!name || name.length > 150 || !service || service.length > 64 ||
      number.length > 50 || !/^\+?[\d ().-]+$/.test(number) || digits.length < 6 || digits.length > 15 ||
      (address && !isSingleEmail(address)) || requirements.length > 10_000) return null;
  return { id: id.toLowerCase(), serviceId: service, fullName: name, phone: number, email: address, notes: requirements };
}

consultingRecordRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

consultingRecordRouter.post('/', asyncHandler(async (req, res) => {
  const record = parseRecord(req.body);
  if (!record) return res.status(400).json({ error: 'Please enter a valid name, phone number and optional email address, and select a consulting service.' });
  const result = await consultingRecords.create(record);
  if (result === 'unavailable') return res.status(404).json({ error: 'This consulting service is no longer available. Please choose another service.' });
  if (result === 'conflict') return res.status(409).json({ error: 'This request reference has already been used. Please start a new request.' });
  return res.status(201).json({ message: 'Your consultation request has been received.' });
}));

consultingRecordRouter.get('/', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  if (req.user?.status !== 'Active' || !req.user.pageAccess.includes('consulting-record')) {
    return res.status(403).json({ error: 'You do not have permission to view consulting records.' });
  }
  return res.json(await consultingRecords.list());
}));
