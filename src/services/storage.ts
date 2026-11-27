import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_BLOCKLIST } from '../data/threatIntel';
import {
  AppSettings,
  BlockedEntry,
  BlocklistItem,
  FraudReport,
  OpenTrustCacheEntry,
} from '../types';

const KEYS = {
  settings: '@fraudshield/settings',
  blocklist: '@fraudshield/blocklist',
  activity: '@fraudshield/activity',
  reports: '@fraudshield/reports',
  openTrustApiKey: '@fraudshield/opentrust_api_key',
  openTrustCache: '@fraudshield/opentrust_cache',
};

export const DEFAULT_SETTINGS: AppSettings = {
  protectionEnabled: true,
  blockUnknownCallers: false,
  blockPrivateNumbers: true,
  blockFraudSms: true,
  sensitivity: 'medium',
  communityIntel: true,
  openTrustEnabled: true,
  openTrustHashNumbers: true,
  shareReportsToOpenTrust: false,
};

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function loadSettings(): Promise<AppSettings> {
  const stored = await readJson<Partial<AppSettings>>(KEYS.settings, {});
  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await writeJson(KEYS.settings, settings);
}

export async function loadOpenTrustApiKey(): Promise<string> {
  return (await AsyncStorage.getItem(KEYS.openTrustApiKey)) ?? '';
}

export async function saveOpenTrustApiKey(apiKey: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.openTrustApiKey, apiKey.trim());
}

export async function loadOpenTrustCache(): Promise<OpenTrustCacheEntry[]> {
  return readJson(KEYS.openTrustCache, []);
}

export async function saveOpenTrustCache(entries: OpenTrustCacheEntry[]): Promise<void> {
  await writeJson(KEYS.openTrustCache, entries);
}

export async function loadBlocklist(): Promise<BlocklistItem[]> {
  return readJson(KEYS.blocklist, DEFAULT_BLOCKLIST);
}

export async function saveBlocklist(items: BlocklistItem[]): Promise<void> {
  await writeJson(KEYS.blocklist, items);
}

export async function loadActivity(): Promise<BlockedEntry[]> {
  return readJson(KEYS.activity, []);
}

export async function saveActivity(items: BlockedEntry[]): Promise<void> {
  await writeJson(KEYS.activity, items);
}

export async function loadReports(): Promise<FraudReport[]> {
  return readJson(KEYS.reports, []);
}

export async function saveReports(items: FraudReport[]): Promise<void> {
  await writeJson(KEYS.reports, items);
}
