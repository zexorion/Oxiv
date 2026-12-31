import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  FlatList,
  Dimensions,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import {
  Download,
  Check,
  Film,
  Music,
  Image as ImageIcon,
  Layers,
  Share2,
  RotateCcw,
  Eye,
  Heart,
  Play,
  Grid,
  X,
} from 'lucide-react-native';
import { DownloadState, MediaFormat, MediaItem, MediaResult } from '@/types';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { CollectionKind } from '@/i18n/translations';
import { useAppState } from '@/context/AppStateContext';
import { FONTS } from '@/theme/tokens';
import { PlatformIcon } from './PlatformIcon';
import { getPlatformDisplayName } from '@/lib/platformRegistry';
import {
  downloadAndSaveFormat,
  downloadCollectionToGallery,
  formatBytesCompact,
} from '@/services/downloadService';

interface MediaPreviewProps {
  media: MediaResult;
  onNewExtract: () => void;
}

const SCREEN_WIDTH = Dimensions.get('window').width;
const PREVIEW_WIDTH = SCREEN_WIDTH - 36;
const GRID_GAP = 8;
const GRID_THUMB_SIZE = Math.floor((SCREEN_WIDTH - 36 - GRID_GAP * 2) / 3);

function ActiveVideoPlayer({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.play();
  });

  return (
    <VideoView
      player={player}
      style={styles.videoViewport}
      contentFit="contain"
      nativeControls
    />
  );
}

