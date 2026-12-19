import type { RowDataPacket } from 'mysql2/promise';
import { query } from './mysql.ts';
import type { ConsultingRecord, ConsultingRecordInput } from './models.ts';

interface ConsultingRecordRow extends RowDataPacket {
  id: string;
  service_id: string;
  service_name: string;
  full_name: string;
  phone: string;
  email: string;
  notes: string;
  created_at: Date;
}

function toConsultingRecord(row: ConsultingRecordRow): ConsultingRecord {
  return {
    id: row.id,
    serviceId: row.service_id,
    serviceName: row.service_name,
    fullName: row.full_name,
    phone: row.phone,
    email: row.email,
    notes: row.notes,
    createdAt: row.created_at.toISOString(),
  };
}

export const consultingRecords = {
  async list(): Promise<ConsultingRecord[]> {
    const rows = await query<ConsultingRecordRow[]>('SELECT * FROM consulting_records ORDER BY created_at DESC, id DESC');
    return rows.map(toConsultingRecord);
  },

  async create(record: ConsultingRecordInput): Promise<'saved' | 'conflict' | 'unavailable'> {
    // Keep the service name at submission time, even if the catalog changes later.
    await query(`INSERT INTO consulting_records (id, service_id, service_name, full_name, phone, email, notes)
      SELECT ?, services.id, services.name, ?, ?, ?, ?
      FROM services WHERE services.id = ? AND services.category = 'Consulting' AND services.status = 'Active'
      ON DUPLICATE KEY UPDATE consulting_records.id = consulting_records.id`,
    [record.id, record.fullName, record.phone, record.email, record.notes, record.serviceId]);
    const [saved] = await query<ConsultingRecordRow[]>('SELECT * FROM consulting_records WHERE id = ?', [record.id]);
    if (!saved) return 'unavailable';
    const matches = saved.service_id === record.serviceId && saved.full_name === record.fullName &&
      saved.phone === record.phone && saved.email === record.email && saved.notes === record.notes;
    return matches ? 'saved' : 'conflict';
  },
};
