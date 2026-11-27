import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { DEMO_INCOMING } from '../data/threatIntel';
import { evaluateIncoming } from '../services/detector';
import {
  cacheEntryToIntel,
  clearOpenTrustCache,
  getCachedOpenTrust,
  getOpenTrustCacheStats,
  upsertOpenTrustCache,
} from '../services/openTrustCache';
import {
  OpenTrustError,
  isIndianMobile,
  lookupOpenTrust,
  reportToOpenTrust,
} from '../services/opentrust';
import { syncCallScreeningRules } from '../services/callScreening';
import {
  DEFAULT_SETTINGS,
  loadActivity,
  loadBlocklist,
  loadOpenTrustApiKey,
  loadReports,
  loadSettings,
  saveActivity,
  saveBlocklist,
  saveOpenTrustApiKey,
  saveReports,
  saveSettings,
} from '../services/storage';
import {
  AppSettings,
  BlockedEntry,
  BlocklistItem,
  Channel,
  FraudReport,
  OpenTrustIntel,
  ThreatCategory,
} from '../types';

type CacheStats = { total: number; positives: number; negatives: number };

type ShieldContextValue = {
  ready: boolean;
  settings: AppSettings;
  blocklist: BlocklistItem[];
  activity: BlockedEntry[];
  reports: FraudReport[];
  lastSimulation: BlockedEntry | null;
  openTrustApiKey: string;
  openTrustStatus: string | null;
  openTrustCacheStats: CacheStats;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  setOpenTrustApiKey: (key: string) => Promise<void>;
  refreshOpenTrustCacheStats: () => Promise<void>;
  clearLocalOpenTrustCache: () => Promise<void>;
  addToBlocklist: (item: Omit<BlocklistItem, 'id' | 'addedAt'>) => Promise<void>;
  removeFromBlocklist: (id: string) => Promise<void>;
  clearActivity: () => Promise<void>;
  submitReport: (input: {
    number: string;
    channel: Channel;
    category: ThreatCategory;
    notes: string;
    alsoBlock: boolean;
  }) => Promise<{ openTrustShared: boolean; openTrustError?: string }>;
  simulateIncoming: () => Promise<BlockedEntry | null>;
  blockedToday: number;
  blockedCalls: number;
  blockedSms: number;
};

