import { Router } from 'express';
import { invitations } from '../../DataBase/invitations.ts';
import type { InvitationGuest, InvitationInput } from '../../DataBase/models.ts';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';
import { createInvitationPdf } from '../services/invitationPdf.ts';

export const invitationRouter = Router();

const text = (value: unknown, limit: number): string | null => {
  if (typeof value !== 'string') return null;
  const result = value.trim();
  return result.length && result.length <= limit && !/[\r\n]/.test(result) ? result : null;
};

function parseInvitation(value: unknown): InvitationInput | null {
  if (!value || typeof value !== 'object') return null;
  const { letterDate, recipientSomali, recipientEnglish, guests, signedBy } = value as Record<string, unknown>;
  const somali = text(recipientSomali, 240);
  const english = text(recipientEnglish, 240);
  const signer = text(signedBy, 150);
  if (!somali || !english || !signer || typeof letterDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(letterDate)) return null;
  const date = new Date(`${letterDate}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== letterDate || letterDate < '1000-01-01') return null;
  if (!Array.isArray(guests) || guests.length < 1 || guests.length > 30) return null;
  const parsedGuests: InvitationGuest[] = [];
  for (const guest of guests) {
    if (!guest || typeof guest !== 'object') return null;
    const name = text(guest.name, 150);
    const passportNumber = text(guest.passportNumber, 40);
    const nationality = text(guest.nationality, 80);
    if (!name || !passportNumber || !nationality) return null;
    parsedGuests.push({ name, passportNumber, nationality });
  }
  return { letterDate, recipientSomali: somali, recipientEnglish: english, signedBy: signer, guests: parsedGuests };
}

invitationRouter.use(authMiddleware);
invitationRouter.use((req: AuthenticatedRequest, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (req.user?.status !== 'Active' || !req.user.pageAccess.includes('invitation')) {
    return res.status(403).json({ error: 'You do not have permission to access invitations.' });
  }
  next();
});

invitationRouter.param('id', (_req, res, next, id: string) => {
  if (!/^[1-9]\d{0,19}$/.test(id) || BigInt(id) > 18_446_744_073_709_551_615n) {
    return res.status(404).json({ error: 'Invitation not found.' });
  }
  next();
});

invitationRouter.get('/', asyncHandler(async (_req, res) => res.json(await invitations.list())));

invitationRouter.get('/branding', asyncHandler(async (_req, res) => {
  return res.json({ configured: !!await invitations.branding() });
}));

function parsePng(value: unknown): Buffer | null {
  if (typeof value !== 'string' || value.length > 4_000_000 || !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
  const image = Buffer.from(value.slice('data:image/png;base64,'.length), 'base64');
  if (image.length < 24 || image.length > 3_000_000 || !image.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return null;
  const width = image.readUInt32BE(16), height = image.readUInt32BE(20);
  return width > 0 && height > 0 && width <= 4096 && height <= 4096 ? image : null;
}

invitationRouter.put('/branding', asyncHandler(async (req: AuthenticatedRequest, res) => {
  if (req.user?.role !== 'Admin') return res.status(403).json({ error: 'Only Admin can configure the company signature and stamp.' });
  const signature = parsePng(req.body?.signature);
  const stamp = parsePng(req.body?.stamp);
  if (!signature || !stamp) return res.status(400).json({ error: 'Select valid PNG signature and stamp files (up to 3 MB each).' });
  await invitations.saveBranding(signature, stamp);
  return res.json({ configured: true });
}));

invitationRouter.post('/', asyncHandler(async (req, res) => {
  const input = parseInvitation(req.body);
  if (!input) return res.status(400).json({ error: 'Enter the date, recipients, signer and complete details for every guest.' });
  return res.status(201).json(await invitations.create(input));
}));

invitationRouter.put('/:id', asyncHandler(async (req, res) => {
  const input = parseInvitation(req.body);
  if (!input) return res.status(400).json({ error: 'Enter the date, recipients, signer and complete details for every guest.' });
  const invitation = await invitations.update(req.params.id, input);
  return invitation ? res.json(invitation) : res.status(404).json({ error: 'Invitation not found.' });
}));

invitationRouter.delete('/:id', asyncHandler(async (req, res) => {
  if (!await invitations.remove(req.params.id)) return res.status(404).json({ error: 'Invitation not found.' });
  return res.sendStatus(204);
}));

invitationRouter.get('/:id/pdf', asyncHandler(async (req, res) => {
  const invitation = await invitations.get(req.params.id);
  if (!invitation) return res.status(404).json({ error: 'Invitation not found.' });
  const branding = await invitations.branding();
  if (!branding) return res.status(409).json({ error: 'Configure the company signature and stamp in Invitation Settings first.' });
  const pdf = await createInvitationPdf(invitation, branding);
  res.set('Content-Disposition', `inline; filename="${invitation.invitationNumber}.pdf"`);
  return res.type('application/pdf').send(pdf);
}));
