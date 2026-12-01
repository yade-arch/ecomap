// World Shop ("Dünyanı Geliştir"): spend World Coins on things that are really added to the 3D
// world. Each item has a live 3D preview (the same model the world uses), a price and a buy button.
// EcoPuan is never used, shown as a balance, or changed here.
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Canvas } from '@react-three/fiber';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ec } from '@/earthcare/theme';

import { ItemPreview } from './decor';
import { CATALOG_BY_ID, CATEGORY_LABELS, type ItemCategory, type ItemId, SKY_FOR_ITEM, type SkyTheme } from './items';
import { type CoinTx, type ShopItem, useWorldShop } from './use-world-shop';

type Tab = ItemCategory | 'history';
const TABS: { key: Tab; label: string }[] = [
  { key: 'sea', label: 'Deniz' },
  { key: 'coast', label: 'Kıyı' },
  { key: 'decor', label: 'Dekor' },
  { key: 'history', label: 'Geçmiş' },
];

export const COIN = '#f5b301';

/** Gold World Coins chip — deliberately unlike the green EcoPuan "EC" style. */
export function CoinBadge({ amount, size = 'md' }: { amount: number | string; size?: 'sm' | 'md' }) {
  const small = size === 'sm';
  return (
    <View style={[styles.coinChip, small && styles.coinChipSm]}>
      <View style={[styles.coinDot, small && styles.coinDotSm]}>
        <Text style={[styles.coinDotText, small && { fontSize: 8 }]}>WC</Text>
      </View>
      <Text style={[styles.coinText, small && { fontSize: 12.5 }]}>{amount}</Text>
    </View>
  );
}

