// Slow, looping movement for clouds and floating rocks; still when the user asks for less motion.
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform } from 'react-native';

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      if (active) setReduced(v);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

/** a value that goes 0 -> 1 -> 0 over and over while `on` */
export function useSway(on: boolean, ms: number): Animated.Value {
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!on) return;
    const step = (toValue: number) => Animated.timing(value, { toValue, duration: ms / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' });
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    loop.start();
    return () => loop.stop();
  }, [on, ms, value]);
  return value;
}
