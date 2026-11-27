import * as Crypto from 'expo-crypto';
import { ThreatCategory } from '../types';

const BASE_URL = 'https://opentrust.in/api/v1';

export type OpenTrustReasonCode =
  | 'cod_refusal'
  | 'fake_order'
  | 'return_abuse'
  | 'chargeback'
  | 'fake_payment_proof'
  | 'third_party_payment_fraud'
  | 'identity_fraud'
  | 'document_mismatch'
  | 'promo_abuse'
  | 'otp_fraud'
  | 'bank_impersonation'
  | 'merchant_impersonation'
  | 'phishing_link'
  | 'kyc_scam'
  | 'refund_scam'
  | 'other';

export type OpenTrustLookupResult = {
  reported: boolean;
  reportCount: number;
  checksRemaining?: number;
  notice?: string;
  reasons: OpenTrustReasonCode[];
  category: ThreatCategory;
  riskBoost: number;
  signals: string[];
};

export type OpenTrustErrorCode =
  | 'missing_key'
  | 'not_indian'
  | 'unauthorized'
  | 'no_checks'
  | 'invalid'
  | 'network'
  | 'unknown';

export class OpenTrustError extends Error {
  code: OpenTrustErrorCode;
  constructor(code: OpenTrustErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

/** Normalize to +91XXXXXXXXXX when possible. */
export function toIndianE164(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  let ten = digits;
  if (digits.length === 12 && digits.startsWith('91')) ten = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) ten = digits.slice(1);
  else if (digits.length === 13 && digits.startsWith('91')) ten = digits.slice(-10);
  if (!/^[6-9]\d{9}$/.test(ten)) return null;
  return `+91${ten}`;
}

export function isIndianMobile(raw: string): boolean {
  return toIndianE164(raw) !== null;
}

async function sha256Hex(text: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text);
}

function mapReasonToCategory(reason: string): ThreatCategory {
  switch (reason) {
    case 'otp_fraud':
      return 'otp_scam';
    case 'phishing_link':
      return 'phishing';
    case 'kyc_scam':
      return 'kyc_fraud';
    case 'bank_impersonation':
    case 'merchant_impersonation':
      return 'impersonation';
    case 'chargeback':
    case 'fake_payment_proof':
    case 'third_party_payment_fraud':
    case 'refund_scam':
      return 'phishing';
    default:
      return 'spam';
  }
}

export function categoryToOpenTrustReason(category: ThreatCategory): OpenTrustReasonCode {
  switch (category) {
    case 'otp_scam':
      return 'otp_fraud';
    case 'phishing':
      return 'phishing_link';
    case 'kyc_fraud':
      return 'kyc_scam';
    case 'impersonation':
      return 'bank_impersonation';
    case 'loan_scam':
    case 'prize_scam':
    case 'spam':
    case 'unknown':
    default:
      return 'other';
  }
}

function scoreFromReports(count: number, reasons: string[]): {
  category: ThreatCategory;
  riskBoost: number;
  signals: string[];
} {
  const primary = reasons[0] ? mapReasonToCategory(reasons[0]) : 'spam';
  const riskBoost = Math.min(55, 28 + count * 8 + (reasons.includes('otp_fraud') ? 8 : 0));
  const signals = [
    `OpenTrust merchant reports: ${count}`,
    ...reasons.slice(0, 3).map((r) => `OpenTrust: ${r.replace(/_/g, ' ')}`),
  ];
  return { category: primary, riskBoost, signals };
}

async function request<T>(
  apiKey: string,
  path: string,
  init: RequestInit,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new OpenTrustError('network', 'Could not reach OpenTrust. Check your connection.');
  }

  if (res.status === 401) {
    throw new OpenTrustError('unauthorized', 'OpenTrust API key is invalid.');
  }
  if (res.status === 402) {
    throw new OpenTrustError('no_checks', 'OpenTrust check allowance is used up.');
  }
  if (res.status === 409) {
    throw new OpenTrustError('invalid', 'You already reported this number on OpenTrust.');
  }
  if (res.status === 422) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new OpenTrustError('invalid', body?.error?.message ?? 'Invalid OpenTrust request.');
  }
  if (!res.ok) {
    throw new OpenTrustError('unknown', `OpenTrust error (${res.status}).`);
  }
  if (res.status === 204) return {} as T;
  return (await res.json()) as T;
}

type LookupApiResponse = {
  reported: boolean;
  report_count: number;
  checks_remaining?: number;
  notice?: string;
  reports?: Array<{ reason_code?: string; reason?: string }>;
};

export async function lookupOpenTrust(input: {
  apiKey: string;
  phone: string;
  hashNumbers?: boolean;
}): Promise<OpenTrustLookupResult> {
  const key = input.apiKey.trim();
  if (!key) throw new OpenTrustError('missing_key', 'Add an OpenTrust API key in Settings.');

  const e164 = toIndianE164(input.phone);
  if (!e164) throw new OpenTrustError('not_indian', 'OpenTrust only covers Indian +91 mobiles.');

  const body = input.hashNumbers
    ? {
        phone_sha256: await sha256Hex(e164),
        phone_length: 13 as const,
      }
    : { phone: e164 };

  const data = await request<LookupApiResponse>(key, '/lookups', {
    method: 'POST',
    body: JSON.stringify(body),
  });

  const reasons = (data.reports ?? [])
    .map((r) => (r.reason_code ?? '') as OpenTrustReasonCode)
    .filter(Boolean);

  if (!data.reported) {
    return {
      reported: false,
      reportCount: 0,
      checksRemaining: data.checks_remaining,
      notice: data.notice,
      reasons: [],
      category: 'unknown',
      riskBoost: 0,
      signals: ['OpenTrust: no merchant reports'],
    };
  }

  const scored = scoreFromReports(data.report_count, reasons);
  return {
    reported: true,
    reportCount: data.report_count,
    checksRemaining: data.checks_remaining,
    notice: data.notice,
    reasons,
    ...scored,
  };
}

export async function reportToOpenTrust(input: {
  apiKey: string;
  phone: string;
  category: ThreatCategory;
  notes?: string;
  hashNumbers?: boolean;
}): Promise<void> {
  const key = input.apiKey.trim();
  if (!key) throw new OpenTrustError('missing_key', 'Add an OpenTrust API key in Settings.');

  const e164 = toIndianE164(input.phone);
  if (!e164) throw new OpenTrustError('not_indian', 'OpenTrust only accepts Indian +91 mobiles.');

  const reason_code = categoryToOpenTrustReason(input.category);
  const notes =
    input.notes?.trim() ||
    (reason_code === 'other' ? 'Reported as fraud via FraudShield.' : undefined);

  if (reason_code === 'other' && (!notes || notes.length < 10)) {
    throw new OpenTrustError(
      'invalid',
      'OpenTrust needs a note of at least 10 characters for this category.',
    );
  }

  const body = input.hashNumbers
    ? {
        phone_sha256: await sha256Hex(e164),
        phone_length: 13 as const,
        phone_last4: e164.slice(-4),
        reason_code,
        notes,
      }
    : {
        phone: e164,
        reason_code,
        notes,
      };

  await request(key, '/reports', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function getOpenTrustStatus(apiKey: string): Promise<{
  checksRemaining: number;
}> {
  const key = apiKey.trim();
  if (!key) throw new OpenTrustError('missing_key', 'Add an OpenTrust API key in Settings.');
  const data = await request<{ checks_remaining?: number; checksRemaining?: number }>(
    key,
    '/me',
    { method: 'GET' },
  );
  return {
    checksRemaining: data.checks_remaining ?? data.checksRemaining ?? 0,
  };
}
