import { BlocklistItem, ThreatCategory } from '../types';

/** Seed community intel — illustrative patterns for demo / local scoring. */
export const COMMUNITY_NUMBERS: Record<string, { category: ThreatCategory; reports: number }> = {
  '+9118005550199': { category: 'otp_scam', reports: 1842 },
  '+918000112233': { category: 'loan_scam', reports: 967 },
  '+14085550123': { category: 'phishing', reports: 412 },
  '+919876543210': { category: 'kyc_fraud', reports: 2201 },
  '+442071838750': { category: 'impersonation', reports: 318 },
  '+18005550199': { category: 'prize_scam', reports: 1504 },
};

export const SMS_FRAUD_PATTERNS: Array<{ pattern: RegExp; category: ThreatCategory; weight: number; signal: string }> = [
  {
    pattern: /\b(otp|one[- ]time|verification code)\b.*\b(share|send|forward|tell)\b/i,
    category: 'otp_scam',
    weight: 45,
    signal: 'Asks to share OTP',
  },
  {
    pattern: /\b(account|bank|upi)\b.*\b(blocked|suspend|frozen|verify)\b/i,
    category: 'phishing',
    weight: 38,
    signal: 'Fake account lock urgency',
  },
  {
    pattern: /\b(kyc|know your customer)\b.*\b(update|expire|fail)\b/i,
    category: 'kyc_fraud',
    weight: 40,
    signal: 'Fake KYC deadline',
  },
  {
    pattern: /\b(won|winner|prize|lottery|congrat)\b.*\b(claim|fee|tax|click)\b/i,
    category: 'prize_scam',
    weight: 36,
    signal: 'Prize claim bait',
  },
  {
    pattern: /\b(loan|credit)\b.*\b(approved|instant|pre[- ]?approved)\b/i,
    category: 'loan_scam',
    weight: 28,
    signal: 'Unsolicited loan offer',
  },
  {
    pattern: /\b(bit\.ly|tinyurl|t\.co)\/\w+/i,
    category: 'phishing',
    weight: 18,
    signal: 'Shortened suspicious link',
  },
  {
    pattern: /\b(police|income tax|customs|ed)\b.*\b(warrant|arrest|case)\b/i,
    category: 'impersonation',
    weight: 42,
    signal: 'Authority impersonation',
  },
];

export const DEFAULT_BLOCKLIST: BlocklistItem[] = [
  {
    id: 'bl-1',
    number: '+9118005550199',
    label: 'Fake bank helpline',
    category: 'otp_scam',
    addedAt: Date.now() - 1000 * 60 * 60 * 24 * 12,
    source: 'community',
    matchMode: 'exact',
    applyTo: 'all',
  },
  {
    id: 'bl-2',
    number: '+918000112233',
    label: 'Instant loan spam',
    category: 'loan_scam',
    addedAt: Date.now() - 1000 * 60 * 60 * 24 * 5,
    source: 'report',
    matchMode: 'exact',
    applyTo: 'all',
  },
  {
    id: 'bl-3',
    number: '+18005550199',
    label: 'Prize scam ring',
    category: 'prize_scam',
    addedAt: Date.now() - 1000 * 60 * 60 * 24 * 2,
    source: 'manual',
    matchMode: 'exact',
    applyTo: 'all',
  },
  {
    id: 'bl-4',
    number: '140',
    label: 'India telemarketing prefix',
    category: 'spam',
    addedAt: Date.now() - 1000 * 60 * 60 * 24,
    source: 'manual',
    matchMode: 'starts_with',
    applyTo: 'call',
  },
  {
    id: 'bl-5',
    number: 'loan',
    label: 'Caller name mentions loan',
    category: 'loan_scam',
    addedAt: Date.now() - 1000 * 60 * 60 * 12,
    source: 'manual',
    matchMode: 'name_contains',
    applyTo: 'call',
  },
];

export const DEMO_INCOMING = [
  {
    number: '+9118005550199',
    channel: 'call' as const,
    preview: undefined,
    callerName: 'Bank Secure Desk',
  },
  {
    number: '14098765432',
    channel: 'call' as const,
    preview: undefined,
    callerName: 'Promo Line',
  },
  {
    number: '+919876001122',
    channel: 'call' as const,
    preview: undefined,
    callerName: 'Instant Loan Offer',
  },
  {
    number: '+919555012345',
    channel: 'sms' as const,
    preview: 'Your bank account will be blocked. Share OTP 482911 to verify now.',
    callerName: 'VK-ALERT',
  },
  {
    number: '+14085550999',
    channel: 'call' as const,
    preview: undefined,
    callerName: undefined,
  },
  {
    number: '+918765432109',
    channel: 'sms' as const,
    preview: 'Congrats! You won a prize. Claim fee at http://bit.ly/win-now',
    callerName: 'Prize Desk',
  },
  {
    number: 'Private',
    channel: 'call' as const,
    preview: undefined,
    callerName: undefined,
  },
];