export function WorldShop({
  visible,
  userId,
  onClose,
  onBought,
  onSkyChanged,
}: {
  visible: boolean;
  userId: string | null;
  onClose: () => void;
  /** after a purchase: show it in the world */
  onBought: (id: ItemId, quantity: number, view: boolean) => void;
  onSkyChanged: (theme: SkyTheme) => void;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { shop, loading, buy, setSky } = useWorldShop(visible, userId);
  const [tab, setTab] = useState<Tab>('sea');
  const [selectedId, setSelectedId] = useState<ItemId>('fish_school');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string; item?: ItemId } | null>(null);

  const items = shop.items.filter((i) => tab !== 'history' && i.category === tab);
  const selected = shop.items.find((i) => i.id === selectedId) ?? shop.items[0];
  const skyOf = SKY_FOR_ITEM[selected.id];
  const maxed = selected.owned >= selected.max;
  const affordable = shop.balance >= selected.price;

  const openTab = (next: Tab) => {
    setTab(next);
    const first = shop.items.find((i) => i.category === next);
    if (first) setSelectedId(first.id);
    setMessage(null);
  };

  const choose = (id: ItemId) => {
    setSelectedId(id);
    setMessage(null);
  };

  const onBuy = async () => {
    if (!shop.signedIn) {
      onClose();
      router.push('/auth/sign-in');
      return;
    }
    setBusy(true);
    setMessage(null);
    const err = await buy(selected.id);
    if (!err && skyOf) {
      // a new sky is applied right away
      await setSky(skyOf);
      onSkyChanged(skyOf);
    }
    setBusy(false);
    if (err) setMessage({ kind: 'error', text: err });
    else {
      setMessage({ kind: 'ok', text: `${selected.name} dünyana eklendi!`, item: selected.id });
      onBought(selected.id, selected.owned + 1, false);
    }
  };

  const onApplySky = async (theme: SkyTheme) => {
    setBusy(true);
    const err = await setSky(theme);
    setBusy(false);
    if (err) setMessage({ kind: 'error', text: err });
    else {
      onSkyChanged(theme);
      setMessage({ kind: 'ok', text: theme === 'day' ? 'Gündüz gökyüzüne dönüldü.' : 'Gökyüzün değişti.' });
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
          {/* header */}
          <View style={styles.header}>
            <View style={styles.flex}>
              <Text style={styles.title}>Dünyanı Geliştir</Text>
              <Text style={styles.subtitle}>World Shop · yalnızca World Coins ile</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={onClose} hitSlop={10} style={styles.close}>
              <Ionicons name="close" size={22} color={ec.ink} />
            </Pressable>
          </View>

          <View style={styles.balanceRow}>
            <CoinBadge amount={shop.signedIn ? shop.balance : '—'} />
            <Text style={styles.balanceNote}>
              Onaylanan bildirim +{shop.earn.report}, temizlik +{shop.earn.cleanup} World Coins. EcoPuan bakiyen burada kullanılmaz ve değişmez.
            </Text>
          </View>

          <View style={styles.tabs}>
            {TABS.map((t) => (
              <Pressable key={t.key} accessibilityRole="tab" accessibilityState={{ selected: tab === t.key }} onPress={() => openTab(t.key)} style={[styles.tab, tab === t.key && styles.tabOn]}>
                <Text style={[styles.tabText, tab === t.key && styles.tabTextOn]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>

          {tab === 'history' ? (
            <History history={shop.history} signedIn={shop.signedIn} />
          ) : (
            <ScrollView style={styles.flex} contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>
              {/* selected item: live 3D preview */}
              <View style={styles.preview}>
                <View style={styles.previewCanvas}>
                  {visible ? (
                    <Canvas dpr={[1, 2]} flat camera={{ fov: 40, near: 0.1, far: 300, position: [0, 4.2, 10] }} onCreated={({ camera }) => camera.lookAt(0, 1, 0)}>
                      <ItemPreview key={selected.id} id={selected.id} />
                    </Canvas>
                  ) : null}
                </View>
                <View style={styles.previewInfo}>
                  <Text style={styles.itemName}>{selected.name}</Text>
                  <Text style={styles.itemDesc}>{selected.description}</Text>
                  <View style={styles.previewRow}>
                    <CoinBadge amount={selected.price} size="sm" />
                    <Text style={styles.owned}>
                      {selected.owned}/{selected.max} sahipsin
                    </Text>
                  </View>
                  {skyOf && selected.owned > 0 ? (
                    shop.skyTheme === skyOf ? (
                      <Pressable accessibilityRole="button" onPress={() => onApplySky('day')} disabled={busy} style={[styles.buy, styles.buyGhost]}>
                        <Text style={[styles.buyText, { color: ec.green }]}>Kullanılıyor · gündüze dön</Text>
                      </Pressable>
                    ) : (
                      <Pressable accessibilityRole="button" onPress={() => onApplySky(skyOf)} disabled={busy} style={styles.buy}>
                        <Text style={styles.buyText}>Gökyüzünü uygula</Text>
                      </Pressable>
                    )
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      onPress={onBuy}
                      disabled={busy || maxed || (shop.signedIn && (!affordable || !shop.live))}
                      style={[styles.buy, (maxed || (shop.signedIn && (!affordable || !shop.live))) && styles.buyOff]}>
                      {busy ? (
                        <ActivityIndicator color={ec.white} />
                      ) : (
                        <Text style={styles.buyText}>
                          {!shop.signedIn
                            ? 'Satın almak için giriş yap'
                            : maxed
                              ? 'En fazla sayıya ulaştın'
                              : !shop.live
                                ? 'Mağaza şu an kapalı'
                                : affordable
                                  ? `Satın al · ${selected.price} WC`
                                  : `${selected.price - shop.balance} WC daha gerekiyor`}
                        </Text>
                      )}
                    </Pressable>
                  )}
                </View>
              </View>

              {message ? (
                <View style={[styles.message, message.kind === 'error' ? styles.messageError : styles.messageOk]}>
                  <Text style={[styles.messageText, message.kind === 'error' && { color: ec.danger }]}>{message.text}</Text>
                  {message.item ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => onBought(message.item as ItemId, (shop.items.find((i) => i.id === message.item)?.owned ?? 1), true)}
                      hitSlop={6}>
                      <Text style={styles.messageLink}>Dünyada gör</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
              {loading ? <ActivityIndicator color={ec.green} /> : null}

              <Text style={styles.section}>{CATEGORY_LABELS[tab]}</Text>
              <View style={styles.grid}>
                {items.map((item) => (
                  <ItemCard key={item.id} item={item} selected={item.id === selected.id} onPress={() => choose(item.id)} />
                ))}
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

function ItemCard({ item, selected, onPress }: { item: ShopItem; selected: boolean; onPress: () => void }) {
  const meta = CATALOG_BY_ID[item.id];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${item.name}, ${item.price} World Coins`} onPress={onPress} style={[styles.card, selected && styles.cardOn]}>
      <View style={[styles.cardIcon, { backgroundColor: `${meta.tint}1f` }]}>
        <MaterialCommunityIcons name={meta.icon as keyof typeof MaterialCommunityIcons.glyphMap} size={26} color={meta.tint} />
      </View>
      <Text style={styles.cardName} numberOfLines={2}>
        {item.name}
      </Text>
      <View style={styles.cardRow}>
        <CoinBadge amount={item.price} size="sm" />
        {item.owned > 0 ? (
          <Text style={styles.cardOwned}>
            {item.owned}/{item.max}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

function History({ history, signedIn }: { history: CoinTx[]; signedIn: boolean }) {
  if (!signedIn) return <Text style={styles.empty}>World Coins geçmişini görmek için giriş yap.</Text>;
  if (!history.length) return <Text style={styles.empty}>Henüz World Coins hareketi yok. Onaylanan ilk katkın World Coins kazandırır.</Text>;
  return (
    <ScrollView style={styles.flex} contentContainerStyle={{ gap: 8, paddingBottom: 8 }}>
      {history.map((h, i) => {
        const plus = h.amount > 0;
        const label = h.kind === 'purchase' ? CATALOG_BY_ID[h.item_id as ItemId]?.name ?? h.note ?? 'Satın alma' : (h.note ?? (h.kind === 'reversal' ? 'Onay geri alındı' : 'Onaylanan katkı'));
        return (
          <View key={`${h.created_at}-${i}`} style={styles.histRow}>
            <Ionicons name={h.kind === 'purchase' ? 'bag-handle' : h.kind === 'reversal' ? 'arrow-undo' : 'leaf'} size={18} color={plus ? ec.green : ec.muted} />
            <View style={styles.flex}>
              <Text style={styles.histLabel}>{label}</Text>
              <Text style={styles.histDate}>{new Date(h.created_at).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })}</Text>
            </View>
            <Text style={[styles.histAmount, { color: plus ? ec.green : ec.danger }]}>
              {plus ? '+' : ''}
              {h.amount} WC
            </Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { height: '88%', backgroundColor: ec.white, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 16, paddingTop: 16, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 20, fontWeight: '800', color: ec.ink },
  subtitle: { fontSize: 12.5, color: ec.muted, marginTop: 1 },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: ec.bg },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fffbeb', borderRadius: 16, padding: 10, borderWidth: 1, borderColor: '#fde68a' },
  balanceNote: { flex: 1, fontSize: 11.5, color: '#92400e', lineHeight: 16 },
  coinChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff7d6', borderRadius: 999, paddingLeft: 4, paddingRight: 10, paddingVertical: 4, borderWidth: 1, borderColor: '#f9d36b' },
  coinChipSm: { paddingVertical: 2, paddingLeft: 3, paddingRight: 8, gap: 4 },
  coinDot: { width: 22, height: 22, borderRadius: 11, backgroundColor: COIN, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#ffe08a' },
  coinDotSm: { width: 16, height: 16, borderRadius: 8, borderWidth: 1 },
  coinDotText: { color: '#7a4b00', fontSize: 9, fontWeight: '900' },
  coinText: { color: '#7a4b00', fontWeight: '800', fontSize: 15 },
  tabs: { flexDirection: 'row', backgroundColor: ec.bg, borderRadius: 14, padding: 4, gap: 4 },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  tabOn: { backgroundColor: ec.white, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  tabText: { fontSize: 13, fontWeight: '700', color: ec.muted },
  tabTextOn: { color: ec.ink },
  preview: { borderRadius: 20, overflow: 'hidden', backgroundColor: '#eaf6fb', borderWidth: 1, borderColor: '#cfe8f3' },
  previewCanvas: { height: 190, backgroundColor: '#cfe8f5' },
  previewInfo: { padding: 12, gap: 6 },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  itemName: { fontSize: 17, fontWeight: '800', color: ec.ink },
  itemDesc: { fontSize: 13, color: ec.text, lineHeight: 18 },
  owned: { fontSize: 12.5, color: ec.muted, fontWeight: '600' },
  buy: { marginTop: 4, backgroundColor: ec.green, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  buyOff: { backgroundColor: '#9ca3af' },
  buyGhost: { backgroundColor: ec.mint, borderWidth: 1, borderColor: ec.mintBorder },
  buyText: { color: ec.white, fontWeight: '800', fontSize: 15 },
  message: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, padding: 10 },
  messageOk: { backgroundColor: ec.mint },
  messageError: { backgroundColor: ec.dangerSoft },
  messageText: { flex: 1, color: ec.forest, fontWeight: '700', fontSize: 13 },
  messageLink: { color: ec.green, fontWeight: '800', fontSize: 13, textDecorationLine: 'underline' },
  section: { fontSize: 14, fontWeight: '800', color: ec.ink, marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { width: '48%', flexGrow: 1, borderRadius: 16, padding: 10, gap: 6, backgroundColor: ec.white, borderWidth: 1, borderColor: ec.line },
  cardOn: { borderColor: ec.green, borderWidth: 2, backgroundColor: '#f3fdf8' },
  cardIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardName: { fontSize: 13.5, fontWeight: '700', color: ec.ink, minHeight: 36 },
  cardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardOwned: { fontSize: 12, fontWeight: '700', color: ec.green },
  empty: { color: ec.muted, fontSize: 13.5, textAlign: 'center', marginTop: 24, lineHeight: 20 },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, backgroundColor: ec.bg },
  histLabel: { fontSize: 13.5, fontWeight: '700', color: ec.ink },
  histDate: { fontSize: 11.5, color: ec.muted },
  histAmount: { fontWeight: '800', fontSize: 14 },
});
