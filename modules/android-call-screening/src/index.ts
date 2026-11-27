import { requireNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

type AndroidCallScreeningNative = {
  isAvailable(): boolean;
  isCallScreeningRoleHeld(): boolean;
  isSmsNotificationListenerEnabled(): boolean;
  requestCallScreeningRole(): Promise<boolean>;
  openSmsNotificationListenerSettings(): boolean;
  syncBlocklist(
    rulesJson: string,
    protectionEnabled: boolean,
    blockPrivateNumbers: boolean,
    blockFraudSms: boolean,
  ): Promise<boolean>;
  getLastBlockedJson(): string | null;
  getLastBlockedSmsJson(): string | null;
};

let native: AndroidCallScreeningNative | null = null;

try {
  if (Platform.OS === 'android') {
    native = requireNativeModule<AndroidCallScreeningNative>('AndroidCallScreening');
  }
} catch {
  native = null;
}

export function isAndroidCallScreeningAvailable(): boolean {
  return Platform.OS === 'android' && !!native?.isAvailable?.();
}

export function isCallScreeningRoleHeld(): boolean {
  if (!native) return false;
  try {
    return native.isCallScreeningRoleHeld();
  } catch {
    return false;
  }
}

export function isSmsNotificationListenerEnabled(): boolean {
  if (!native) return false;
  try {
    return native.isSmsNotificationListenerEnabled();
  } catch {
    return false;
  }
}

export async function requestCallScreeningRole(): Promise<boolean> {
  if (!native) {
    throw new Error('Android Call Screening requires a custom native build (not Expo Go).');
  }
  return native.requestCallScreeningRole();
}

export function openSmsNotificationListenerSettings(): void {
  if (!native) {
    throw new Error('SMS filtering requires a custom native build (not Expo Go).');
  }
  native.openSmsNotificationListenerSettings();
}

export async function syncNativeBlocklist(
  rulesJson: string,
  protectionEnabled: boolean,
  blockPrivateNumbers: boolean,
  blockFraudSms: boolean,
): Promise<boolean> {
  if (!native) return false;
  return native.syncBlocklist(
    rulesJson,
    protectionEnabled,
    blockPrivateNumbers,
    blockFraudSms,
  );
}

export function getLastBlockedJson(): string | null {
  if (!native) return null;
  try {
    return native.getLastBlockedJson();
  } catch {
    return null;
  }
}

export function getLastBlockedSmsJson(): string | null {
  if (!native) return null;
  try {
    return native.getLastBlockedSmsJson();
  } catch {
    return null;
  }
}

export default {
  isAndroidCallScreeningAvailable,
  isCallScreeningRoleHeld,
  isSmsNotificationListenerEnabled,
  requestCallScreeningRole,
  openSmsNotificationListenerSettings,
  syncNativeBlocklist,
  getLastBlockedJson,
  getLastBlockedSmsJson,
};
