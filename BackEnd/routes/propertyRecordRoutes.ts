import { Router } from 'express';
import { propertyRecords } from '../../DataBase/propertyRecords.ts';
import type { PropertyRecordInput } from '../../DataBase/models.ts';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';
import { isSingleEmail } from '../services/transactionalEmail.ts';

export const propertyRecordRouter = Router();

function parseRecord(body: unknown): PropertyRecordInput | null {
  if (!body || typeof body !== 'object') return null;
  const { id, propertyId, fullName, phone, email, tourDate, notes } = body as Record<string, unknown>;
  if (typeof id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) ||
      typeof propertyId !== 'string' || typeof fullName !== 'string' || typeof phone !== 'string' ||
      (email !== undefined && typeof email !== 'string') || (notes !== undefined && typeof notes !== 'string')) return null;
  const name = fullName.trim(), number = phone.trim(), property = propertyId.trim();
  const address = typeof email === 'string' ? email.trim() : '';
  const inquiries = typeof notes === 'string' ? notes.trim() : '';
  const digits = number.replace(/\D/g, '');
  if (!name || name.length > 150 || !property || property.length > 64 || number.length > 50 ||
      !/^\+?[\d ().-]+$/.test(number) || digits.length < 6 || digits.length > 15 ||
      address.length > 191 || (address && !isSingleEmail(address)) || inquiries.length > 10_000) return null;
  let date: string | null = null;
  if (tourDate !== null && tourDate !== undefined && tourDate !== '') {
    if (typeof tourDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(tourDate) || tourDate < '1000-01-01') return null;
    const parsed = new Date(`${tourDate}T00:00:00Z`);
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== tourDate) return null;
    date = tourDate;
  }
  return { id: id.toLowerCase(), propertyId: property, fullName: name, phone: number, email: address, tourDate: date, notes: inquiries };
}

propertyRecordRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

propertyRecordRouter.post('/', asyncHandler(async (req, res) => {
  const record = parseRecord(req.body);
  if (!record) return res.status(400).json({ error: 'Please enter a valid name, phone number, optional email and preferred tour date.' });
  const result = await propertyRecords.create(record);
  if (result === 'unavailable') return res.status(404).json({ error: 'This property is no longer available. Please choose another property.' });
  if (result === 'conflict') return res.status(409).json({ error: 'This request reference has already been used. Please start a new request.' });
  return res.status(201).json({ message: 'Your viewing request has been received.' });
}));

propertyRecordRouter.get('/', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  if (req.user?.status !== 'Active' || !req.user.pageAccess.includes('property-record')) {
    return res.status(403).json({ error: 'You do not have permission to view properties records.' });
  }
  return res.json(await propertyRecords.list());
}));
