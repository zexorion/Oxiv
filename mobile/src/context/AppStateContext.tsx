import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { AppSettings, Platform, RecentExtraction } from '@/types';
import {
  UpdateInfo,
  checkForMobileUpdate,
  dismissUpdateVersion,
  getDismissedUpdateVersion,
} from '@/services/updateService';

export const DEFAULT_API_BASE_URL = 'https://oxivdl.vercel.app';

const SETTINGS_KEY = 'oxiv_mobile_settings_v1';
const RECENTS_KEY = 'oxiv_mobile_recents_v1';
const MAX_RECENTS = 40;

const DEFAULT_SETTINGS: AppSettings = {
  apiBaseUrl: DEFAULT_API_BASE_URL,
  autoDetectClipboard: true,
  hapticsEnabled: true,
  saveAlbumName: 'Oxiv',
};

interface AppStateContextValue {
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetApiBaseUrl: () => void;
  recents: RecentExtraction[];
  addRecent: (item: Omit<RecentExtraction, 'id' | 'timestamp'>) => void;
  removeRecent: (id: string) => void;
  clearRecents: () => void;
  pendingRequest: { url: string; id: number } | null;
  queueExternalUrl: (url: string) => void;
  consumePendingUrl: (id: number) => void;
  triggerHaptic: (type?: 'light' | 'medium' | 'success' | 'error') => void;
  availableUpdate: UpdateInfo | null;
  updateDismissed: boolean;
  checkUpdates: (force?: boolean) => Promise<UpdateInfo | null>;
  dismissUpdate: () => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [recents, setRecents] = useState<RecentExtraction[]>([]);
  const [pendingRequest, setPendingRequest] = useState<{ url: string; id: number } | null>(null);
  const [availableUpdate, setAvailableUpdate] = useState<UpdateInfo | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);

  useEffect(() => {
    Promise.all([AsyncStorage.getItem(SETTINGS_KEY), AsyncStorage.getItem(RECENTS_KEY)])
      .then(([rawSettings, rawRecents]) => {
        if (rawSettings) {
          try {
            const parsed = JSON.parse(rawSettings) as Partial<AppSettings>;
            setSettings({
              ...DEFAULT_SETTINGS,
              ...parsed,
              apiBaseUrl: parsed.apiBaseUrl?.trim() || DEFAULT_API_BASE_URL,
            });
          } catch {}
        }
        if (rawRecents) {
          try {
            const parsed = JSON.parse(rawRecents) as RecentExtraction[];
            if (Array.isArray(parsed)) {
              setRecents(parsed.slice(0, MAX_RECENTS));
            }
          } catch {}
        }
      })
      .catch(() => {});
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next: AppSettings = { ...prev, ...patch };
      AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const resetApiBaseUrl = useCallback(() => {
    updateSettings({ apiBaseUrl: DEFAULT_API_BASE_URL });
  }, [updateSettings]);

  const addRecent = useCallback((item: Omit<RecentExtraction, 'id' | 'timestamp'>) => {
    setRecents((prev) => {
      const filtered = prev.filter((r) => r.url !== item.url);
      const entry: RecentExtraction = {
        ...item,
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
      };
      const next = [entry, ...filtered].slice(0, MAX_RECENTS);
      AsyncStorage.setItem(RECENTS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const removeRecent = useCallback((id: string) => {
    setRecents((prev) => {
      const next = prev.filter((r) => r.id !== id);
      AsyncStorage.setItem(RECENTS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const clearRecents = useCallback(() => {
    setRecents([]);
    AsyncStorage.removeItem(RECENTS_KEY).catch(() => {});
  }, []);

  const queueExternalUrl = useCallback((url: string) => {
    setPendingRequest({ url, id: Date.now() + Math.random() });
  }, []);

  const consumePendingUrl = useCallback((id: number) => {
    setPendingRequest((prev) => (prev && prev.id === id ? null : prev));
  }, []);

  const checkUpdates = useCallback(async (force = false): Promise<UpdateInfo | null> => {
    const [info, dismissed] = await Promise.all([
      checkForMobileUpdate(force),
      getDismissedUpdateVersion(),
    ]);
    if (info) {
      setAvailableUpdate(info);
      setUpdateDismissed(
        !force && Boolean(dismissed && dismissed === info.latestVersion)
      );
    }
    return info;
  }, []);

  const dismissUpdate = useCallback(() => {
    setUpdateDismissed(true);
    if (availableUpdate?.latestVersion) {
      dismissUpdateVersion(availableUpdate.latestVersion).catch(() => {});
    }
  }, [availableUpdate?.latestVersion]);

  useEffect(() => {
    checkUpdates(false).catch(() => {});
  }, [checkUpdates]);

  const triggerHaptic = useCallback(
    (type: 'light' | 'medium' | 'success' | 'error' = 'light') => {
      if (!settings.hapticsEnabled) return;
      try {
        if (type === 'success') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        } else if (type === 'error') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        } else if (type === 'medium') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        } else {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
      } catch {}
    },
    [settings.hapticsEnabled]
  );

  const value = useMemo<AppStateContextValue>(
    () => ({
      settings,
      updateSettings,
      resetApiBaseUrl,
      recents,
      addRecent,
      removeRecent,
      clearRecents,
      pendingRequest,
      queueExternalUrl,
      consumePendingUrl,
      triggerHaptic,
      availableUpdate,
      updateDismissed,
      checkUpdates,
      dismissUpdate,
    }),
    [
      settings,
      updateSettings,
      resetApiBaseUrl,
      recents,
      addRecent,
      removeRecent,
      clearRecents,
      pendingRequest,
      queueExternalUrl,
      consumePendingUrl,
      triggerHaptic,
      availableUpdate,
      updateDismissed,
      checkUpdates,
      dismissUpdate,
    ]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return ctx;
}

export function sanitizePlatform(platform: string | undefined): Platform {
  if (
    platform === 'tiktok' ||
    platform === 'instagram' ||
    platform === 'pinterest' ||
    platform === 'x' ||
    platform === 'facebook'
  ) {
    return platform;
  }
  return 'unknown';
}
