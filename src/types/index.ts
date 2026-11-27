export type Channel = 'call' | 'sms';

export type ThreatCategory =
  | 'phishing'
  | 'otp_scam'
  | 'loan_scam'
  | 'kyc_fraud'
  | 'prize_scam'
  | 'impersonation'
  | 'spam'
  | 'unknown';

export type BlockReason =
  | 'blocklist'
  | 'community'
  | 'opentrust'
  | 'heuristic'
  | 'unknown_caller'
  | 'private_number'
  | 'manual';

export interface BlockedEntry {
  id: string;
  number: string;
  channel: Channel;
  category: ThreatCategory;
  reason: BlockReason;
  preview?: string;
  callerName?: string;
  riskScore: number;
  timestamp: number;
}

/** How a blocklist rule matches an incoming number or caller name. */
export type BlockMatchMode = 'exact' | 'starts_with' | 'contains' | 'name_contains';

/** Which channels a pattern rule applies to. */
export type BlockApplyTo = 'call' | 'sms' | 'all';

export interface BlocklistItem {
  id: string;
  /** Full number, prefix, or fragment depending on matchMode. */
  number: string;
  label: string;
  category: ThreatCategory;
  addedAt: number;
  source: 'manual' | 'report' | 'community';
  /** Defaults to exact for older saved rules. */
  matchMode?: BlockMatchMode;
  /** Defaults to all. Pattern rules often use call. */
  applyTo?: BlockApplyTo;
}

export interface AppSettings {
  protectionEnabled: boolean;
  blockUnknownCallers: boolean;
  blockPrivateNumbers: boolean;
  blockFraudSms: boolean;
  sensitivity: 'low' | 'medium' | 'high';
  communityIntel: boolean;
  openTrustEnabled: boolean;
  openTrustHashNumbers: boolean;
  shareReportsToOpenTrust: boolean;
}

export interface OpenTrustIntel {
  reported: boolean;
  reportCount: number;
  category: ThreatCategory;
  riskBoost: number;
  signals: string[];
  notice?: string;
  fromCache?: boolean;
}

/** Local OpenTrust lookup cache — positives kept longer for offline matching. */
export interface OpenTrustCacheEntry {
  phone: string;
  reported: boolean;
  reportCount: number;
  category: ThreatCategory;
  riskBoost: number;
  signals: string[];
  notice?: string;
  cachedAt: number;
  expiresAt: number;
}

export interface FraudReport {
  id: string;
  number: string;
  channel: Channel;
  category: ThreatCategory;
  notes: string;
  createdAt: number;
}

export interface DetectionResult {
  shouldBlock: boolean;
  riskScore: number;
  category: ThreatCategory;
  reason: BlockReason;
  matchedSignals: string[];
}
