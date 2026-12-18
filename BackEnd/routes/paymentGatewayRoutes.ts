import { Router, type Response } from 'express';
import type { PaymentGatewayInput, PaymentGatewaySettings } from '../../DataBase/models.ts';
import {
  COMPANY_BUSINESS_ID, GatewayBusyError, deletePaymentGateway, getPaymentGateway,
  paymentKeyScope, publicGateway, savePaymentGateway, verifyPaymentGateway, withPaymentGateway,
} from '../../DataBase/paymentGateways.ts';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { paymentsReady, encryptPaymentKey, decryptPaymentKey } from '../services/paymentSecrets.ts';
import { testWaafiPurchase, waafiEndpoints } from '../services/waafi.ts';

export const paymentGatewayRouter = Router();
const unavailable = 'Server-ku weli diyaar uma aha xogta lacag-bixinta. La xiriir AW Ali Company.';

paymentGatewayRouter.use(authMiddleware);
paymentGatewayRouter.use((req: AuthenticatedRequest, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (req.user?.role !== 'Admin' || req.user.status !== 'Active' || !req.user.pageAccess.includes('payment-api')) {
    return res.status(403).json({ error: 'Ma lihid oggolaanshaha maamulka API-ga.' });
  }
  next();
});

// Scope follows the authenticated company shop in this single-business portal.
// No business ID, provider, or endpoint supplied by the browser is trusted.
const businessId = COMPANY_BUSINESS_ID;
const keyScope = paymentKeyScope(businessId);

function parseCredentials(body: unknown): PaymentGatewayInput | null {
  if (!body || typeof body !== 'object') return null;
  const { merchantUid, apiUserId, apiKey, isLive } = body as Record<string, unknown>;
  if (typeof merchantUid !== 'string' || typeof apiUserId !== 'string' ||
    typeof apiKey !== 'string' || typeof isLive !== 'boolean') return null;
  const merchant = merchantUid.trim();
  const user = apiUserId.trim();
  const key = apiKey.trim();
  if (!/^[A-Za-z0-9_-]{7,15}$/.test(merchant) || !/^[A-Za-z0-9_-]{7,15}$/.test(user) ||
    (key !== '' && !/^[!-~]{20,40}$/.test(key))) return null;
  return { merchantUid: merchant, apiUserId: user, apiKey: key, isLive };
}

function handleGatewayError(error: unknown, res: Response) {
  if (error instanceof GatewayBusyError) return res.status(409).json({ error: error.message });
  // Avoid logging SQL parameters, decrypted credentials or raw provider payloads.
  console.error('[Payment gateway] Request could not be completed.');
  return res.status(500).json({ error: 'Codsiga lama dhamaystirin. Fadlan mar kale isku day.' });
}

paymentGatewayRouter.get('/', async (_req, res) => {
  try {
    const result: PaymentGatewaySettings = { gateway: await getPaymentGateway(businessId), ready: paymentsReady(), endpoints: waafiEndpoints };
    return res.json(result);
  } catch (error) {
    return handleGatewayError(error, res);
  }
});

paymentGatewayRouter.put('/', async (req, res) => {
  if (!paymentsReady()) return res.status(503).json({ error: unavailable });
  const input = parseCredentials(req.body);
  if (!input) return res.status(400).json({ error: 'Hubi MERCHANT_U_ID, MERCHANT_API_USER_ID, API Key-ga iyo nooca.' });
  try {
    return await withPaymentGateway(businessId, async (connection, row) => {
      if (!input.apiKey && !row) return res.status(400).json({ error: 'API Key-ga waa qasab marka ugu horreysa.' });
      if (!input.apiKey) {
        try {
          decryptPaymentKey(row!.encrypted_api_key, keyScope);
        } catch {
          return res.status(409).json({ error: 'API Key-ga kaydsan lama furi karo. Geli API Key cusub.' });
        }
      }
      const encryptedKey = input.apiKey ? encryptPaymentKey(input.apiKey, keyScope) : row!.encrypted_api_key;
      const tail = input.apiKey ? input.apiKey.slice(-4) : row!.api_key_tail;
      const changed = !row || !!input.apiKey || row.merchant_uid !== input.merchantUid ||
        row.api_user_id !== input.apiUserId || Boolean(row.is_live) !== input.isLive;
      const gateway = await savePaymentGateway(connection, businessId, input, encryptedKey, tail, changed ? null : row.verified_at);
      return res.json({ gateway, message: 'Xogta Hormuud waa la kaydiyay.' });
    });
  } catch (error) {
    return handleGatewayError(error, res);
  }
});

paymentGatewayRouter.delete('/', async (_req, res) => {
  try {
    return await withPaymentGateway(businessId, async connection => {
      const gateway = await deletePaymentGateway(connection, businessId);
      return res.json({ gateway, message: 'Xiriirka Hormuud waa la gooyay.' });
    });
  } catch (error) {
    return handleGatewayError(error, res);
  }
});

paymentGatewayRouter.post('/test', async (req, res) => {
  if (!paymentsReady()) return res.status(503).json({ error: unavailable });
  const { accountNo, amount, expectedIsLive } = req.body ?? {};
  const phone = typeof accountNo === 'string' ? accountNo.trim().replace(/^\+/, '').replace(/^0(?=6\d{8}$)/, '252') : '';
  if (!/^2526\d{8}$/.test(phone) || typeof amount !== 'number' || !Number.isFinite(amount) ||
    amount < 0.01 || amount > 9999999999.99 || Number(amount.toFixed(2)) !== amount ||
    (expectedIsLive !== undefined && typeof expectedIsLive !== 'boolean')) {
    return res.status(400).json({ error: 'Geli number Soomaali ah iyo qiime sax ah oo ugu yaraan $0.01 ah.' });
  }
  try {
    return await withPaymentGateway(businessId, async (connection, row) => {
      if (!row) return res.status(409).json({ error: 'Marka hore ku xir koontada Hormuud.' });
      const isLive = Boolean(row.is_live);
      if (expectedIsLive !== undefined && expectedIsLive !== isLive) {
        return res.status(409).json({ error: 'Nooca xiriirka waa la beddelay. Dib u soo qaad bogga.' });
      }
      let apiKey: string;
      try {
        apiKey = decryptPaymentKey(row.encrypted_api_key, keyScope);
      } catch {
        return res.status(409).json({ error: 'API Key-ga kaydsan lama furi karo. Geli API Key cusub.' });
      }
      const result = await testWaafiPurchase({
        merchantUid: row.merchant_uid, apiUserId: row.api_user_id, apiKey, isLive,
      }, phone, amount);
      let gateway = publicGateway(row);
      if (result.ok) {
        try {
          gateway = await verifyPaymentGateway(connection, businessId);
        } catch {
          // A confirmed payment remains approved even if saving verification fails.
          return res.json({ ...result, message: 'Waa la ansixiyay. Taariikhda tijaabada lama kaydin.', gateway });
        }
      }
      return res.json({ ...result, gateway });
    });
  } catch (error) {
    return handleGatewayError(error, res);
  }
});
