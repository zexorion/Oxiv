import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { DownloadState, MediaFormat, MediaItem, MediaResult } from '@/types';
import { useAppState } from '@/context/AppStateContext';
import { useI18n } from '@/i18n/I18nContext';
import {
  BackgroundNotificationLabels,
  downloadAndSaveFormat,
  downloadCollectionToGallery,
} from '@/services/downloadService';

const IDLE_STATE: DownloadState = { status: 'idle', progress: 0 };

interface DownloadContextValue {
  getFormatState: (mediaId: string, formatKey: string) => DownloadState;
  getSlideState: (mediaId: string, slideIndex: number) => DownloadState;
  getBatchState: (mediaId: string) => DownloadState;
  startFormatDownload: (
    media: MediaResult,
    format: MediaFormat,
    forceShare?: boolean
  ) => Promise<void>;
  startSlideDownload: (
    media: MediaResult,
    item: MediaItem,
    slideIndex: number
  ) => Promise<void>;
  startBatchDownload: (media: MediaResult, items: MediaItem[]) => Promise<void>;
}

const DownloadContext = createContext<DownloadContextValue | null>(null);

export function DownloadProvider({ children }: { children: React.ReactNode }) {
  const { settings, triggerHaptic } = useAppState();
  const { t } = useI18n();

  const [formatStates, setFormatStates] = useState<Record<string, DownloadState>>({});
  const [slideStates, setSlideStates] = useState<Record<string, DownloadState>>({});
  const [batchStates, setBatchStates] = useState<Record<string, DownloadState>>({});

  const buildNotificationLabels = useCallback((): BackgroundNotificationLabels => {
    const bg = t.backgroundDownload;
    return {
      activeTitle: bg.activeTitle,
      downloadingSubtitle: bg.downloadingSubtitle,
      fetchingSubtitle: bg.fetchingSubtitle,
      savingSubtitle: bg.savingSubtitle,
      batchSubtitle: bg.batchSubtitle,
      completedTitle: bg.completedTitle,
      completedSingleSubtitle: bg.completedSingleSubtitle,
      completedBatchSubtitle: bg.completedBatchSubtitle,
      failedTitle: bg.failedTitle,
      failedSubtitle: bg.failedSubtitle,
    };
  }, [t.backgroundDownload]);

  const formatErrorMessage = useCallback(
    (err: unknown): string => {
      const rawMsg = err instanceof Error ? err.message : String(err);
      if (rawMsg === 'PERMISSION_DENIED') return t.preview.permissionDenied;
      if (rawMsg === 'INVALID_MEDIA_PAYLOAD') return t.preview.invalidMediaPayload;
      return `${t.preview.downloadFailed}\n\n${rawMsg}`;
    },
    [t.preview]
  );

  const getFormatState = useCallback(
    (mediaId: string, formatKey: string): DownloadState =>
      formatStates[`${mediaId}::${formatKey}`] ?? IDLE_STATE,
    [formatStates]
  );

  const getSlideState = useCallback(
    (mediaId: string, slideIndex: number): DownloadState =>
      slideStates[`${mediaId}::${slideIndex}`] ?? IDLE_STATE,
    [slideStates]
  );

  const getBatchState = useCallback(
    (mediaId: string): DownloadState => batchStates[mediaId] ?? IDLE_STATE,
    [batchStates]
  );

  const startFormatDownload = useCallback(
    async (media: MediaResult, format: MediaFormat, forceShare = false) => {
      const formatKey = forceShare ? `${format.id}_share` : format.id;
      const stateKey = `${media.id}::${formatKey}`;
      triggerHaptic('light');

      setFormatStates((prev) => ({
        ...prev,
        [stateKey]: { status: 'downloading', progress: 0 },
      }));

      try {
        await downloadAndSaveFormat({
          format,
          title: media.title || `oxiv_${media.platform}`,
          platform: media.platform,
          apiBaseUrl: settings.apiBaseUrl,
          albumName: settings.saveAlbumName,
          forceShare,
          notificationLabels: buildNotificationLabels(),
          onProgress: ({ stage, progress, bytesWritten, totalBytes }) => {
            setFormatStates((prev) => ({
              ...prev,
              [stateKey]: {
                status: stage === 'saving' ? 'saving' : 'downloading',
                progress,
                bytesWritten,
                totalBytes,
              },
            }));
          },
        });

        triggerHaptic('success');
        setFormatStates((prev) => ({
          ...prev,
          [stateKey]: { status: 'saved', progress: 1 },
        }));
      } catch (err: unknown) {
        triggerHaptic('error');
        const displayMsg = formatErrorMessage(err);
        setFormatStates((prev) => ({
          ...prev,
          [stateKey]: { status: 'error', progress: 0, error: displayMsg },
        }));
        if (AppState.currentState === 'active') {
          Alert.alert(t.preview.downloadFailed, displayMsg);
        }
      }
    },
    [
      settings.apiBaseUrl,
      settings.saveAlbumName,
      triggerHaptic,
      buildNotificationLabels,
      formatErrorMessage,
      t.preview.downloadFailed,
    ]
  );

  const startSlideDownload = useCallback(
    async (media: MediaResult, item: MediaItem, slideIndex: number) => {
      const stateKey = `${media.id}::${slideIndex}`;
      triggerHaptic('light');

      setSlideStates((prev) => ({
        ...prev,
        [stateKey]: { status: 'downloading', progress: 0 },
      }));

      try {
        await downloadAndSaveFormat({
          format: {
            id: item.id,
            type: item.type === 'video' ? 'video' : 'image',
            label: item.label || `Item ${slideIndex + 1}`,
            extension: item.extension || (item.type === 'video' ? 'mp4' : 'jpg'),
            size: item.size || '',
            downloadUrl: item.url,
          },
          title: `${media.title || media.platform}_${slideIndex + 1}`,
          platform: media.platform,
          apiBaseUrl: settings.apiBaseUrl,
          albumName: settings.saveAlbumName,
          notificationLabels: buildNotificationLabels(),
          onProgress: ({ stage, progress }) => {
            setSlideStates((prev) => ({
              ...prev,
              [stateKey]: {
                status: stage === 'saving' ? 'saving' : 'downloading',
                progress,
              },
            }));
          },
        });

        triggerHaptic('success');
        setSlideStates((prev) => ({
          ...prev,
          [stateKey]: { status: 'saved', progress: 1 },
        }));
      } catch (err: unknown) {
        triggerHaptic('error');
        const displayMsg = formatErrorMessage(err);
        setSlideStates((prev) => ({
          ...prev,
          [stateKey]: { status: 'error', progress: 0, error: displayMsg },
        }));
        if (AppState.currentState === 'active') {
          Alert.alert(t.preview.downloadFailed, displayMsg);
        }
      }
    },
    [
      settings.apiBaseUrl,
      settings.saveAlbumName,
      triggerHaptic,
      buildNotificationLabels,
      formatErrorMessage,
      t.preview.downloadFailed,
    ]
  );

  const startBatchDownload = useCallback(
    async (media: MediaResult, items: MediaItem[]) => {
      if (items.length === 0) return;
      triggerHaptic('medium');

      setBatchStates((prev) => ({
        ...prev,
        [media.id]: {
          status: 'downloading',
          progress: 0,
          batchCurrent: 1,
          batchTotal: items.length,
        },
      }));

      try {
        const savedCount = await downloadCollectionToGallery({
          items,
          title: media.title || `oxiv_${media.platform}`,
          platform: media.platform,
          apiBaseUrl: settings.apiBaseUrl,
          albumName: settings.saveAlbumName,
          notificationLabels: buildNotificationLabels(),
          onItemProgress: (current, total, itemProgress) => {
            const overall = (current - 1 + itemProgress) / total;
            setBatchStates((prev) => ({
              ...prev,
              [media.id]: {
                status: 'downloading',
                progress: overall,
                batchCurrent: current,
                batchTotal: total,
              },
            }));
          },
        });

        triggerHaptic('success');
        setBatchStates((prev) => ({
          ...prev,
          [media.id]: {
            status: 'saved',
            progress: 1,
            batchCurrent: savedCount,
            batchTotal: items.length,
          },
        }));
      } catch (err: unknown) {
        triggerHaptic('error');
        const displayMsg = formatErrorMessage(err);
        setBatchStates((prev) => ({
          ...prev,
          [media.id]: { status: 'error', progress: 0, error: displayMsg },
        }));
        if (AppState.currentState === 'active') {
          Alert.alert(t.preview.downloadFailed, displayMsg);
        }
      }
    },
    [
      settings.apiBaseUrl,
      settings.saveAlbumName,
      triggerHaptic,
      buildNotificationLabels,
      formatErrorMessage,
      t.preview.downloadFailed,
    ]
  );

  const value = useMemo<DownloadContextValue>(
    () => ({
      getFormatState,
      getSlideState,
      getBatchState,
      startFormatDownload,
      startSlideDownload,
      startBatchDownload,
    }),
    [
      getFormatState,
      getSlideState,
      getBatchState,
      startFormatDownload,
      startSlideDownload,
      startBatchDownload,
    ]
  );

  return <DownloadContext.Provider value={value}>{children}</DownloadContext.Provider>;
}

export function useDownloads(): DownloadContextValue {
  const ctx = useContext(DownloadContext);
  if (!ctx) {
    throw new Error('useDownloads must be used within DownloadProvider');
  }
  return ctx;
}
