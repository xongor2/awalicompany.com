import { createHash } from 'node:crypto';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { dbConfig, getMySQLPool, query } from './mysql.ts';
import type { PaymentGateway, PaymentGatewayInput } from './models.ts';

export const HORMUUD_PROVIDER = 'hormuud';
// AW Ali has one company-owned shop. Admin accounts manage the same merchant connection.
export const COMPANY_BUSINESS_ID = 'aw-ali-company';
export const paymentKeyScope = (businessId: string) => `${businessId}:${HORMUUD_PROVIDER}`;

interface GatewayRow extends RowDataPacket {
  merchant_uid: string;
  api_user_id: string;
  encrypted_api_key: string;
  api_key_tail: string;
  is_live: number;
  verified_at: Date | null;
  updated_at: Date;
}

export function publicGateway(row?: GatewayRow): PaymentGateway {
  if (!row) return { connected: false, provider: HORMUUD_PROVIDER };
  return {
    connected: true,
    provider: HORMUUD_PROVIDER,
    merchantUid: row.merchant_uid,
    apiUserId: row.api_user_id,
    apiKeyTail: row.api_key_tail,
    isLive: Boolean(row.is_live),
    verifiedAt: row.verified_at?.toISOString() ?? null,
    updatedAt: row.updated_at.toISOString(),
  };
}

const selectGateway = 'SELECT * FROM payment_gateways WHERE business_id = ? AND provider = ?';
const scopeParams = (businessId: string) => [businessId, HORMUUD_PROVIDER];

export async function getPaymentGateway(businessId: string): Promise<PaymentGateway> {
  const [row] = await query<GatewayRow[]>(selectGateway, scopeParams(businessId));
  return publicGateway(row);
}

export async function getLivePaymentCredentials(businessId: string) {
  const [row] = await query<GatewayRow[]>(`${selectGateway} AND is_live = TRUE`, scopeParams(businessId));
  return row ? { merchantUid: row.merchant_uid, apiUserId: row.api_user_id, encryptedApiKey: row.encrypted_api_key } : null;
}

export class GatewayBusyError extends Error {}

// Serialize tests and credential changes across server instances. Never hold a
// database transaction open while the customer's handset awaits approval.
export async function withPaymentGateway<T>(
  businessId: string,
  operation: (connection: PoolConnection, row: GatewayRow | undefined) => Promise<T>,
): Promise<T> {
  const connection = await getMySQLPool().getConnection();
  const lock = createHash('sha256').update(`${dbConfig.database}:${paymentKeyScope(businessId)}`).digest('hex');
  let acquired = false;
  try {
    const [[result]] = await connection.execute<(RowDataPacket & { acquired: number })[]>(
      'SELECT GET_LOCK(?, 0) AS acquired', [lock],
    );
    acquired = result?.acquired === 1;
    if (!acquired) throw new GatewayBusyError('Tijaabo ama isbeddel kale ayaa socda. Fadlan sug.');
    const [[row]] = await connection.execute<GatewayRow[]>(selectGateway, scopeParams(businessId));
    return await operation(connection, row);
  } finally {
    try {
      if (acquired) await connection.execute('SELECT RELEASE_LOCK(?)', [lock]);
      connection.release();
    } catch {
      connection.destroy();
    }
  }
}

export async function savePaymentGateway(
  connection: PoolConnection,
  businessId: string,
  input: PaymentGatewayInput,
  encryptedKey: string,
  keyTail: string,
  verifiedAt: Date | null,
): Promise<PaymentGateway> {
  await connection.execute(`INSERT INTO payment_gateways
    (business_id, provider, merchant_uid, api_user_id, encrypted_api_key, api_key_tail, is_live, verified_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE merchant_uid = ?, api_user_id = ?, encrypted_api_key = ?,
      api_key_tail = ?, is_live = ?, verified_at = ?, updated_at = NOW(3)`,
  [...scopeParams(businessId), input.merchantUid, input.apiUserId, encryptedKey, keyTail, input.isLive, verifiedAt,
    input.merchantUid, input.apiUserId, encryptedKey, keyTail, input.isLive, verifiedAt]);
  const [[row]] = await connection.execute<GatewayRow[]>(selectGateway, scopeParams(businessId));
  return publicGateway(row);
}

export async function deletePaymentGateway(connection: PoolConnection, businessId: string): Promise<PaymentGateway> {
  await connection.execute('DELETE FROM payment_gateways WHERE business_id = ? AND provider = ?', scopeParams(businessId));
  return publicGateway();
}

export async function verifyPaymentGateway(connection: PoolConnection, businessId: string): Promise<PaymentGateway> {
  await connection.execute('UPDATE payment_gateways SET verified_at = NOW(3) WHERE business_id = ? AND provider = ?', scopeParams(businessId));
  const [[row]] = await connection.execute<GatewayRow[]>(selectGateway, scopeParams(businessId));
  return publicGateway(row);
}
