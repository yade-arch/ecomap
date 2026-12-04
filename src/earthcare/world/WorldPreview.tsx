// Small live view of the user's floating island for the home screen: slowly turning, not
// interactive (tap opens "Dünyam"). Same scene, same real level and items as the Dünyam tab.
import { Canvas } from '@react-three/fiber';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { createRig, rigPosition } from './camera';
import type { OwnedItems, SkyTheme } from './items';
import type { Level } from './model';
import { type WorldApi, WorldScene } from './WorldScene';

export function WorldPreview({ level, items, theme, height = 240 }: { level: Level; items: OwnedItems; theme: SkyTheme; height?: number }) {
  // lastInput = 0 -> the camera drifts around the island right away
  const [rig] = useState(() => {
    const r = createRig();
    r.radius = r.goal.radius = 190;
    r.lastInput = 0;
    return r;
  });
  const [start] = useState(() => rigPosition(rig).toArray() as [number, number, number]);
  const apiRef = useRef<WorldApi | null>(null);
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  return (
    <View style={{ height }} pointerEvents="none">
      <Canvas
        style={styles.canvas}
        dpr={[1, 1.5]}
        flat
        frameloop={focused ? 'always' : 'never'}
        gl={{ antialias: true, alpha: true }}
        camera={{ fov: 46, near: 0.5, far: 2500, position: start }}>
        <WorldScene level={level} theme={theme} items={items} rig={rig} apiRef={apiRef} levelUpAt={0} />
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: { flex: 1, backgroundColor: 'transparent' },
});