export const MediaPreview = React.memo(function MediaPreview({
  media,
  onNewExtract,
}: MediaPreviewProps) {
  const { colors } = useTheme();
  const { t, isRTL } = useI18n();
  const { settings, triggerHaptic } = useAppState();

  const [activeSlide, setActiveSlide] = useState(0);
  const [isPlayingVideo, setIsPlayingVideo] = useState(false);
  const [playingSlideIndex, setPlayingSlideIndex] = useState<number | null>(null);
  const [downloadStates, setDownloadStates] = useState<Record<string, DownloadState>>({});
  const [batchState, setBatchState] = useState<DownloadState>({ status: 'idle', progress: 0 });
  const [currentItemState, setCurrentItemState] = useState<DownloadState>({
    status: 'idle',
    progress: 0,
  });

  // Compact Media Picker Modal state (replaces stacked individual cards)
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());

  const collectionItems: MediaItem[] = useMemo(() => media.items ?? [], [media.items]);
  const isCarousel = collectionItems.length > 1;

  const collectionKind = useMemo<CollectionKind>(() => {
    if (collectionItems.length === 0) return 'photos';
    const photos = collectionItems.filter((it) => it.type === 'image').length;
    const videos = collectionItems.filter((it) => it.type === 'video').length;
    if (photos > 0 && videos > 0) return 'mixed';
    if (videos > 0) return 'videos';
    return 'photos';
  }, [collectionItems]);

  const activeSlideItem = isCarousel ? collectionItems[activeSlide] ?? null : null;

  useEffect(() => {
    setIsPlayingVideo(false);
    setPlayingSlideIndex(null);
    setActiveSlide(0);
    setDownloadStates({});
    setBatchState({ status: 'idle', progress: 0 });
    setCurrentItemState({ status: 'idle', progress: 0 });
    setIsPickerOpen(false);
    setSelectedIndices(new Set(collectionItems.map((_, i) => i)));
  }, [media.id, collectionItems]);

  const primaryVideoUrl = useMemo(() => {
    if (isCarousel) return null;
    const vid = media.formats.find(
      (f) => f.type === 'video' && f.downloadUrl && f.downloadUrl.startsWith('http')
    );
    return vid?.downloadUrl ?? null;
  }, [media.formats, isCarousel]);

  const collectionUrls = useMemo(
    () => new Set(collectionItems.map((it) => it.url)),
    [collectionItems]
  );

  /**
   * For multi-item photo/video albums (isCarousel), we consolidate all individual
   * collection streams into the compact Collection Box + Media Picker Modal, and only
   * show extra distinct streams (e.g. Isolated Soundtrack MP3) below!
   */
  const downloadableFormats = useMemo(
    () =>
      media.formats.filter((f) => {
        if (f.type === 'archive' || !f.downloadUrl || !f.downloadUrl.startsWith('http')) {
          return false;
        }
        if (isCarousel && (f.type === 'image' || collectionUrls.has(f.downloadUrl))) {
          return false;
        }
        return true;
      }),
    [media.formats, isCarousel, collectionUrls]
  );

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: Array<{ index?: number | null }> }) => {
      if (viewableItems.length > 0 && typeof viewableItems[0].index === 'number') {
        const nextIndex = viewableItems[0].index;
        setActiveSlide(nextIndex);
        setPlayingSlideIndex((prev) => (prev === nextIndex ? prev : null));
        setCurrentItemState({ status: 'idle', progress: 0 });
      }
    },
    []
  );

  const handleDownloadFormat = async (format: MediaFormat, forceShare = false) => {
    const key = forceShare ? `${format.id}_share` : format.id;
    triggerHaptic('light');

    setDownloadStates((prev) => ({
      ...prev,
      [key]: { status: 'downloading', progress: 0 },
    }));

    try {
      await downloadAndSaveFormat({
        format,
        title: media.title || `oxiv_${media.platform}`,
        platform: media.platform,
        apiBaseUrl: settings.apiBaseUrl,
        albumName: settings.saveAlbumName,
        forceShare,
        onProgress: ({ stage, progress, bytesWritten, totalBytes }) => {
          setDownloadStates((prev) => ({
            ...prev,
            [key]: {
              status: stage === 'saving' ? 'saving' : 'downloading',
              progress,
              bytesWritten,
              totalBytes,
            },
          }));
        },
      });

      triggerHaptic('success');
      setDownloadStates((prev) => ({
        ...prev,
        [key]: { status: 'saved', progress: 1 },
      }));
    } catch (err: unknown) {
      triggerHaptic('error');
      const rawMsg = err instanceof Error ? err.message : String(err);
      const displayMsg =
        rawMsg === 'PERMISSION_DENIED'
          ? t.preview.permissionDenied
          : rawMsg === 'INVALID_MEDIA_PAYLOAD'
            ? t.preview.invalidMediaPayload
            : `${t.preview.downloadFailed}\n\n${rawMsg}`;
      setDownloadStates((prev) => ({
        ...prev,
        [key]: { status: 'error', progress: 0, error: displayMsg },
      }));
      Alert.alert(t.preview.downloadFailed, displayMsg);
    }
  };

  const handleSaveCurrentSlide = async () => {
    const current = collectionItems[activeSlide];
    if (!current) return;
    triggerHaptic('light');
    setCurrentItemState({ status: 'downloading', progress: 0 });

    try {
      await downloadAndSaveFormat({
        format: {
          id: current.id,
          type: current.type === 'video' ? 'video' : 'image',
          label: current.label || `Item ${activeSlide + 1}`,
          extension: current.extension || (current.type === 'video' ? 'mp4' : 'jpg'),
          size: current.size || '',
          downloadUrl: current.url,
        },
        title: `${media.title || media.platform}_${activeSlide + 1}`,
        platform: media.platform,
        apiBaseUrl: settings.apiBaseUrl,
        albumName: settings.saveAlbumName,
        onProgress: ({ stage, progress }) => {
          setCurrentItemState({
            status: stage === 'saving' ? 'saving' : 'downloading',
            progress,
          });
        },
      });
      triggerHaptic('success');
      setCurrentItemState({ status: 'saved', progress: 1 });
    } catch (err: unknown) {
      triggerHaptic('error');
      const rawMsg = err instanceof Error ? err.message : String(err);
      const displayMsg =
        rawMsg === 'PERMISSION_DENIED'
          ? t.preview.permissionDenied
          : rawMsg === 'INVALID_MEDIA_PAYLOAD'
            ? t.preview.invalidMediaPayload
            : `${t.preview.downloadFailed}\n\n${rawMsg}`;
      setCurrentItemState({ status: 'error', progress: 0, error: displayMsg });
      Alert.alert(t.preview.downloadFailed, displayMsg);
    }
  };

  const handleSaveBatch = async (targetItems: MediaItem[]) => {
    if (targetItems.length === 0) return;
    triggerHaptic('medium');
    setIsPickerOpen(false);

    setBatchState({
      status: 'downloading',
      progress: 0,
      batchCurrent: 1,
      batchTotal: targetItems.length,
    });

    try {
      const savedCount = await downloadCollectionToGallery({
        items: targetItems,
        title: media.title || `oxiv_${media.platform}`,
        platform: media.platform,
        apiBaseUrl: settings.apiBaseUrl,
        albumName: settings.saveAlbumName,
        onItemProgress: (current, total, itemProgress) => {
          const overall = (current - 1 + itemProgress) / total;
          setBatchState({
            status: 'downloading',
            progress: overall,
            batchCurrent: current,
            batchTotal: total,
          });
        },
      });

      triggerHaptic('success');
      setBatchState({
        status: 'saved',
        progress: 1,
        batchCurrent: savedCount,
        batchTotal: targetItems.length,
      });
    } catch (err: unknown) {
      triggerHaptic('error');
      const rawMsg = err instanceof Error ? err.message : String(err);
      const displayMsg =
        rawMsg === 'PERMISSION_DENIED'
          ? t.preview.permissionDenied
          : rawMsg === 'INVALID_MEDIA_PAYLOAD'
            ? t.preview.invalidMediaPayload
            : `${t.preview.downloadFailed}\n\n${rawMsg}`;
      setBatchState({ status: 'error', progress: 0, error: displayMsg });
      Alert.alert(t.preview.downloadFailed, displayMsg);
    }
  };

  const toggleSelectIndex = (idx: number) => {
    triggerHaptic('light');
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const renderFormatIcon = (type: MediaFormat['type']) => {
    if (type === 'video') return <Film size={15} color={colors.ink} />;
    if (type === 'audio') return <Music size={15} color={colors.ink} />;
    return <ImageIcon size={15} color={colors.ink} />;
  };

  return (
    <View style={styles.container}>
      {/* Top Action Bar */}
      <View
        style={[
          styles.topRow,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        <View
          style={[
            styles.platformTag,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.hairline,
            },
          ]}
        >
          <PlatformIcon platform={media.platform} size={12} color={colors.ink} />
          <Text style={[styles.platformTagText, { color: colors.ink }]}>
            {getPlatformDisplayName(media.platform).toUpperCase()}
          </Text>
          {media.mediaSource === 'quoted' && (
            <Text style={[styles.quotedText, { color: colors.muted }]}>
              • {t.preview.quotedBadge}
            </Text>
          )}
        </View>

        <Pressable
          onPress={onNewExtract}
          style={({ pressed }) => [
            styles.newBtn,
            {
              backgroundColor: colors.surfaceCard,
              borderColor: colors.hairline,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <RotateCcw size={13} color={colors.ink} />
          <Text style={[styles.newBtnText, { color: colors.ink }]}>{t.preview.newExtract}</Text>
        </Pressable>
      </View>

      {/* Media Viewport Card */}
      <View
        style={[
          styles.viewportCard,
          {
            backgroundColor: colors.surfaceCard,
            borderColor: colors.hairline,
          },
        ]}
      >
        {isCarousel ? (
          <View style={styles.carouselWrapper}>
            <FlatList
              data={collectionItems}
              keyExtractor={(item) => item.id}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onViewableItemsChanged={onViewableItemsChanged}
              viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
              renderItem={({ item, index }) => (
                <View style={styles.carouselSlide}>
                  {item.type === 'video' ? (
                    playingSlideIndex === index ? (
                      <ActiveVideoPlayer uri={item.url} />
                    ) : (
                      <Pressable
                        onPress={() => {
                          triggerHaptic('light');
                          setPlayingSlideIndex(index);
                        }}
                        style={styles.videoPosterWrap}
                      >
                        <Image
                          source={{ uri: item.thumbnail || item.url }}
                          style={styles.carouselImage}
                          contentFit="contain"
                          transition={180}
                        />
                        <View style={styles.playOverlay}>
                          <View style={styles.playButton}>
                            <Play size={22} color="#141414" fill="#141414" />
                          </View>
                        </View>
                      </Pressable>
                    )
                  ) : (
                    <Image
                      source={{ uri: item.thumbnail || item.url }}
                      style={styles.carouselImage}
                      contentFit="contain"
                      transition={180}
                    />
                  )}
                </View>
              )}
            />
            <View
              style={[
                styles.floatingBadge,
                {
                  backgroundColor: colors.overlayDark,
                  borderColor: colors.overlayBorder,
                },
              ]}
            >
              {activeSlideItem?.type === 'video' ? (
                <Film size={11} color="#ffffff" />
              ) : (
                <Layers size={11} color="#ffffff" />
              )}
              <Text style={styles.floatingBadgeText}>
                {t.preview.slideCounter(activeSlide + 1, collectionItems.length)}
              </Text>
            </View>
          </View>
        ) : primaryVideoUrl ? (
          <View style={styles.videoContainer}>
            {isPlayingVideo ? (
              <ActiveVideoPlayer uri={primaryVideoUrl} />
            ) : (
              <Pressable
                onPress={() => {
                  triggerHaptic('light');
                  setIsPlayingVideo(true);
                }}
                style={styles.videoPosterWrap}
              >
                <Image
                  source={{ uri: media.thumbnail }}
                  style={styles.singleImage}
                  contentFit="contain"
                  transition={180}
                />
                <View style={styles.playOverlay}>
                  <View style={styles.playButton}>
                    <Play size={22} color="#141414" fill="#141414" />
                  </View>
                </View>
              </Pressable>
            )}
            {media.duration ? (
              <View
                style={[
                  styles.floatingBadge,
                  {
                    backgroundColor: colors.overlayDark,
                    borderColor: colors.overlayBorder,
                  },
                ]}
              >
                <Text style={styles.floatingBadgeText}>{media.duration}</Text>
              </View>
            ) : null}
          </View>
        ) : (
          <View style={styles.imageContainer}>
            <Image
              source={{ uri: media.thumbnail || downloadableFormats[0]?.downloadUrl }}
              style={styles.singleImage}
              contentFit="contain"
              transition={180}
            />
          </View>
        )}

        {/* Author & Caption Metadata */}
        <View
          style={[
            styles.metaBox,
            {
              borderTopColor: colors.hairline,
            },
          ]}
        >
          <View
            style={[
              styles.authorRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            {media.author.avatar ? (
              <Image source={{ uri: media.author.avatar }} style={styles.avatar} />
            ) : (
              <View
                style={[
                  styles.avatarFallback,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.hairline },
                ]}
              >
                <PlatformIcon platform={media.platform} size={13} color={colors.muted} />
              </View>
            )}
            <View style={[styles.authorInfo, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
              <Text numberOfLines={1} style={[styles.authorName, { color: colors.ink }]}>
                {media.author.name || 'Creator'}
              </Text>
              {media.author.handle ? (
                <Text numberOfLines={1} style={[styles.authorHandle, { color: colors.muted }]}>
                  {media.author.handle}
                </Text>
              ) : null}
            </View>

            {media.stats && (media.stats.likes || media.stats.views) ? (
              <View style={styles.statsWrap}>
                {media.stats.views ? (
                  <View style={styles.statPill}>
                    <Eye size={11} color={colors.muted} />
                    <Text style={[styles.statText, { color: colors.muted }]}>
                      {media.stats.views}
                    </Text>
                  </View>
                ) : null}
                {media.stats.likes ? (
                  <View style={styles.statPill}>
                    <Heart size={11} color={colors.muted} />
                    <Text style={[styles.statText, { color: colors.muted }]}>
                      {media.stats.likes}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>

          {media.title ? (
            <Text
              numberOfLines={3}
              style={[
                styles.mediaTitle,
                { color: colors.body, textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {media.title}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Compact Consolidated Collection Controls (Replaces 16+ stacked Photo cards!) */}
      {isCarousel && (
        <View
          style={[
            styles.collectionBox,
            { backgroundColor: colors.surfaceCard, borderColor: colors.hairline },
          ]}
        >
          {/* Save All Primary Action */}
          <Pressable
            onPress={() => handleSaveBatch(collectionItems)}
            disabled={batchState.status === 'downloading'}
            style={({ pressed }) => [
              styles.batchCard,
              {
                backgroundColor: colors.btnPrimaryBg,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            <View style={styles.batchRow}>
              {batchState.status === 'downloading' ? (
                <ActivityIndicator size="small" color={colors.btnPrimaryFg} />
              ) : batchState.status === 'saved' ? (
                <Check size={16} color={colors.btnPrimaryFg} strokeWidth={2.6} />
              ) : (
                <Layers size={16} color={colors.btnPrimaryFg} />
              )}
              <Text style={[styles.batchText, { color: colors.btnPrimaryFg }]}>
                {batchState.status === 'downloading'
                  ? t.preview.savingBatch(
                      batchState.batchCurrent ?? 1,
                      batchState.batchTotal ?? collectionItems.length
                    )
                  : batchState.status === 'saved'
                    ? t.preview.savedBatch(batchState.batchCurrent ?? collectionItems.length)
                    : t.preview.saveAllGallery(collectionItems.length, collectionKind)}
              </Text>
            </View>
            {batchState.status === 'downloading' && (
              <View style={[styles.progressTrack, { backgroundColor: 'rgba(128,128,128,0.28)' }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.max(5, Math.round(batchState.progress * 100))}%`,
                      backgroundColor: colors.btnPrimaryFg,
                    },
                  ]}
                />
              </View>
            )}
          </Pressable>

          {/* Compact Secondary Row: Save Current Slide + Select Specific Photos Modal */}
          <View
            style={[
              styles.collectionSecondaryRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <Pressable
              onPress={handleSaveCurrentSlide}
              disabled={currentItemState.status === 'downloading'}
              style={({ pressed }) => [
                styles.collectionSubBtn,
                {
                  backgroundColor:
                    currentItemState.status === 'saved'
                      ? colors.successBg
                      : colors.surfaceElevated,
                  borderColor:
                    currentItemState.status === 'saved' ? colors.success : colors.hairline,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              {currentItemState.status === 'downloading' ||
              currentItemState.status === 'saving' ? (
                <ActivityIndicator size="small" color={colors.ink} />
              ) : currentItemState.status === 'saved' ? (
                <Check size={14} color={colors.success} strokeWidth={2.5} />
              ) : (
                <Download size={14} color={colors.ink} />
              )}
              <Text
                style={[
                  styles.collectionSubText,
                  {
                    color:
                      currentItemState.status === 'saved' ? colors.success : colors.ink,
                  },
                ]}
              >
                {currentItemState.status === 'saved'
                  ? t.preview.saved
                  : t.preview.saveCurrentPhoto(
                      activeSlide + 1,
                      activeSlideItem?.type === 'video'
                    )}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                triggerHaptic('light');
                setIsPickerOpen(true);
              }}
              disabled={batchState.status === 'downloading'}
              style={({ pressed }) => [
                styles.collectionSubBtn,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.hairline,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Grid size={14} color={colors.ink} />
              <Text style={[styles.collectionSubText, { color: colors.ink }]}>
                {t.preview.selectPhotos(collectionItems.length, collectionKind)}
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Available Streams Section (Single Media or Extra Audio/Video Tracks) */}
      {downloadableFormats.length > 0 && (
        <>
          <View style={styles.streamsHeader}>
            <Text
              style={[
                styles.sectionLabel,
                { color: colors.muted, textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {t.preview.availableStreams} ({downloadableFormats.length})
            </Text>
          </View>

          <View style={styles.formatsList}>
            {downloadableFormats.map((fmt) => {
              const state = downloadStates[fmt.id] ?? { status: 'idle', progress: 0 };
              const shareState = downloadStates[`${fmt.id}_share`] ?? {
                status: 'idle',
                progress: 0,
              };
              const isBusy = state.status === 'downloading' || state.status === 'saving';
              const isSaved = state.status === 'saved';
              const pct = Math.round(state.progress * 100);

              return (
                <View
                  key={fmt.id}
                  style={[
                    styles.formatCard,
                    {
                      backgroundColor: colors.surfaceCard,
                      borderColor: isSaved ? colors.success : colors.hairline,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.formatTop,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                    ]}
                  >
                    <View
                      style={[
                        styles.formatIconBox,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.hairline,
                        },
                      ]}
                    >
                      {renderFormatIcon(fmt.type)}
                    </View>

                    <View
                      style={[
                        styles.formatInfo,
                        { alignItems: isRTL ? 'flex-end' : 'flex-start' },
                      ]}
                    >
                      <Text numberOfLines={1} style={[styles.formatLabel, { color: colors.ink }]}>
                        {fmt.label}
                      </Text>
                      <Text style={[styles.formatMeta, { color: colors.muted }]}>
                        {fmt.extension.toUpperCase()}
                        {fmt.resolution ? ` • ${fmt.resolution}` : ''}
                        {fmt.size && fmt.size !== '0 KB' ? ` • ${fmt.size}` : ''}
                      </Text>
                    </View>

                    <View style={styles.formatActions}>
                      <Pressable
                        onPress={() => handleDownloadFormat(fmt, true)}
                        disabled={shareState.status === 'downloading'}
                        accessibilityLabel={t.preview.share}
                        style={({ pressed }) => [
                          styles.iconActionBtn,
                          {
                            backgroundColor: colors.surfaceElevated,
                            borderColor: colors.hairline,
                            opacity: pressed ? 0.7 : 1,
                          },
                        ]}
                      >
                        {shareState.status === 'downloading' ? (
                          <ActivityIndicator size="small" color={colors.ink} />
                        ) : (
                          <Share2 size={14} color={colors.ink} />
                        )}
                      </Pressable>

                      <Pressable
                        onPress={() => handleDownloadFormat(fmt, false)}
                        disabled={isBusy}
                        style={({ pressed }) => [
                          styles.saveBtn,
                          {
                            backgroundColor: isSaved ? colors.successBg : colors.btnPrimaryBg,
                            borderColor: isSaved ? colors.success : colors.btnPrimaryBg,
                            opacity: pressed ? 0.85 : 1,
                          },
                        ]}
                      >
                        {isBusy ? (
                          <ActivityIndicator size="small" color={colors.btnPrimaryFg} />
                        ) : isSaved ? (
                          <Check size={14} color={colors.success} strokeWidth={2.5} />
                        ) : (
                          <Download size={14} color={colors.btnPrimaryFg} />
                        )}
                        <Text
                          style={[
                            styles.saveBtnText,
                            { color: isSaved ? colors.success : colors.btnPrimaryFg },
                          ]}
                        >
                          {state.status === 'saving'
                            ? t.preview.savingToGallery
                            : isBusy
                              ? t.preview.downloading(pct)
                              : isSaved
                                ? t.preview.saved
                                : fmt.type === 'audio'
                                  ? t.preview.saveAudio
                                  : t.preview.saveToGallery}
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                  {isBusy && (
                    <View style={styles.progressWrap}>
                      <View
                        style={[styles.progressTrack, { backgroundColor: colors.surfaceElevated }]}
                      >
                        <View
                          style={[
                            styles.progressFill,
                            {
                              width: `${Math.max(6, pct)}%`,
                              backgroundColor: colors.ink,
                            },
                          ]}
                        />
                      </View>
                      {state.bytesWritten ? (
                        <Text style={[styles.bytesText, { color: colors.muted }]}>
                          {formatBytesCompact(state.bytesWritten)}
                          {state.totalBytes ? ` / ${formatBytesCompact(state.totalBytes)}` : ''}
                        </Text>
                      ) : null}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </>
      )}

      {/* Multi-Photo Grid Picker Modal */}
      <Modal
        visible={isPickerOpen}
        animationType="slide"
        onRequestClose={() => setIsPickerOpen(false)}
      >
        <SafeAreaView
          edges={['top', 'bottom']}
          style={[styles.modalSafe, { backgroundColor: colors.canvas }]}
        >
          {/* Modal Header */}
          <View
            style={[
              styles.modalHeader,
              {
                borderBottomColor: colors.hairline,
                flexDirection: isRTL ? 'row-reverse' : 'row',
              },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.ink }]}>
              {t.preview.selectPhotosTitle(collectionKind)}
            </Text>
            <Pressable
              onPress={() => setIsPickerOpen(false)}
              style={[
                styles.modalCloseBtn,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.hairline },
              ]}
            >
              <X size={18} color={colors.ink} />
            </Pressable>
          </View>

          {/* Select All / Clear Toolbar */}
          <View
            style={[
              styles.modalToolbar,
              {
                borderBottomColor: colors.hairline,
                flexDirection: isRTL ? 'row-reverse' : 'row',
              },
            ]}
          >
            <Text style={[styles.modalCount, { color: colors.muted }]}>
              [{selectedIndices.size} / {collectionItems.length}]
            </Text>
            <View style={styles.modalToolbarBtns}>
              <Pressable
                onPress={() => {
                  triggerHaptic('light');
                  setSelectedIndices(new Set(collectionItems.map((_, i) => i)));
                }}
                style={[
                  styles.toolbarPill,
                  { backgroundColor: colors.surfaceCard, borderColor: colors.hairline },
                ]}
              >
                <Text style={[styles.toolbarPillText, { color: colors.ink }]}>
                  {t.preview.selectAll}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  triggerHaptic('light');
                  setSelectedIndices(new Set());
                }}
                style={[
                  styles.toolbarPill,
                  { backgroundColor: colors.surfaceCard, borderColor: colors.hairline },
                ]}
              >
                <Text style={[styles.toolbarPillText, { color: colors.muted }]}>
                  {t.preview.deselectAll}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* 3-Column Photo Grid */}
          <FlatList
            data={collectionItems}
            keyExtractor={(item) => item.id}
            numColumns={3}
            contentContainerStyle={styles.gridContent}
            columnWrapperStyle={{ gap: GRID_GAP }}
            ItemSeparatorComponent={() => <View style={{ height: GRID_GAP }} />}
            renderItem={({ item, index }) => {
              const selected = selectedIndices.has(index);
              return (
                <Pressable
                  onPress={() => toggleSelectIndex(index)}
                  style={[
                    styles.gridCell,
                    {
                      borderColor: selected ? colors.ink : colors.hairline,
                      borderWidth: selected ? 2 : 1,
                    },
                  ]}
                >
                  <Image
                    source={{ uri: item.thumbnail || item.url }}
                    style={[styles.gridImg, { opacity: selected ? 1 : 0.45 }]}
                    contentFit="cover"
                  />
                  <View
                    style={[
                      styles.gridIndexBadge,
                      { backgroundColor: colors.overlayDark },
                    ]}
                  >
                    {item.type === 'video' && <Film size={10} color="#ffffff" />}
                    <Text style={styles.gridIndexText}>{index + 1}</Text>
                  </View>
                  <View
                    style={[
                      styles.gridCheck,
                      selected
                        ? { backgroundColor: colors.ink, borderColor: colors.ink }
                        : { backgroundColor: 'rgba(0,0,0,0.45)', borderColor: '#ffffff' },
                    ]}
                  >
                    {selected && <Check size={12} color={colors.canvas} strokeWidth={3} />}
                  </View>
                </Pressable>
              );
            }}
          />

          {/* Sticky Bottom Confirm Save Button */}
          <View
            style={[
              styles.modalFooter,
              { backgroundColor: colors.canvas, borderTopColor: colors.hairline },
            ]}
          >
            <Pressable
              disabled={selectedIndices.size === 0}
              onPress={() => {
                const chosen = collectionItems.filter((_, i) => selectedIndices.has(i));
                handleSaveBatch(chosen);
              }}
              style={({ pressed }) => [
                styles.batchCard,
                {
                  backgroundColor: colors.btnPrimaryBg,
                  opacity: selectedIndices.size === 0 ? 0.4 : pressed ? 0.85 : 1,
                },
              ]}
            >
              <View style={styles.batchRow}>
                <Download size={16} color={colors.btnPrimaryFg} />
                <Text style={[styles.batchText, { color: colors.btnPrimaryFg }]}>
                  {t.preview.saveSelected(selectedIndices.size)}
                </Text>
              </View>
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginTop: 22,
    gap: 12,
  },
  topRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  platformTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  platformTagText: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  quotedText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  newBtnText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12,
  },
  viewportCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  videoContainer: {
    width: '100%',
    height: 300,
    backgroundColor: '#000000',
    position: 'relative',
  },
  videoPosterWrap: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  playOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  playButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(237,237,237,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
  },
  videoViewport: {
    width: '100%',
    height: '100%',
  },
  imageContainer: {
    width: '100%',
    height: 300,
    backgroundColor: '#0b0b0b',
  },
  singleImage: {
    width: '100%',
    height: '100%',
  },
  carouselWrapper: {
    width: '100%',
    height: 320,
    backgroundColor: '#0b0b0b',
    position: 'relative',
  },
  carouselSlide: {
    width: PREVIEW_WIDTH - 2,
    height: 320,
  },
  carouselImage: {
    width: '100%',
    height: '100%',
  },
  floatingBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
  },
  floatingBadgeText: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    color: '#ffffff',
  },
  metaBox: {
    padding: 14,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    gap: 10,
  },
  authorRow: {
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  avatarFallback: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authorInfo: {
    flex: 1,
  },
  authorName: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13,
  },
  authorHandle: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  statsWrap: {
    flexDirection: 'row',
    gap: 10,
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  mediaTitle: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 19,
  },
  collectionBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  collectionSecondaryRow: {
    gap: 10,
  },
  collectionSubBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: 1,
  },
  collectionSubText: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
  },
  batchCard: {
    borderRadius: 10,
    paddingVertical: 13,
    paddingHorizontal: 16,
    gap: 10,
  },
  batchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  batchText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13,
  },
  streamsHeader: {
    marginTop: 4,
  },
  sectionLabel: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    letterSpacing: 1.1,
  },
  formatsList: {
    gap: 10,
  },
  formatCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  formatTop: {
    alignItems: 'center',
    gap: 10,
  },
  formatIconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formatInfo: {
    flex: 1,
    gap: 2,
  },
  formatLabel: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13,
  },
  formatMeta: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  formatActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  saveBtnText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12,
  },
  progressWrap: {
    gap: 5,
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  bytesText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    textAlign: 'right',
  },
  modalSafe: {
    flex: 1,
  },
  modalHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
  },
  modalTitle: {
    fontFamily: FONTS.display,
    fontSize: 22,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalToolbar: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
  },
  modalCount: {
    fontFamily: FONTS.monoBold,
    fontSize: 12,
  },
  modalToolbarBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  toolbarPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 7,
    borderWidth: 1,
  },
  toolbarPillText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  gridContent: {
    padding: 18,
    paddingBottom: 28,
  },
  gridCell: {
    width: GRID_THUMB_SIZE,
    height: GRID_THUMB_SIZE,
    borderRadius: 10,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#0b0b0b',
  },
  gridImg: {
    width: '100%',
    height: '100%',
  },
  gridIndexBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  gridIndexText: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    color: '#ffffff',
  },
  gridCheck: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalFooter: {
    padding: 16,
    borderTopWidth: 1,
    borderStyle: 'dashed',
  },
});
