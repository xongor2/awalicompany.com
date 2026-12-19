import type { RowDataPacket } from 'mysql2/promise';
import { query } from './mysql.ts';
import type { PropertyRecord, PropertyRecordInput } from './models.ts';

interface PropertyRecordRow extends RowDataPacket {
  id: string;
  property_id: string;
  property_title: string;
  property_location: string;
  full_name: string;
  phone: string;
  email: string;
  preferred_tour_date: string | null;
  notes: string;
  created_at: Date;
}

const columns = "id, property_id, property_title, property_location, full_name, phone, email, DATE_FORMAT(tour_date, '%Y-%m-%d') AS preferred_tour_date, notes, created_at";

function toRecord(row: PropertyRecordRow): PropertyRecord {
  return {
    id: row.id,
    propertyId: row.property_id,
    propertyTitle: row.property_title,
    propertyLocation: row.property_location,
    fullName: row.full_name,
    phone: row.phone,
    email: row.email,
    tourDate: row.preferred_tour_date,
    notes: row.notes,
    createdAt: row.created_at.toISOString(),
  };
}

export const propertyRecords = {
  async list(): Promise<PropertyRecord[]> {
    const rows = await query<PropertyRecordRow[]>(`SELECT ${columns} FROM property_records ORDER BY created_at DESC, id DESC`);
    return rows.map(toRecord);
  },

  async create(record: PropertyRecordInput): Promise<'saved' | 'conflict' | 'unavailable'> {
    await query(`INSERT INTO property_records (id, property_id, property_title, property_location, full_name, phone, email, tour_date, notes)
      SELECT ?, properties.id, properties.title, properties.location, ?, ?, ?, ?, ?
      FROM properties WHERE properties.id = ?
      ON DUPLICATE KEY UPDATE property_records.id = property_records.id`,
    [record.id, record.fullName, record.phone, record.email, record.tourDate, record.notes, record.propertyId]);
    const [row] = await query<PropertyRecordRow[]>(`SELECT ${columns} FROM property_records WHERE id = ?`, [record.id]);
    if (!row) return 'unavailable';
    const saved = toRecord(row);
    const matches = saved.propertyId === record.propertyId && saved.fullName === record.fullName &&
      saved.phone === record.phone && saved.email === record.email && saved.tourDate === record.tourDate && saved.notes === record.notes;
    return matches ? 'saved' : 'conflict';
  },
};
