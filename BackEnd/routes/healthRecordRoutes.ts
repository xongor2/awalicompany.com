import { Router } from 'express';
import { healthRecords } from '../../DataBase/healthRecords.ts';
import { healthRecordDestinations, healthRecordUrgencies, type HealthRecordInput } from '../../DataBase/models.ts';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';

export const healthRecordRouter = Router();

function parseRecord(body: unknown): HealthRecordInput | null {
  if (!body || typeof body !== 'object') return null;
  const { id, patientName, phone, specialty, preferredDestination, urgency, medicalNotes } = body as Record<string, unknown>;
  if (typeof id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) ||
      typeof patientName !== 'string' || typeof phone !== 'string' || typeof specialty !== 'string' ||
      (medicalNotes !== undefined && typeof medicalNotes !== 'string')) return null;
  const name = patientName.trim();
  const number = phone.trim();
  const service = specialty.trim();
  const destination = healthRecordDestinations.find(value => value === preferredDestination);
  const priority = healthRecordUrgencies.find(value => value === urgency);
  const notes = typeof medicalNotes === 'string' ? medicalNotes.trim() : '';
  const digits = number.replace(/\D/g, '');
  if (!name || name.length > 150 || !service || service.length > 255 || !destination || !priority ||
      number.length > 50 || !/^\+?[\d ().-]+$/.test(number) || digits.length < 6 || digits.length > 15 ||
      notes.length > 10_000) return null;
  return { id: id.toLowerCase(), patientName: name, phone: number, specialty: service, preferredDestination: destination, urgency: priority, medicalNotes: notes };
}

healthRecordRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

healthRecordRouter.post('/', asyncHandler(async (req, res) => {
  const record = parseRecord(req.body);
  if (!record) return res.status(400).json({ error: 'Please enter a valid name, phone number, clinical specialty, destination and urgency.' });
  if (!await healthRecords.create(record)) {
    return res.status(409).json({ error: 'This request reference has already been used. Please start a new request.' });
  }
  return res.status(201).json({ message: 'Your medical consultation request has been received.' });
}));

healthRecordRouter.get('/', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  if (req.user?.status !== 'Active' || !req.user.pageAccess.includes('health-record')) {
    return res.status(403).json({ error: 'You do not have permission to view health records.' });
  }
  return res.json(await healthRecords.list());
}));
