import type { RowDataPacket } from 'mysql2/promise';
import { query } from './mysql.ts';
import type { HealthRecord, HealthRecordInput } from './models.ts';

interface HealthRecordRow extends RowDataPacket {
  id: string;
  patient_name: string;
  phone: string;
  specialty: string;
  preferred_destination: HealthRecord['preferredDestination'];
  urgency: HealthRecord['urgency'];
  medical_notes: string;
  created_at: Date;
}

function toHealthRecord(row: HealthRecordRow): HealthRecord {
  return {
    id: row.id,
    patientName: row.patient_name,
    phone: row.phone,
    specialty: row.specialty,
    preferredDestination: row.preferred_destination,
    urgency: row.urgency,
    medicalNotes: row.medical_notes,
    createdAt: row.created_at.toISOString(),
  };
}

export const healthRecords = {
  async list(): Promise<HealthRecord[]> {
    const rows = await query<HealthRecordRow[]>('SELECT * FROM health_records ORDER BY created_at DESC, id DESC');
    return rows.map(toHealthRecord);
  },

  async create(record: HealthRecordInput): Promise<boolean> {
    await query(`INSERT INTO health_records (id, patient_name, phone, specialty, preferred_destination, urgency, medical_notes)
      VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE id = id`,
    [record.id, record.patientName, record.phone, record.specialty, record.preferredDestination, record.urgency, record.medicalNotes]);
    const [saved] = await query<HealthRecordRow[]>('SELECT * FROM health_records WHERE id = ?', [record.id]);
    return !!saved && saved.patient_name === record.patientName && saved.phone === record.phone &&
      saved.specialty === record.specialty && saved.preferred_destination === record.preferredDestination &&
      saved.urgency === record.urgency && saved.medical_notes === record.medicalNotes;
  },
};
