import { requireOptionalNativeModule } from 'expo-modules-core';

interface OxivBackgroundDownloadNativeModule {
  isSupported(): boolean;
  hasNotificationPermission(): boolean;
  requestNotificationPermission(): boolean;
  start(title: string, subtitle: string): boolean;
  updateProgress(
    title: string,
    subtitle: string,
    progress: number,
    indeterminate: boolean
  ): boolean;
  finish(
    completionTitle: string | null,
    completionSubtitle: string | null,
    showNotification: boolean
  ): boolean;
}

const NativeModule =
  requireOptionalNativeModule<OxivBackgroundDownloadNativeModule>('OxivBackgroundDownload');

export function isBackgroundDownloadSupported(): boolean {
  try {
    return NativeModule?.isSupported() ?? false;
  } catch {
    return false;
  }
}

export function requestBackgroundNotificationPermission(): boolean {
  try {
    return NativeModule?.requestNotificationPermission() ?? false;
  } catch {
    return false;
  }
}

export function startBackgroundDownloadNotification(title: string, subtitle: string): boolean {
  try {
    return NativeModule?.start(title, subtitle) ?? false;
  } catch {
    return false;
  }
}

export function updateBackgroundDownloadNotification(
  title: string,
  subtitle: string,
  progress: number,
  indeterminate = false
): boolean {
  try {
    return NativeModule?.updateProgress(title, subtitle, Math.round(progress), indeterminate) ?? false;
  } catch {
    return false;
  }
}

export function finishBackgroundDownloadNotification(
  completionTitle: string | null,
  completionSubtitle: string | null,
  showNotification: boolean
): boolean {
  try {
    return (
      NativeModule?.finish(completionTitle, completionSubtitle, showNotification) ?? false
    );
  } catch {
    return false;
  }
}
