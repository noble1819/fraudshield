import {
  loadOpenTrustCache,
  saveOpenTrustCache,
} from './storage';
import { OpenTrustCacheEntry, OpenTrustIntel, ThreatCategory } from '../types';
import { toIndianE164 } from './opentrust';

/** Positive (reported) hits stay usable offline for 30 days. */
export const POSITIVE_TTL_MS = 1000 * 60 * 60 * 24 * 30;
/** Clean lookups are cached briefly to avoid burning checks on repeats. */
export const NEGATIVE_TTL_MS = 1000 * 60 * 60 * 24;

function now() {
  return Date.now();
}

export function pruneCache(entries: OpenTrustCacheEntry[]): OpenTrustCacheEntry[] {
  const t = now();
  return entries.filter((e) => e.expiresAt > t);
}

export async function getCachedOpenTrust(phone: string): Promise<OpenTrustCacheEntry | null> {
  const e164 = toIndianE164(phone);
  if (!e164) return null;
  const all = await loadOpenTrustCache();
  const fresh = pruneCache(all);
  if (fresh.length !== all.length) {
    await saveOpenTrustCache(fresh);
  }
  return fresh.find((e) => e.phone === e164) ?? null;
}

export function cacheEntryToIntel(entry: OpenTrustCacheEntry): OpenTrustIntel {
  const ageHours = Math.max(1, Math.round((now() - entry.cachedAt) / (1000 * 60 * 60)));
  return {
    reported: entry.reported,
    reportCount: entry.reportCount,
    category: entry.category,
    riskBoost: entry.riskBoost,
    signals: [
      ...entry.signals.filter((s) => !s.startsWith('Local OpenTrust cache')),
      `Local OpenTrust cache (${ageHours}h old)`,
    ],
    notice: entry.notice,
    fromCache: true,
  };
}

export async function upsertOpenTrustCache(input: {
  phone: string;
  reported: boolean;
  reportCount: number;
  category: ThreatCategory;
  riskBoost: number;
  signals: string[];
  notice?: string;
}): Promise<OpenTrustCacheEntry | null> {
  const e164 = toIndianE164(input.phone);
  if (!e164) return null;

  const ttl = input.reported ? POSITIVE_TTL_MS : NEGATIVE_TTL_MS;
  const entry: OpenTrustCacheEntry = {
    phone: e164,
    reported: input.reported,
    reportCount: input.reportCount,
    category: input.category,
    riskBoost: input.riskBoost,
    signals: input.signals,
    notice: input.notice,
    cachedAt: now(),
    expiresAt: now() + ttl,
  };

  const next = pruneCache(await loadOpenTrustCache()).filter((e) => e.phone !== e164);
  next.unshift(entry);
  await saveOpenTrustCache(next.slice(0, 2000));
  return entry;
}

export async function clearOpenTrustCache(): Promise<void> {
  await saveOpenTrustCache([]);
}

export async function getOpenTrustCacheStats(): Promise<{
  total: number;
  positives: number;
  negatives: number;
}> {
  const fresh = pruneCache(await loadOpenTrustCache());
  await saveOpenTrustCache(fresh);
  return {
    total: fresh.length,
    positives: fresh.filter((e) => e.reported).length,
    negatives: fresh.filter((e) => !e.reported).length,
  };
}
