import { COMMUNITY_NUMBERS, SMS_FRAUD_PATTERNS } from '../data/threatIntel';
import {
  AppSettings,
  BlocklistItem,
  Channel,
  DetectionResult,
  OpenTrustIntel,
  ThreatCategory,
} from '../types';

function normalizeNumber(raw: string): string {
  return raw.replace(/[\s()-]/g, '').trim();
}

function digitsOnly(raw: string): string {
  return raw.replace(/\D/g, '');
}

function ruleAppliesToChannel(item: BlocklistItem, channel: Channel): boolean {
  const applyTo = item.applyTo ?? 'all';
  if (applyTo === 'all') return true;
  return applyTo === channel;
}

/** Match caller/SMS display name (case-insensitive substring). */
export function matchesNameContains(callerName: string | undefined, rule: BlocklistItem): boolean {
  const needle = rule.number.trim().toLowerCase();
  if (!needle || needle.length < 2) return false;
  const hay = (callerName ?? '').trim().toLowerCase();
  return !!hay && hay.includes(needle);
}

/** Exact, prefix, or substring match against an incoming caller/SMS number. */
export function matchesBlockRule(
  incoming: string,
  rule: BlocklistItem,
  callerName?: string,
): boolean {
  const mode = rule.matchMode ?? 'exact';

  if (mode === 'name_contains') {
    return matchesNameContains(callerName, rule);
  }

  const needle = normalizeNumber(rule.number);
  const hay = normalizeNumber(incoming);
  const needleDigits = digitsOnly(needle);
  const hayDigits = digitsOnly(hay);

  if (!needle && mode === 'exact') {
    return hay.toLowerCase() === 'private' || hay === '';
  }
  if (!needleDigits && mode !== 'exact') return false;

  if (mode === 'exact') {
    return hay === needle || (!!needleDigits && hayDigits === needleDigits);
  }
  if (mode === 'starts_with') {
    return (
      (!!needle && hay.startsWith(needle)) ||
      (!!needleDigits && hayDigits.startsWith(needleDigits))
    );
  }
  // contains (number digits/text)
  return (
    (!!needle && hay.includes(needle)) ||
    (!!needleDigits && hayDigits.includes(needleDigits))
  );
}

function findBlockMatch(
  number: string,
  channel: Channel,
  blocklist: BlocklistItem[],
  callerName?: string,
): BlocklistItem | undefined {
  return blocklist.find(
    (b) => ruleAppliesToChannel(b, channel) && matchesBlockRule(number, b, callerName),
  );
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function matchModeLabel(mode: BlocklistItem['matchMode']): string {
  if (mode === 'starts_with') return 'starts with';
  if (mode === 'contains') return 'number contains';
  if (mode === 'name_contains') return 'name contains';
  return 'exact';
}

function sensitivityBoost(settings: AppSettings): number {
  if (settings.sensitivity === 'high') return 12;
  if (settings.sensitivity === 'low') return -10;
  return 0;
}

export function evaluateIncoming(input: {
  number: string;
  channel: Channel;
  preview?: string;
  callerName?: string;
  blocklist: BlocklistItem[];
  settings: AppSettings;
  openTrust?: OpenTrustIntel | null;
}): DetectionResult {
  const { channel, preview, callerName, blocklist, settings, openTrust } = input;
  const number = normalizeNumber(input.number);
  const signals: string[] = [];
  let score = 0;
  let category: ThreatCategory = 'unknown';
  let reason: DetectionResult['reason'] = 'heuristic';

  if (!settings.protectionEnabled) {
    return {
      shouldBlock: false,
      riskScore: 0,
      category: 'unknown',
      reason: 'manual',
      matchedSignals: [],
    };
  }

  if (number.toLowerCase() === 'private' || number === 'unknown' || number === '') {
    if (settings.blockPrivateNumbers) {
      return {
        shouldBlock: true,
        riskScore: 70,
        category: 'spam',
        reason: 'private_number',
        matchedSignals: ['Hidden / private caller ID'],
      };
    }
  }

  const blocked = findBlockMatch(number, channel, blocklist, callerName);
  if (blocked) {
    const mode = blocked.matchMode ?? 'exact';
    return {
      shouldBlock: true,
      riskScore: 95,
      category: blocked.category,
      reason: 'blocklist',
      matchedSignals: [
        mode === 'name_contains'
          ? `Blocklist name contains “${blocked.number}” (${blocked.label}) · ID: ${callerName}`
          : `Blocklist ${matchModeLabel(mode)} “${blocked.number}” (${blocked.label})`,
      ],
    };
  }

  if (settings.communityIntel && COMMUNITY_NUMBERS[number]) {
    const hit = COMMUNITY_NUMBERS[number];
    score += clamp(30 + hit.reports / 40, 30, 55);
    category = hit.category;
    reason = 'community';
    signals.push(`Community reports: ${hit.reports.toLocaleString()}`);
  }

  if (settings.openTrustEnabled && openTrust?.reported) {
    score += openTrust.riskBoost;
    category = openTrust.category;
    reason = 'opentrust';
    signals.push(...openTrust.signals);
  } else if (settings.openTrustEnabled && openTrust && !openTrust.reported) {
    signals.push(...openTrust.signals);
  }

  if (channel === 'sms' && settings.blockFraudSms && preview) {
    for (const rule of SMS_FRAUD_PATTERNS) {
      if (rule.pattern.test(preview)) {
        score += rule.weight;
        category = rule.category;
        signals.push(rule.signal);
      }
    }
  }

  if (channel === 'call' && settings.blockUnknownCallers && !COMMUNITY_NUMBERS[number] && !blocked) {
    // Soft signal only — unknown alone shouldn't always block at medium sensitivity.
    score += settings.sensitivity === 'high' ? 55 : 18;
    if (settings.sensitivity === 'high') {
      reason = 'unknown_caller';
      signals.push('Unknown caller blocked by settings');
    } else {
      signals.push('Unrecognized number');
    }
  }

  // Toll-free / short pattern heuristics
  if (/^\+?1?800\d{7}$/.test(number) || /1800\d{6,}/.test(number)) {
    score += 12;
    signals.push('Common scam toll-free pattern');
  }

  score += sensitivityBoost(settings);
  score = clamp(Math.round(score), 0, 100);

  const threshold = settings.sensitivity === 'high' ? 35 : settings.sensitivity === 'low' ? 60 : 45;
  const shouldBlock = score >= threshold;

  if (shouldBlock && reason === 'heuristic' && settings.blockUnknownCallers && channel === 'call' && score >= 55) {
    reason = 'unknown_caller';
  }

  return {
    shouldBlock,
    riskScore: score,
    category,
    reason: shouldBlock ? reason : 'heuristic',
    matchedSignals: signals,
  };
}
