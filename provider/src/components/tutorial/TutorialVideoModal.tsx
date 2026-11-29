import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  StatusBar,
  AppState,
  Image,
  LayoutChangeEvent,
  GestureResponderEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useVideoPlayer, VideoView } from 'expo-video';
import Svg, { Path } from 'react-native-svg';
import { triggerLightHaptic } from '../../utils/haptics';

const DEFAULT_VIDEO_ASPECT = 288 / 580;

const FONT_MEDIUM = Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium';
const FONT_REGULAR = Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular';
const FONT_BUTTON = Platform.OS === 'ios' ? 'Inter' : 'Inter_500Medium';

function WhiteBackArrow({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9.57 5.93L3.5 12L9.57 18.07"
        stroke="#FFFFFF"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M20.5 12H3.67"
        stroke="#FFFFFF"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ArrowRightIcon({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14.43 5.93L20.5 12L14.43 18.07"
        stroke="#141B34"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M3.5 12H20.33"
        stroke="#141B34"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function PauseSymbol({ small = false }: { small?: boolean }) {
  return (
    <View style={styles.pauseSymbolContainer}>
      <View style={[styles.pauseBar, small && styles.pauseBarSmall]} />
      <View style={[styles.pauseBar, small && styles.pauseBarSmall]} />
    </View>
  );
}

function PlaySymbol({ small = false }: { small?: boolean }) {
  const w = small ? 14 : 20;
  const h = small ? 16 : 24;
  return (
    <Svg width={w} height={h} viewBox="0 0 20 24" fill="none">
      <Path d="M3 3L18 12L3 21V3Z" fill="#FFFFFF" />
    </Svg>
  );
}

function formatTime(totalSeconds: number): string {
  if (isNaN(totalSeconds) || totalSeconds < 0) return '00:00';
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  const mm = mins < 10 ? `0${mins}` : `${mins}`;
  const ss = secs < 10 ? `0${secs}` : `${secs}`;
  return `${mm}:${ss}`;
}

export interface TutorialStepLike {
  stepNumber: number;
  title: string;
  body: string;
  targetId?: string;
}

export interface TutorialVideoModalProps {
  visible: boolean;
  step: TutorialStepLike | null;
  onBack: () => void;
  onNext?: () => void;
  totalSteps?: number;
  isTour?: boolean;
  customTitle?: string;
  videoSources?: Record<number, any>;
  defaultVideoSource?: any;
}

export const TutorialVideoModal: React.FC<TutorialVideoModalProps> = ({
  visible,
  step,
  onBack,
  onNext,
  totalSteps = 11,
  isTour = true,
  customTitle,
  videoSources,
  defaultVideoSource,
}) => {
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const [progressBarWidth, setProgressBarWidth] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const stepNumber = step?.stepNumber ?? 1;
  const isFinalStep = stepNumber >= totalSteps;

  // Video source from videoSources map or defaultVideoSource
  const rawVideoSource = useMemo(() => {
    if (videoSources && videoSources[stepNumber] !== undefined) {
      return videoSources[stepNumber];
    }
    return defaultVideoSource ?? null;
  }, [videoSources, stepNumber, defaultVideoSource]);

  const videoSource = useMemo(() => {
    if (!rawVideoSource) return null;
    if (Platform.OS === 'web') return rawVideoSource;
    try {
      if (typeof rawVideoSource === 'number') {
        const resolved = Image.resolveAssetSource(rawVideoSource);
        if (resolved && resolved.uri) {
          return { uri: resolved.uri };
        }
      }
      return rawVideoSource;
    } catch {
      return rawVideoSource;
    }
  }, [rawVideoSource]);

  // Player initialization via expo-video
  const player = useVideoPlayer(videoSource, (p) => {
    if (videoSource) {
      try {
        p.loop = true;
        p.play();
        setIsPlaying(true);
      } catch (e) {
        console.warn('Failed to auto-play tutorial video:', e);
        setIsPlaying(false);
      }
    }
  });

  // Track playback time
  useEffect(() => {
    if (!player || !videoSource) {
      setCurrentTime(0);
      setDuration(0);
      setIsPlaying(false);
      return;
    }

    const interval = setInterval(() => {
      try {
        if (player.currentTime !== undefined) {
          setCurrentTime(player.currentTime);
        }
        if (player.duration !== undefined && player.duration > 0) {
          setDuration(player.duration);
        }
        if (player.playing !== undefined && player.playing !== isPlaying) {
          setIsPlaying(player.playing);
        }
      } catch {}
    }, 250);

    return () => clearInterval(interval);
  }, [player, videoSource, isPlaying]);

  // Handle app background/foreground
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState.match(/inactive|background/) && player) {
        try {
          player.pause();
          setIsPlaying(false);
        } catch {}
      }
    });
    return () => subscription.remove();
  }, [player]);

  // Pause on unmount or visibility change
  useEffect(() => {
    if (!visible && player) {
      try {
        player.pause();
        setIsPlaying(false);
      } catch {}
    }
  }, [visible, player]);

  const handleStageLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setStageSize((prev) =>
        Math.abs(prev.width - width) < 1 && Math.abs(prev.height - height) < 1
          ? prev
          : { width, height }
      );
    }
  }, []);

  const handleSeekPress = useCallback(
    (e: GestureResponderEvent) => {
      if (!player || !videoSource || duration <= 0 || progressBarWidth <= 0) return;
      const x = e.nativeEvent.locationX;
      const ratio = Math.min(1, Math.max(0, x / progressBarWidth));
      const targetTime = ratio * duration;
      try {
        player.currentTime = targetTime;
        setCurrentTime(targetTime);
      } catch {}
    },
    [player, videoSource, duration, progressBarWidth]
  );

  // Compute largest centered portrait phone frame that preserves natural aspect ratio (zero stretch)
  const fittedFrameStyle = useMemo(() => {
    if (stageSize.width <= 0 || stageSize.height <= 0) {
      return { width: '100%' as const, height: '100%' as const, maxWidth: 340 };
    }
    const availW = Math.max(0, stageSize.width - 28);
    const availH = Math.max(0, stageSize.height - 12);
    let w = availW;
    let h = w / DEFAULT_VIDEO_ASPECT;
    if (h > availH) {
      h = availH;
      w = h * DEFAULT_VIDEO_ASPECT;
    }
    return {
      width: Math.floor(w),
      height: Math.floor(h),
    };
  }, [stageSize]);

  if (!visible || !step) return null;

  const togglePlayPause = () => {
    triggerLightHaptic();
    if (!player || !videoSource) return;

    try {
      if (isPlaying) {
        player.pause();
        setIsPlaying(false);
      } else {
        player.play();
        setIsPlaying(true);
      }
    } catch (e) {
      console.warn('Failed to toggle play/pause:', e);
    }
  };

  const handleBackPress = () => {
    triggerLightHaptic();
    if (player) {
      try {
        player.pause();
      } catch {}
    }
    onBack();
  };

  const handleNextPress = () => {
    triggerLightHaptic();
    if (player) {
      try {
        player.pause();
      } catch {}
    }
    onNext?.();
  };

  const progressRatio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  return (
    <View style={styles.fullscreenModal} pointerEvents="box-none">
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <StatusBar barStyle="light-content" backgroundColor="#000814" />

        {/* ── Page Header (Back button + Centered title + Step counter pill) ── */}
        <View style={styles.header}>
          <View style={styles.headerLeftSlot}>
            <TouchableOpacity
              activeOpacity={0.7}
              style={styles.backButton}
              onPress={handleBackPress}
              accessibilityLabel="Back"
            >
              <WhiteBackArrow size={24} />
            </TouchableOpacity>
          </View>

          <Text style={styles.headerTitle} numberOfLines={1}>
            {customTitle || step.title}
          </Text>

          <View style={styles.headerRightSlot}>
            {isTour && (
              <View style={styles.counterPill} pointerEvents="none">
                <Text style={styles.counterText}>
                  {stepNumber} / {totalSteps}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* ── Centered Unstretched Phone Frame Stage ── */}
        <View style={styles.videoArea} onLayout={handleStageLayout}>
          <View style={[styles.videoFrame, fittedFrameStyle]}>
            {videoSource ? (
              <VideoView
                style={styles.videoPlayer}
                player={player}
                contentFit="contain"
                playsInline={true}
                nativeControls={false}
              />
            ) : (
              <View style={styles.videoPlaceholder} />
            )}

            {/* Tap anywhere on video to pause/play */}
            <TouchableOpacity
              activeOpacity={1}
              style={StyleSheet.absoluteFill}
              onPress={togglePlayPause}
            />

            {/* Center Play overlay only shown while paused so nothing blocks the video during playback */}
            {!isPlaying && (
              <TouchableOpacity
                activeOpacity={videoSource ? 0.85 : 1}
                style={[
                  styles.centerPlayButton,
                  !videoSource && styles.centerPlayButtonInert,
                ]}
                onPress={togglePlayPause}
                accessibilityLabel="Play tutorial video"
              >
                <PlaySymbol />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* ── Bottom Bar: Scrubbable Progress + Playback & Next Controls ── */}
        <View style={styles.progressContainer}>
          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{formatTime(currentTime)}</Text>
            <Text style={styles.timeText}>{formatTime(duration)}</Text>
          </View>

          <TouchableOpacity
            activeOpacity={1}
            style={styles.progressTouchArea}
            onPress={handleSeekPress}
            onLayout={(e) => setProgressBarWidth(e.nativeEvent.layout.width)}
            accessibilityLabel="Seek video timeline"
          >
            <View style={styles.progressBarBackground}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${progressRatio * 100}%` },
                ]}
              />
            </View>
          </TouchableOpacity>

          <View style={styles.controlsRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.miniPlayButton}
              onPress={togglePlayPause}
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <PauseSymbol small /> : <PlaySymbol small />}
            </TouchableOpacity>

            {isTour && onNext ? (
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.nextTutorialButton}
                onPress={handleNextPress}
              >
                <Text style={styles.nextTutorialText}>
                  {isFinalStep ? 'Get started' : 'Next tutorial'}
                </Text>
                {!isFinalStep && <ArrowRightIcon size={20} />}
              </TouchableOpacity>
            ) : (
              <View />
            )}
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  fullscreenModal: {
    ...StyleSheet.absoluteFill,
    zIndex: 99999,
    backgroundColor: '#000814',
  },
  container: {
    flex: 1,
    backgroundColor: '#000814',
    justifyContent: 'space-between',
  },
  // ── Header ────────────────────────────────────────────────────────────────
  header: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    backgroundColor: '#000814',
  },
  headerLeftSlot: {
    minWidth: 64,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerRightSlot: {
    minWidth: 64,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontFamily: FONT_MEDIUM,
    fontWeight: '500',
    fontSize: 17,
    lineHeight: 24,
    letterSpacing: 0.2,
    color: '#FFFFFF',
    paddingHorizontal: 6,
  },
  counterPill: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterText: {
    fontFamily: FONT_MEDIUM,
    fontWeight: '500',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    color: '#FFFFFF',
  },
  // ── Video Stage (Centered, aspect-exact rounded phone frame) ─────────────
  videoArea: {
    flex: 1,
    width: '100%',
    backgroundColor: '#000814',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  videoFrame: {
    backgroundColor: '#0A1120',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 10,
  },
  videoPlayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  videoPlaceholder: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#0A1120',
  },
  centerPlayButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 8, 20, 0.58)',
    zIndex: 2,
  },
  centerPlayButtonInert: {
    opacity: 0.65,
  },
  pauseSymbolContainer: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pauseBar: {
    width: 4,
    height: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 2,
  },
  pauseBarSmall: {
    width: 3,
    height: 14,
    borderRadius: 1.5,
  },
  // ── Bottom Bar (Progress + Playback + Next Tutorial) ──────────────────────
  progressContainer: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  timeText: {
    fontFamily: FONT_REGULAR,
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: 'rgba(255, 255, 255, 0.78)',
  },
  progressTouchArea: {
    width: '100%',
    paddingVertical: 8,
  },
  progressBarBackground: {
    width: '100%',
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#1A82FF',
    borderRadius: 2,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  miniPlayButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextTutorialButton: {
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  nextTutorialText: {
    fontFamily: FONT_BUTTON,
    fontWeight: '500',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.15,
    color: '#141B34',
  },
});
