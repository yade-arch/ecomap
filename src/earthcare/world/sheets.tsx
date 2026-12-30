// Panels that open over the island: the level journey, World Coins and the level-up celebration.
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ART } from './art';
import { Coin } from './Coin';
import { ISLAND_SIZE } from './garden';
import { Bar, num } from './hud';
import { CATALOG_BY_ID } from './items';
import { type PlayerLevel, stageIndex, STAGES } from './model';
import { itemKey, useWorldText, type WorldKey } from './strings';
import { cardShadow, world } from './theme';
import type { CoinTx } from './use-world-shop';
import { themed } from '@/ui/mode';

export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const w = useWorldText();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <Pressable style={styles.flex} accessibilityLabel={w('close')} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          <View style={styles.head}>
            <Text style={styles.title}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={w('close')} hitSlop={10} onPress={onClose} style={styles.close}>
              <Ionicons name="close" size={20} color={world.ink} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.body}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function Journey({ rank, reward }: { rank: PlayerLevel; reward: number }) {
  const current = stageIndex(rank.level);
  const w = useWorldText();
  return (
    <>
      <View style={styles.box}>
        <Text style={styles.strong}>
          {w('level', { n: rank.level })} · {w(STAGES[current].key as WorldKey)}
        </Text>
        <Bar value={rank.progress} />
        <Text style={styles.muted}>
          {w('xpLine', { xp: num(rank.toNext), next: rank.level + 1 })}
        </Text>
        <Text style={styles.muted}>{reward ? w('rewardText', { n: reward }) : w('growText')}</Text>
      </View>
      {STAGES.map((s, i) => {
        const open = i <= current;
        const width = 74 + i * 16;
        return (
          <View key={s.name} style={[styles.stage, i === current && styles.stageNow]}>
            <View style={styles.thumb}>
              <Image source={ART.island} style={{ width, height: (width * ISLAND_SIZE.height) / ISLAND_SIZE.width, opacity: open ? 1 : 0.5 }} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.strong}>
                {w('lv', { n: s.level })} · {w(s.key as WorldKey)}
              </Text>
              <Text style={styles.muted}>{w(`${s.key}t` as WorldKey)}</Text>
            </View>
            <Ionicons name={open ? 'checkmark-circle' : 'lock-closed'} size={20} color={open ? world.accent : world.muted} />
          </View>
        );
      })}
    </>
  );
}

const historyTitle = (t: CoinTx, w: ReturnType<typeof useWorldText>) => (t.item_id && Object.hasOwn(CATALOG_BY_ID, t.item_id) ? w(itemKey(t.item_id)) : (t.note ?? w('coins')));

export function Coins({ coins, earn, history }: { coins: number; earn: { report: number; cleanup: number }; history: CoinTx[] }) {
  const w = useWorldText();
  return (
    <>
      <View style={[styles.box, styles.balance]}>
        <Coin size={44} />
        <Text style={styles.big}>{num(coins)}</Text>
        <Text style={styles.muted}>
          {w('earnLine', { r: earn.report, c: earn.cleanup })}
        </Text>
      </View>
      {history.map((t, i) => (
        <View key={i} style={styles.tx}>
          <Text style={[styles.strong, styles.flex]} numberOfLines={1}>
            {historyTitle(t, w)}
          </Text>
          <Text style={[styles.strong, t.amount > 0 && { color: world.accent }]}>
            {t.amount > 0 ? '+' : ''}
            {t.amount}
          </Text>
          <Coin size={14} />
        </View>
      ))}
    </>
  );
}

export function LevelUpCard({ level, points, onClose }: { level: number; points: number; onClose: () => void }) {
  const w = useWorldText();
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.scrim, styles.centre]}>
        <View style={styles.card} accessibilityViewIsModal>
          <Ionicons name="star" size={46} color="#FFC53D" />
          <Text style={styles.big}>{w('levelUp', { n: level })}</Text>
          <Text style={styles.muted}>{w('grown')}</Text>
          {points ? (
            <View style={styles.reward}>
              <Ionicons name="gift" size={18} color={world.accent} />
              <Text style={styles.rewardText}>+{points} EcoPuan</Text>
            </View>
          ) : null}
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.button}>
            <Text style={styles.buttonText}>{w('seeWorld')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = themed(() => StyleSheet.create({
  flex: { flex: 1, gap: 3 },
  scrim: { flex: 1, backgroundColor: world.scrim, justifyContent: 'flex-end' },
  centre: { justifyContent: 'center', alignItems: 'center', padding: 24 },
  sheet: { alignSelf: 'center', width: '100%', maxWidth: 560, maxHeight: '82%', backgroundColor: world.sheet, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 16, paddingTop: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  title: { color: world.ink, fontSize: 17, fontWeight: '800' },
  close: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: world.tile },
  body: { gap: 10, paddingBottom: 8 },
  box: { gap: 7, padding: 13, borderRadius: 16, backgroundColor: world.tile },
  balance: { alignItems: 'center' },
  strong: { color: world.ink, fontSize: 13, fontWeight: '800' },
  muted: { color: world.muted, fontSize: 12, fontWeight: '600', lineHeight: 17 },
  big: { color: world.ink, fontSize: 26, fontWeight: '800' },
  stage: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16, backgroundColor: world.tile, borderWidth: 1.5, borderColor: 'transparent' },
  stageNow: { borderColor: world.accent },
  thumb: { width: 124, alignItems: 'center', justifyContent: 'center' },
  tx: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 6, paddingVertical: 6 },
  card: { width: '100%', maxWidth: 300, alignItems: 'center', gap: 8, padding: 22, borderRadius: 24, backgroundColor: world.sheet, ...cardShadow },
  reward: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 18, backgroundColor: world.accentSoft },
  rewardText: { color: world.accent, fontSize: 17, fontWeight: '800' },
  button: { marginTop: 6, alignSelf: 'stretch', alignItems: 'center', paddingVertical: 12, borderRadius: 20, backgroundColor: world.accent },
  buttonText: { color: world.onAccent, fontSize: 14, fontWeight: '800' },
}));
