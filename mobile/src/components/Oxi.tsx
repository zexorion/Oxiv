import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Pressable } from 'react-native';
import Svg, { Defs, ClipPath, Path, G, Rect } from 'react-native-svg';
import { ExtractionStatus } from '@/types';
import { useTheme } from '@/theme/ThemeContext';

export interface OxiProps {
  status?: ExtractionStatus;
  size?: number;
  isFocused?: boolean;
  onPress?: () => void;
}

type RoofTiltDirection = 'left' | 'right' | 'flat';

interface AutoMoodConfig {
  duration: number;
  tilt: RoofTiltDirection;
  gaze: { x: number; y: number };
  ny: number;
  eyeScale?: { leftH?: number; rightH?: number; w?: number; radius?: number };
}

/**
 * Starts with Oxi's signature slanted-right gateway look from oxivdl.vercel.app
 * and cycles naturally through exploratory moods.
 */
const AUTO_MOODS: AutoMoodConfig[] = [
  {
    duration: 3600,
    tilt: 'right',
    gaze: { x: 6.0, y: 12.0 },
    ny: 0.4,
    eyeScale: { leftH: 5.5, rightH: 6.2, w: 8.2, radius: 0.7 },
  },
  {
    duration: 3000,
    tilt: 'flat',
    gaze: { x: 0, y: 2.0 },
    ny: 0,
    eyeScale: { leftH: 5.5, rightH: 5.5, w: 8.0, radius: 0.7 },
  },
  {
    duration: 3400,
    tilt: 'left',
    gaze: { x: -10.5, y: 14.0 },
    ny: 0.5,
    eyeScale: { leftH: 6.8, rightH: 5.2, w: 8.4, radius: 0.8 },
  },
  {
    duration: 2800,
    tilt: 'flat',
    gaze: { x: 0, y: 19.0 },
    ny: 0.85,
    eyeScale: { leftH: 4.4, rightH: 4.4, w: 9.0, radius: 0.5 },
  },
  {
    duration: 3200,
    tilt: 'right',
    gaze: { x: 10.5, y: 15.0 },
    ny: 0.5,
    eyeScale: { leftH: 5.2, rightH: 6.8, w: 8.4, radius: 0.8 },
  },
  {
    duration: 2400,
    tilt: 'flat',
    gaze: { x: 0, y: -2.0 },
    ny: -0.1,
    eyeScale: { leftH: 7.8, rightH: 7.8, w: 8.6, radius: 1.2 },
  },
];

/**
 * Static exact web logo mark (public/logos/oxi.svg) for the Navbar.
 */
export function OxiLogoMark({ size = 28 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
      <Defs>
        <ClipPath id="oxi-nav-clip">
          <Path d="M 26 94 L 26 22 L 74 36 L 74 94 Z" />
        </ClipPath>
      </Defs>
      <Path
        d="M 12 92 L 12 10 L 88 10 L 88 92 L 74 92 L 74 36 L 26 22 L 26 92 Z"
        fill={colors.ink}
      />
      <G clipPath="url(#oxi-nav-clip)">
        <Rect x={47} y={50} width={7.5} height={5} rx={0.5} fill={colors.ink} />
        <Rect x={58.5} y={50} width={7.5} height={5} rx={0.5} fill={colors.ink} />
      </G>
    </Svg>
  );
}

/**
 * Oxi — Living geometric mascot faithfully matching oxivdl.vercel.app.
 */
