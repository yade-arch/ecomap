// Menü › Yenilikler: every release's improvements, newest first.
import { Text, View, StyleSheet } from 'react-native';

import { ds, SoftCard } from '@/earthcare/components/design';
import { EcHeader, EcScroll } from '@/earthcare/components/ui';
import { RELEASE } from '@/earthcare/release';
import { NewsList, RELEASE_NOTES } from '@/earthcare/whats-new';
import { useI18n } from '@/i18n';
import { themed } from '@/ui/mode';

export default function WhatsNewScreen() {
  const { t } = useI18n();
  return (
    <View style={styles.flex}>
      <EcHeader variant="sub" title={t('menu.news')} titleIcon="sparkles-outline" showBell={false} />
      <EcScroll>
        {RELEASE_NOTES.map((notes) => (
          <SoftCard key={notes.release} style={styles.card}>
            <Text style={styles.release}>{notes.release === RELEASE ? `${notes.title} · şu anki sürüm` : notes.title}</Text>
            <NewsList items={notes.items} />
          </SoftCard>
        ))}
      </EcScroll>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 14 },
  release: { fontSize: 17, fontWeight: '900', color: ds.ink },
}));
