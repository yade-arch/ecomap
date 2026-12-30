// The extra photos of a report, side by side. Shows nothing when there are none.
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { fetchExtraPhotos } from '@/lib/api';
import { publicPhotoUrl } from '@/lib/supabase';
import { spacing } from '@/ui/theme';
import { themed } from '@/ui/mode';

export function ExtraPhotos({ reportId }: { reportId: string }) {
  const [paths, setPaths] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    void fetchExtraPhotos(reportId)
      .then((found) => {
        if (active) setPaths(found);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [reportId]);

  if (paths.length === 0) return null;
  return (
    <View style={styles.row}>
      {paths.map((path) => (
        <Image key={path} source={{ uri: publicPhotoUrl('report-photos', path) }} style={styles.photo} contentFit="cover" transition={150} />
      ))}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  photo: { flex: 1, maxWidth: '50%', aspectRatio: 4 / 3, borderRadius: 12 },
}));
