import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Defs, ClipPath, Path, G, Rect } from 'react-native-svg';
import { ExtractionStatus } from '@/types';
import { useTheme } from '@/theme/ThemeContext';

export interface TouchPoint {
  x: number;
  y: number;
  ts: number;
}

export interface OxiProps {
  status?: ExtractionStatus;
  size?: number;
  isFocused?: boolean;
  interactive?: boolean;
  /** Screen-relative touch coordinates so Oxi looks toward where you tap/drag */
  touchPoint?: TouchPoint | null;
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
export const OxiLogoMark = React.memo(function OxiLogoMark({ size = 28 }: { size?: number }) {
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
});

/**
 * Oxi — Living geometric mascot matching oxivdl.vercel.app:
 * - Touch-reactive gaze & roof tilting (looks straight at where you tap/drag)
 * - Smooth left-right eye scanning during loading/extracting
 * - Lightweight 24fps scan tick (zero JS-thread scroll lag)
 * - Biological blinking & tap wake-up shake
 */
export const Oxi = React.memo(function Oxi({
  status = 'idle',
  size = 118,
  isFocused = false,
  interactive = true,
  touchPoint = null,
  onPress,
}: OxiProps) {
  const { colors } = useTheme();
  const containerRef = useRef<React.ComponentRef<typeof View>>(null);
  const centerRef = useRef<{ x: number; y: number } | null>(null);

  const [moodIndex, setMoodIndex] = useState(0);
  const [isBlinking, setIsBlinking] = useState(false);
  const [scanOffset, setScanOffset] = useState(0);
  const [shakePhase, setShakePhase] = useState(-1);
  const [touchGaze, setTouchGaze] = useState<{
    x: number;
    y: number;
    nx: number;
    ny: number;
  } | null>(null);

  const shakeTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const touchResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const measureCenter = useCallback(() => {
    containerRef.current?.measureInWindow((x, y, w, h) => {
      if (w > 0 && h > 0) {
        centerRef.current = { x: x + w / 2, y: y + h / 2 };
      }
    });
  }, []);

  // React immediately when the user touches anywhere on the screen
  useEffect(() => {
    if (!interactive || !touchPoint || status !== 'idle') return;

    const applyPoint = (cx: number, cy: number) => {
      const dx = touchPoint.x - cx;
      const dy = touchPoint.y - cy;
      const nx = Math.max(-1, Math.min(1, dx / 180));
      const ny = Math.max(-1, Math.min(1, dy / 260));
      setTouchGaze({
        x: nx * 12.5,
        y: ny > 0 ? ny * 22 : ny * 12,
        nx,
        ny,
      });

      if (touchResetTimer.current) clearTimeout(touchResetTimer.current);
      touchResetTimer.current = setTimeout(() => {
        setTouchGaze(null);
      }, 2800);
    };

    if (centerRef.current) {
      applyPoint(centerRef.current.x, centerRef.current.y);
    } else {
      containerRef.current?.measureInWindow((x, y, w, h) => {
        if (w > 0 && h > 0) {
          centerRef.current = { x: x + w / 2, y: y + h / 2 };
          applyPoint(centerRef.current.x, centerRef.current.y);
        }
      });
    }
  }, [interactive, touchPoint, status]);

  useEffect(() => {
    return () => {
      if (touchResetTimer.current) clearTimeout(touchResetTimer.current);
    };
  }, []);

  // Autonomous exploratory mood cycle when idle and not tracking touch
  useEffect(() => {
    if (status !== 'idle' || isFocused || shakePhase >= 0 || touchGaze) return;
    const current = AUTO_MOODS[moodIndex];
    const timer = setTimeout(() => {
      setMoodIndex((prev) => (prev + 1) % AUTO_MOODS.length);
    }, current.duration);
    return () => clearTimeout(timer);
  }, [moodIndex, status, isFocused, shakePhase, touchGaze]);

  // Biological blinking
  useEffect(() => {
    let blinkTimer: ReturnType<typeof setTimeout>;
    let endTimer: ReturnType<typeof setTimeout>;

    const scheduleBlink = () => {
      const delay = 2400 + Math.random() * 2800;
      blinkTimer = setTimeout(() => {
        setIsBlinking(true);
        endTimer = setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 110);
      }, delay);
    };

    scheduleBlink();
    return () => {
      clearTimeout(blinkTimer);
      clearTimeout(endTimer);
    };
  }, []);

  // Lightweight 24fps smooth horizontal eye scan while extracting / loading (matches web OxiHeroLoader!)
  useEffect(() => {
    if (status !== 'extracting') {
      setScanOffset(0);
      return;
    }
    const start = Date.now();
    const interval = setInterval(() => {
      const elapsed = (Date.now() - start) / 1000;
      setScanOffset(Math.sin(elapsed * Math.PI * 2.4) * 8.5);
    }, 42);
    return () => clearInterval(interval);
  }, [status]);

  // Tap wake-up head shake Easter egg
  const handlePress = useCallback(() => {
    onPress?.();
    if (!interactive || shakePhase >= 0) return;
    shakeTimers.current.forEach(clearTimeout);
    shakeTimers.current = [];
    setTouchGaze(null);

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
  }, [interactive, onPress, shakePhase]);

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
    if (status === 'extracting') return { left: 22, right: 36 };
    if (status !== 'idle') return { left: 24, right: 34 };

    // Follow active touch direction with brow dip!
    if (touchGaze) {
      const dip = Math.max(0, touchGaze.ny) * 14;
      if (touchGaze.nx < -0.22) return { left: 36 + dip * 0.9, right: 22 + dip * 0.6 };
      if (touchGaze.nx > 0.22) return { left: 22 + dip * 0.6, right: 36 + dip * 0.9 };
      return { left: 26 + dip, right: 26 + dip };
    }

    if (isFocused) return { left: 28, right: 28 };

    const dip = Math.max(0, currentMood.ny) * 10;
    if (currentMood.tilt === 'left') return { left: 36 + dip * 0.9, right: 22 + dip * 0.6 };
    if (currentMood.tilt === 'right') return { left: 22 + dip * 0.6, right: 36 + dip * 0.9 };
    return { left: 26 + dip, right: 26 + dip };
  }, [shakePhase, status, touchGaze, isFocused, currentMood]);

  const framePath = `M 12 92 L 12 10 L 88 10 L 88 92 L 74 92 L 74 ${ceilingY.right} L 26 ${ceilingY.left} L 26 92 Z`;
  const openingClipPath = `M 26 94 L 26 ${ceilingY.left} L 74 ${ceilingY.right} L 74 94 Z`;

  const gaze = useMemo(() => {
    if (shakePhase === 0) return { x: -11, y: -1 };
    if (shakePhase === 1) return { x: 11, y: -1 };
    if (shakePhase === 2) return { x: -8, y: 0 };
    if (shakePhase === 3) return { x: 8, y: 0 };
    if (shakePhase >= 4) return { x: 0, y: 0 };
    if (status !== 'idle') return { x: 0, y: 0 };
    if (touchGaze) return { x: touchGaze.x, y: touchGaze.y };
    if (isFocused) return { x: 0, y: 14 };
    return currentMood.gaze;
  }, [shakePhase, status, touchGaze, isFocused, currentMood]);

  const eyeConfig = useMemo(() => {
    const baseX = 50;
    const baseY = 46;

    if (shakePhase >= 0 && shakePhase < 4) {
      const h = isBlinking ? 1 : 7.2;
      return { width: 8.5, leftH: h, rightH: h, gap: 4, baseX: baseX + 1, baseY, radius: 1.0 };
    }
    if (status === 'extracting') {
      const h = isBlinking ? 1 : 4.2;
      return {
        width: 9.2,
        leftH: h,
        rightH: h,
        gap: 4,
        baseX: baseX + scanOffset,
        baseY: baseY + 4,
        radius: 0.6,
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
    if (touchGaze) {
      let w = 8.2;
      let lh = 5.5;
      let rh = 5.5;
      if (touchGaze.y > 8) {
        w = 9.0;
        lh = 4.4;
        rh = 4.4;
      } else if (touchGaze.y < -3) {
        w = 8.6;
        lh = 7.4;
        rh = 7.4;
      }
      if (touchGaze.x > 4) rh += 1.2;
      else if (touchGaze.x < -4) lh += 1.2;
      return {
        width: w,
        leftH: isBlinking ? 1 : lh,
        rightH: isBlinking ? 1 : rh,
        gap: 4,
        baseX: baseX + 1,
        baseY,
        radius: 0.8,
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
  }, [shakePhase, status, isBlinking, scanOffset, touchGaze, isFocused, currentMood]);

  const leftEyeX = eyeConfig.baseX + gaze.x - eyeConfig.gap / 2 - eyeConfig.width;
  const leftEyeY = eyeConfig.baseY + gaze.y - eyeConfig.leftH / 2;

  const rightEyeX = eyeConfig.baseX + gaze.x + eyeConfig.gap / 2;
  const rightEyeBaseY = status === 'error' ? eyeConfig.baseY - 2 : eyeConfig.baseY;
  const rightEyeY = rightEyeBaseY + gaze.y - eyeConfig.rightH / 2;

  return (
    <View ref={containerRef} onLayout={measureCenter} collapsable={false}>
      <Pressable
        onPress={handlePress}
        disabled={!interactive}
        accessibilityRole="imagebutton"
        accessibilityLabel="Oxi mascot"
        style={({ pressed }) => ({
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale: interactive && pressed ? 0.94 : 1 }],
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
    </View>
  );
});