export function Oxi({ status = 'idle', size = 116, isFocused = false, onPress }: OxiProps) {
  const { colors } = useTheme();
  const [moodIndex, setMoodIndex] = useState(0);
  const [isBlinking, setIsBlinking] = useState(false);
  const [scanOffset, setScanOffset] = useState(0);
  const [shakePhase, setShakePhase] = useState(-1);
  const shakeTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    if (status !== 'idle' || isFocused || shakePhase >= 0) return;
    const current = AUTO_MOODS[moodIndex];
    const timer = setTimeout(() => {
      setMoodIndex((prev) => (prev + 1) % AUTO_MOODS.length);
    }, current.duration);
    return () => clearTimeout(timer);
  }, [moodIndex, status, isFocused, shakePhase]);

  useEffect(() => {
    let blinkTimer: ReturnType<typeof setTimeout>;
    let endTimer: ReturnType<typeof setTimeout>;

    const scheduleBlink = () => {
      const delay = 2300 + Math.random() * 2900;
      blinkTimer = setTimeout(() => {
        setIsBlinking(true);
        endTimer = setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 115);
      }, delay);
    };

    scheduleBlink();
    return () => {
      clearTimeout(blinkTimer);
      clearTimeout(endTimer);
    };
  }, []);

  useEffect(() => {
    if (status !== 'extracting') {
      setScanOffset(0);
      return;
    }
    let frameId: number;
    const start = Date.now();
    const tick = () => {
      const elapsed = (Date.now() - start) / 1000;
      setScanOffset(Math.sin(elapsed * Math.PI * 2.8) * 4.2);
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [status]);

  const handlePress = useCallback(() => {
    onPress?.();
    if (shakePhase >= 0) return;
    shakeTimers.current.forEach(clearTimeout);
    shakeTimers.current = [];

    setShakePhase(0);
    shakeTimers.current.push(setTimeout(() => setShakePhase(1), 130));
    shakeTimers.current.push(setTimeout(() => setShakePhase(2), 260));
    shakeTimers.current.push(setTimeout(() => setShakePhase(3), 390));
    shakeTimers.current.push(
      setTimeout(() => {
        setShakePhase(4);
        setIsBlinking(true);
        shakeTimers.current.push(setTimeout(() => setIsBlinking(false), 80));
      }, 520)
    );
    shakeTimers.current.push(setTimeout(() => setShakePhase(-1), 680));
  }, [onPress, shakePhase]);

  useEffect(() => {
    return () => {
      shakeTimers.current.forEach(clearTimeout);
    };
  }, []);

  const currentMood = AUTO_MOODS[moodIndex];

  const ceilingY = useMemo(() => {
    if (shakePhase === 0 || shakePhase === 2) return { left: 38, right: 20 };
    if (shakePhase === 1 || shakePhase === 3) return { left: 20, right: 38 };
    if (shakePhase >= 4) return { left: 26, right: 26 };
    if (status !== 'idle') return { left: 24, right: 34 };
    if (isFocused) return { left: 28, right: 28 };

    const dip = Math.max(0, currentMood.ny) * 10;
    if (currentMood.tilt === 'left') return { left: 36 + dip * 0.9, right: 22 + dip * 0.6 };
    if (currentMood.tilt === 'right') return { left: 22 + dip * 0.6, right: 36 + dip * 0.9 };
    return { left: 26 + dip, right: 26 + dip };
  }, [shakePhase, status, isFocused, currentMood]);

  const framePath = `M 12 92 L 12 10 L 88 10 L 88 92 L 74 92 L 74 ${ceilingY.right} L 26 ${ceilingY.left} L 26 92 Z`;
  const openingClipPath = `M 26 94 L 26 ${ceilingY.left} L 74 ${ceilingY.right} L 74 94 Z`;

  const gaze = useMemo(() => {
    if (shakePhase === 0) return { x: -11, y: -1 };
    if (shakePhase === 1) return { x: 11, y: -1 };
    if (shakePhase === 2) return { x: -8, y: 0 };
    if (shakePhase === 3) return { x: 8, y: 0 };
    if (shakePhase >= 4) return { x: 0, y: 0 };
    if (status !== 'idle') return { x: 0, y: 0 };
    if (isFocused) return { x: 0, y: 14 };
    return currentMood.gaze;
  }, [shakePhase, status, isFocused, currentMood]);

  const eyeConfig = useMemo(() => {
    const baseX = 50;
    const baseY = 46;

    if (shakePhase >= 0 && shakePhase < 4) {
      const h = isBlinking ? 1 : 7.2;
      return { width: 8.5, leftH: h, rightH: h, gap: 4, baseX: baseX + 1, baseY, radius: 1.0 };
    }
    if (status === 'extracting') {
      const h = isBlinking ? 1 : 3.8;
      return {
        width: 9.5,
        leftH: h,
        rightH: h,
        gap: 4,
        baseX: baseX + scanOffset,
        baseY: baseY + 4,
        radius: 0.5,
      };
    }
    if (status === 'success') {
      const h = isBlinking ? 1 : 14;
      return { width: 5.5, leftH: h, rightH: h, gap: 4.5, baseX, baseY: baseY + 3, radius: 0.8 };
    }
    if (status === 'error') {
      return {
        width: 7.5,
        leftH: isBlinking ? 1 : 6.5,
        rightH: isBlinking ? 1 : 3.2,
        gap: 4,
        baseX: baseX - 1.5,
        baseY: baseY + 4,
        radius: 0.5,
      };
    }
    if (isFocused) {
      const h = isBlinking ? 1 : 5.8;
      return { width: 8.4, leftH: h, rightH: h, gap: 4, baseX: baseX + 1, baseY, radius: 0.8 };
    }

    const scale = currentMood.eyeScale;
    return {
      width: scale?.w ?? 8.2,
      leftH: isBlinking ? 1 : (scale?.leftH ?? 5.5),
      rightH: isBlinking ? 1 : (scale?.rightH ?? 5.5),
      gap: 4,
      baseX: baseX + 1,
      baseY,
      radius: scale?.radius ?? 0.7,
    };
  }, [shakePhase, status, isBlinking, scanOffset, isFocused, currentMood]);

  const leftEyeX = eyeConfig.baseX + gaze.x - eyeConfig.gap / 2 - eyeConfig.width;
  const leftEyeY = eyeConfig.baseY + gaze.y - eyeConfig.leftH / 2;

  const rightEyeX = eyeConfig.baseX + gaze.x + eyeConfig.gap / 2;
  const rightEyeBaseY = status === 'error' ? eyeConfig.baseY - 2 : eyeConfig.baseY;
  const rightEyeY = rightEyeBaseY + gaze.y - eyeConfig.rightH / 2;

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="imagebutton"
      accessibilityLabel="Oxi mascot"
      style={({ pressed }) => ({
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ scale: pressed ? 0.94 : 1 }],
      })}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
        <Defs>
          <ClipPath id="oxi-opening-clip">
            <Path d={openingClipPath} />
          </ClipPath>
        </Defs>

        <Path d={framePath} fill={colors.ink} />

        <G clipPath="url(#oxi-opening-clip)">
          <Rect
            x={leftEyeX}
            y={leftEyeY}
            width={eyeConfig.width}
            height={eyeConfig.leftH}
            rx={eyeConfig.radius}
            fill={colors.ink}
          />
          <Rect
            x={rightEyeX}
            y={rightEyeY}
            width={eyeConfig.width}
            height={eyeConfig.rightH}
            rx={eyeConfig.radius}
            fill={colors.ink}
          />
        </G>
      </Svg>
    </Pressable>
  );
}
