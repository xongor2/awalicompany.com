import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { query } from './mysql.ts';
import type { Invitation, InvitationGuest, InvitationInput } from './models.ts';

interface InvitationRow extends RowDataPacket {
  id: string | number;
  letter_date: string;
  recipient_somali: string;
  recipient_english: string;
  guests: InvitationGuest[] | string;
  signed_by: string;
  created_at: Date;
}

const columns = 'CAST(id AS CHAR) AS id, DATE_FORMAT(letter_date, \'%Y-%m-%d\') AS letter_date, recipient_somali, recipient_english, guests, signed_by, created_at';

function toInvitation(row: InvitationRow): Invitation {
  const id = String(row.id);
  return {
    id,
    invitationNumber: `AW-INV-${id.padStart(5, '0')}`,
    letterDate: row.letter_date,
    recipientSomali: row.recipient_somali,
    recipientEnglish: row.recipient_english,
    guests: typeof row.guests === 'string' ? JSON.parse(row.guests) : row.guests,
    signedBy: row.signed_by,
    createdAt: row.created_at.toISOString(),
  };
}

const get = async (id: string): Promise<Invitation | null> => {
  const [row] = await query<InvitationRow[]>(`SELECT ${columns} FROM invitations WHERE id = ? AND deleted_at IS NULL`, [id]);
  return row ? toInvitation(row) : null;
};

const values = (input: InvitationInput) => [input.letterDate, input.recipientSomali, input.recipientEnglish, JSON.stringify(input.guests), input.signedBy];

export const invitations = {
  get,
  async branding(): Promise<{ signature: Buffer; stamp: Buffer } | null> {
    const [row] = await query<(RowDataPacket & { signature: Buffer; stamp: Buffer })[]>('SELECT signature, stamp FROM invitation_branding WHERE id = 1');
    return row ? { signature: row.signature, stamp: row.stamp } : null;
  },
  async saveBranding(signature: Buffer, stamp: Buffer): Promise<void> {
    await query('INSERT INTO invitation_branding (id, signature, stamp) VALUES (1, ?, ?) ON DUPLICATE KEY UPDATE signature = VALUES(signature), stamp = VALUES(stamp)', [signature, stamp]);
  },
  async list(): Promise<Invitation[]> {
    return (await query<InvitationRow[]>(`SELECT ${columns} FROM invitations WHERE deleted_at IS NULL ORDER BY invitations.id DESC`)).map(toInvitation);
  },
  async create(input: InvitationInput): Promise<Invitation> {
    const result = await query<ResultSetHeader>(`INSERT INTO invitations
      (letter_date, recipient_somali, recipient_english, guests, signed_by) VALUES (?, ?, ?, ?, ?)`, values(input));
    const invitation = await get(String(result.insertId));
    if (!invitation) throw new Error('Invitation could not be retrieved after creation.');
    return invitation;
  },
  async update(id: string, input: InvitationInput): Promise<Invitation | null> {
    await query(`UPDATE invitations SET letter_date = ?, recipient_somali = ?, recipient_english = ?, guests = ?, signed_by = ?
      WHERE id = ? AND deleted_at IS NULL`, [...values(input), id]);
    return get(id);
  },
  async remove(id: string): Promise<boolean> {
    const result = await query<ResultSetHeader>('UPDATE invitations SET deleted_at = NOW(3) WHERE id = ? AND deleted_at IS NULL', [id]);
    return result.affectedRows > 0;
  },
};
