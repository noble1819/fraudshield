import { Platform } from 'react-native';
import {
  getLastBlockedJson,
  getLastBlockedSmsJson,
  isAndroidCallScreeningAvailable,
  isCallScreeningRoleHeld,
  isSmsNotificationListenerEnabled,
  openSmsNotificationListenerSettings,
  requestCallScreeningRole,
  syncNativeBlocklist,
} from '../../modules/android-call-screening/src';
import { AppSettings, BlocklistItem } from '../types';

export {
  isAndroidCallScreeningAvailable,
  isCallScreeningRoleHeld,
  isSmsNotificationListenerEnabled,
  openSmsNotificationListenerSettings,
  requestCallScreeningRole,
  getLastBlockedJson,
  getLastBlockedSmsJson,
};

export function serializeBlocklistForNative(blocklist: BlocklistItem[]): string {
  const payload = blocklist.map((item) => ({
    number: item.number,
    label: item.label,
    matchMode: item.matchMode ?? 'exact',
    applyTo: item.applyTo ?? 'all',
  }));
  return JSON.stringify(payload);
}

export async function syncCallScreeningRules(
  blocklist: BlocklistItem[],
  settings: AppSettings,
): Promise<{ ok: boolean; reason?: string }> {
  if (Platform.OS !== 'android') {
    return { ok: false, reason: 'Android only' };
  }
  if (!isAndroidCallScreeningAvailable()) {
    return {
      ok: false,
      reason: 'Native module missing — build with npx expo prebuild && npx expo run:android',
    };
  }
  try {
    await syncNativeBlocklist(
      serializeBlocklistForNative(blocklist),
      settings.protectionEnabled,
      settings.blockPrivateNumbers,
      settings.blockFraudSms,
    );
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Failed to sync blocklist to native',
    };
  }
}