const ShieldContext = createContext<ShieldContextValue | null>(null);

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function ShieldProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [blocklist, setBlocklist] = useState<BlocklistItem[]>([]);
  const [activity, setActivity] = useState<BlockedEntry[]>([]);
  const [reports, setReports] = useState<FraudReport[]>([]);
  const [lastSimulation, setLastSimulation] = useState<BlockedEntry | null>(null);
  const [demoIndex, setDemoIndex] = useState(0);
  const [openTrustApiKey, setOpenTrustApiKeyState] = useState('');
  const [openTrustStatus, setOpenTrustStatus] = useState<string | null>(null);
  const [openTrustCacheStats, setOpenTrustCacheStats] = useState<CacheStats>({
    total: 0,
    positives: 0,
    negatives: 0,
  });

  const refreshOpenTrustCacheStats = useCallback(async () => {
    setOpenTrustCacheStats(await getOpenTrustCacheStats());
  }, []);

  useEffect(() => {
    (async () => {
      const [s, b, a, r, key] = await Promise.all([
        loadSettings(),
        loadBlocklist(),
        loadActivity(),
        loadReports(),
        loadOpenTrustApiKey(),
      ]);
      setSettings(s);
      setBlocklist(b);
      setActivity(a);
      setReports(r);
      setOpenTrustApiKeyState(key);
      setOpenTrustCacheStats(await getOpenTrustCacheStats());
      setReady(true);
    })();
  }, []);

  // Push block rules into Android CallScreeningService SharedPreferences.
  useEffect(() => {
    if (!ready) return;
    void syncCallScreeningRules(blocklist, settings);
  }, [ready, blocklist, settings]);

  const clearLocalOpenTrustCache = useCallback(async () => {
    await clearOpenTrustCache();
    await refreshOpenTrustCacheStats();
    setOpenTrustStatus('Local OpenTrust cache cleared');
  }, [refreshOpenTrustCacheStats]);

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void saveSettings(next);
      return next;
    });
  }, []);

  const setOpenTrustApiKey = useCallback(async (key: string) => {
    setOpenTrustApiKeyState(key);
    await saveOpenTrustApiKey(key);
    setOpenTrustStatus(key.trim() ? 'API key saved' : 'API key cleared');
  }, []);

  const addToBlocklist = useCallback(async (item: Omit<BlocklistItem, 'id' | 'addedAt'>) => {
    setBlocklist((prev) => {
      const mode = item.matchMode ?? 'exact';
      const applyTo = item.applyTo ?? 'all';
      if (
        prev.some(
          (p) =>
            p.number === item.number &&
            (p.matchMode ?? 'exact') === mode &&
            (p.applyTo ?? 'all') === applyTo,
        )
      ) {
        return prev;
      }
      const next = [
        {
          ...item,
          matchMode: mode,
          applyTo,
          id: uid('bl'),
          addedAt: Date.now(),
        },
        ...prev,
      ];
      void saveBlocklist(next);
      return next;
    });
  }, []);

  const removeFromBlocklist = useCallback(async (id: string) => {
    setBlocklist((prev) => {
      const next = prev.filter((p) => p.id !== id);
      void saveBlocklist(next);
      return next;
    });
  }, []);

  const clearActivity = useCallback(async () => {
    setActivity([]);
    await saveActivity([]);
  }, []);

  const fetchOpenTrustIntel = useCallback(
    async (phone: string): Promise<OpenTrustIntel | null> => {
      if (!settings.openTrustEnabled || !isIndianMobile(phone)) {
        return null;
      }

      const cached = await getCachedOpenTrust(phone);
      if (cached) {
        // Serve local cache first (positives + fresh cleans) to avoid burning API checks.
        setOpenTrustStatus(
          cached.reported
            ? `OpenTrust cache hit (flagged · ${openTrustCacheStats.positives} saved)`
            : 'OpenTrust cache hit (clean · skipped live check)',
        );
        return cacheEntryToIntel(cached);
      }

      if (!openTrustApiKey.trim()) {
        setOpenTrustStatus('No OpenTrust key — only local cache / seed list available');
        return null;
      }

      try {
        const hit = await lookupOpenTrust({
          apiKey: openTrustApiKey,
          phone,
          hashNumbers: settings.openTrustHashNumbers,
        });
        await upsertOpenTrustCache({
          phone,
          reported: hit.reported,
          reportCount: hit.reportCount,
          category: hit.category,
          riskBoost: hit.riskBoost,
          signals: hit.signals,
          notice: hit.notice,
        });
        await refreshOpenTrustCacheStats();
        if (typeof hit.checksRemaining === 'number') {
          setOpenTrustStatus(
            hit.reported
              ? `OpenTrust live hit · cached · checks left: ${hit.checksRemaining}`
              : `OpenTrust clean · cached · checks left: ${hit.checksRemaining}`,
          );
        } else {
          setOpenTrustStatus(hit.reported ? 'OpenTrust live hit · cached' : 'OpenTrust clean · cached');
        }
        return {
          reported: hit.reported,
          reportCount: hit.reportCount,
          category: hit.category,
          riskBoost: hit.riskBoost,
          signals: hit.signals,
          notice: hit.notice,
          fromCache: false,
        };
      } catch (err) {
        const message =
          err instanceof OpenTrustError ? err.message : 'OpenTrust lookup failed';
        // Network/key failure: fall back to any cache (already checked none), so just surface error.
        setOpenTrustStatus(message);
        return null;
      }
    },
    [
      openTrustApiKey,
      openTrustCacheStats.positives,
      refreshOpenTrustCacheStats,
      settings.openTrustEnabled,
      settings.openTrustHashNumbers,
    ],
  );

  const submitReport = useCallback(
    async (input: {
      number: string;
      channel: Channel;
      category: ThreatCategory;
      notes: string;
      alsoBlock: boolean;
    }) => {
      const report: FraudReport = {
        id: uid('rp'),
        number: input.number,
        channel: input.channel,
        category: input.category,
        notes: input.notes,
        createdAt: Date.now(),
      };
      setReports((prev) => {
        const next = [report, ...prev];
        void saveReports(next);
        return next;
      });
      if (input.alsoBlock) {
        await addToBlocklist({
          number: input.number,
          label: `Reported ${input.category.replace('_', ' ')}`,
          category: input.category,
          source: 'report',
          matchMode: 'exact',
          applyTo: 'all',
        });
      }

      let openTrustShared = false;
      let openTrustError: string | undefined;
      if (
        settings.shareReportsToOpenTrust &&
        settings.openTrustEnabled &&
        openTrustApiKey.trim() &&
        isIndianMobile(input.number)
      ) {
        try {
          await reportToOpenTrust({
            apiKey: openTrustApiKey,
            phone: input.number,
            category: input.category,
            notes: input.notes,
            hashNumbers: settings.openTrustHashNumbers,
          });
          openTrustShared = true;
          setOpenTrustStatus('Shared to OpenTrust');
        } catch (err) {
          openTrustError =
            err instanceof OpenTrustError ? err.message : 'Could not share to OpenTrust';
          setOpenTrustStatus(openTrustError);
        }
      }

      if (isIndianMobile(input.number)) {
        await upsertOpenTrustCache({
          phone: input.number,
          reported: true,
          reportCount: 1,
          category: input.category,
          riskBoost: 40,
          signals: ['Cached from your FraudShield report'],
        });
        await refreshOpenTrustCacheStats();
      }

      return { openTrustShared, openTrustError };
    },
    [
      addToBlocklist,
      openTrustApiKey,
      refreshOpenTrustCacheStats,
      settings.openTrustEnabled,
      settings.openTrustHashNumbers,
      settings.shareReportsToOpenTrust,
    ],
  );

  const simulateIncoming = useCallback(async () => {
    const sample = DEMO_INCOMING[demoIndex % DEMO_INCOMING.length];
    setDemoIndex((i) => i + 1);

    const openTrust = await fetchOpenTrustIntel(sample.number);
    const result = evaluateIncoming({
      number: sample.number,
      channel: sample.channel,
      preview: sample.preview,
      callerName: sample.callerName,
      blocklist,
      settings,
      openTrust,
    });

    if (!result.shouldBlock) {
      setLastSimulation(null);
      return null;
    }

    const entry: BlockedEntry = {
      id: uid('ev'),
      number: sample.number,
      channel: sample.channel,
      category: result.category,
      reason: result.reason,
      preview: sample.preview,
      callerName: sample.callerName,
      riskScore: result.riskScore,
      timestamp: Date.now(),
    };

    setActivity((prev) => {
      const next = [entry, ...prev].slice(0, 200);
      void saveActivity(next);
      return next;
    });
    setLastSimulation(entry);
    return entry;
  }, [blocklist, demoIndex, fetchOpenTrustIntel, settings]);

  const startOfDay = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }, [activity.length]);

  const blockedToday = activity.filter((a) => a.timestamp >= startOfDay).length;
  const blockedCalls = activity.filter((a) => a.channel === 'call').length;
  const blockedSms = activity.filter((a) => a.channel === 'sms').length;

  const value = useMemo(
    () => ({
      ready,
      settings,
      blocklist,
      activity,
      reports,
      lastSimulation,
      openTrustApiKey,
      openTrustStatus,
      openTrustCacheStats,
      updateSettings,
      setOpenTrustApiKey,
      refreshOpenTrustCacheStats,
      clearLocalOpenTrustCache,
      addToBlocklist,
      removeFromBlocklist,
      clearActivity,
      submitReport,
      simulateIncoming,
      blockedToday,
      blockedCalls,
      blockedSms,
    }),
    [
      ready,
      settings,
      blocklist,
      activity,
      reports,
      lastSimulation,
      openTrustApiKey,
      openTrustStatus,
      openTrustCacheStats,
      updateSettings,
      setOpenTrustApiKey,
      refreshOpenTrustCacheStats,
      clearLocalOpenTrustCache,
      addToBlocklist,
      removeFromBlocklist,
      clearActivity,
      submitReport,
      simulateIncoming,
      blockedToday,
      blockedCalls,
      blockedSms,
    ],
  );

  return <ShieldContext.Provider value={value}>{children}</ShieldContext.Provider>;
}

export function useShield() {
  const ctx = useContext(ShieldContext);
  if (!ctx) throw new Error('useShield must be used within ShieldProvider');
  return ctx;
}
