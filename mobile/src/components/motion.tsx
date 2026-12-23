import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

const ENTER = { duration: 280, easing: Easing.out(Easing.cubic) };
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function setShared(shared: SharedValue<number>, next: number) {
  shared.value = next;
}

function springScale(shared: SharedValue<number>, to: number) {
  shared.value = withSpring(to, { damping: 16, stiffness: 320 });
}

export function FadeInView({
  children,
  delay = 0,
  replayOnFocus = false,
  style,
}: {
  children: ReactNode;
  delay?: number;
  replayOnFocus?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(14);
  const seenFocus = useRef(false);

  const play = () => {
    setShared(opacity, 0);
    setShared(translateY, 14);
    const timeout = setTimeout(() => {
      opacity.value = withTiming(1, ENTER);
      translateY.value = withTiming(0, ENTER);
    }, delay);
    return () => clearTimeout(timeout);
  };

  useEffect(() => {
    const timeout = setTimeout(() => {
      opacity.value = withTiming(1, ENTER);
      translateY.value = withTiming(0, ENTER);
    }, delay);
    return () => clearTimeout(timeout);
  }, [delay, opacity, translateY]);

  useFocusEffect(
    useCallback(() => {
      if (!replayOnFocus) {
        return;
      }
      if (!seenFocus.current) {
        seenFocus.current = true;
        return;
      }
      return play();
      // Shared values are stable Reanimated refs; replaying only depends on focus.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [delay, replayOnFocus]),
  );

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return <Animated.View style={[{ flex: 1 }, style, animatedStyle]}>{children}</Animated.View>;
}

export function ScalePress({
  children,
  style,
  scaleTo = 0.96,
  ...props
}: PressableProps & { scaleTo?: number; style?: StyleProp<ViewStyle> }) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      {...props}
      onPressIn={(event) => {
        springScale(scale, scaleTo);
        props.onPressIn?.(event);
      }}
      onPressOut={(event) => {
        springScale(scale, 1);
        props.onPressOut?.(event);
      }}
      style={[style, animatedStyle]}>
      {children}
    </AnimatedPressable>
  );
}

export function PulseOnChange({
  value,
  children,
  style,
}: {
  value: string | number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const scale = useSharedValue(1);

  useEffect(() => {
    scale.value = 0.94;
    scale.value = withSpring(1, { damping: 12, stiffness: 260 });
  }, [scale, value]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}

export function GrowBar({
  height,
  color,
  delay = 0,
}: {
  height: number;
  color: string;
  delay?: number;
}) {
  const barHeight = useSharedValue(0);

  useEffect(() => {
    barHeight.value = 0;
    const timeout = setTimeout(() => {
      barHeight.value = withTiming(height, { duration: 560, easing: Easing.out(Easing.cubic) });
    }, delay);
    return () => clearTimeout(timeout);
  }, [barHeight, delay, height]);

  const animatedStyle = useAnimatedStyle(() => ({
    height: barHeight.value,
  }));

  return (
    <Animated.View
      style={[{ width: '100%', borderRadius: 10, backgroundColor: color }, animatedStyle]}
    />
  );
}
