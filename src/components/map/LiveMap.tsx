import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import type { LiveMapHandle, LiveMapProps } from './LiveMap.types';

export type { LiveMapHandle, LiveMapPin, LiveMapProps, LiveMapRouteInfo } from './LiveMap.types';

/**
 * Native implementation (temporary): the live Leaflet map needs the react-native-webview
 * native module, which can only ship with a full native build (not an OTA `eas update`).
 * Until then native builds show the static map image with working zoom buttons, so OTA
 * updates can never crash older installed apps. The web/PWA build uses LiveMap.web.tsx.
 */
export const LiveMap = forwardRef<LiveMapHandle, LiveMapProps>(function LiveMap(
  { fallbackImage, style },
  ref
) {
  const scale = useRef(new Animated.Value(1)).current;
  const current = useRef(1);

  const animateTo = (next: number) => {
    current.current = next;
    Animated.spring(scale, { toValue: next, useNativeDriver: true, friction: 7 }).start();
  };

  useImperativeHandle(ref, () => ({
    zoomIn: () => animateTo(Math.min(current.current + 0.5, 3)),
    zoomOut: () => animateTo(Math.max(current.current - 0.5, 1)),
    recenter: () => animateTo(1),
  }));

  return (
    <View style={[StyleSheet.absoluteFill, styles.clip, style]}>
      <Animated.View style={[styles.fill, { transform: [{ scale }] }]}>
        <Image source={fallbackImage} style={styles.fill} resizeMode="cover" />
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
});

export default LiveMap;
