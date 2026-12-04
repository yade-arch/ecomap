// "Dünyanı Geliştir" catalogue: spend World Coins on things that are really added to the 3D world.
// Cards like the reference (illustration tile, name, description, price, chevron); tapping one opens
// a live 3D preview with "Dünyamda önizle" (see it in your own world) and a confirmed purchase.
// EcoPuan is never used, shown as a balance, or changed here.
import { Ionicons } from '@expo/vector-icons';
import { Canvas } from '@react-three/fiber';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ds, GradientButton, softShadow, SoftBackground } from '@/earthcare/components/design';
import { ec } from '@/earthcare/theme';
import { confirm } from '@/ui/components';

import { ItemPreview } from './decor';
import { GoldCoin, GoldPlate, ItemArt, SkyArt } from './ItemArt';
import { CATALOG_BY_ID, type ItemCategory, type ItemId, SKY_FOR_ITEM, type SkyTheme } from './items';
import { type CoinTx, type ShopItem, useWorldShop } from './use-world-shop';
import { glassBg, paper } from '@/ui/mode';

type Tab = ItemCategory | 'history';
const TABS: { key: Tab; label: string }[] = [
  { key: 'sea', label: 'Deniz' },
  { key: 'coast', label: 'Kıyı' },
  { key: 'decor', label: 'Dekor' },
  { key: 'history', label: 'Geçmiş' },
];

export const COIN = '#f5b301';

/** Gold World Coins chip — deliberately unlike the green EcoPuan style. */
export function CoinBadge({ amount, size = 'md' }: { amount: number | string; size?: 'sm' | 'md' }) {
  const small = size === 'sm';
  return (
    <View style={[styles.coinChip, small && styles.coinChipSm]}>
      <GoldPlate />
      <View style={[styles.coinDot, small && styles.coinDotSm]}>
        <GoldCoin size={small ? 22 : 28} />
        <Text style={[styles.coinDotText, small && { fontSize: 7.5 }]}>WC</Text>
      </View>
      <Text style={[styles.coinText, small && { fontSize: 13 }]}>{amount}</Text>
    </View>
  );
}

export function WorldShop({
  visible,
  userId,
  onClose,
  onBought,
  onPreview,
  onSkyChanged,
}: {
  visible: boolean;
  userId: string | null;
  onClose: () => void;
  onBought: (id: ItemId, quantity: number, view: boolean) => void;
  /** show the item in the user's own world before buying */
  onPreview: (id: ItemId) => void;
  onSkyChanged: (theme: SkyTheme) => void;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { shop, loading, buy, setSky } = useWorldShop(visible, userId);
  const [tab, setTab] = useState<Tab>('sea');
  const [selected, setSelected] = useState<ItemId | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    kind: 'ok' | 'error';
    text: string;
    item?: ItemId;
  } | null>(null);

  const items = shop.items.filter((i) => tab !== 'history' && i.category === tab);
  const item = shop.items.find((i) => i.id === selected) ?? null;

  const onBuy = async (it: ShopItem) => {
    if (!shop.signedIn) {
      onClose();
      router.push('/auth/sign-in');
      return;
    }
    const ok = await confirm(`${it.name} için ${it.price} World Coins harcanacak. Onaylıyor musun?`, 'Satın al', 'Vazgeç');
    if (!ok) return;
    setBusy(true);
    setMessage(null);
    const err = await buy(it.id);
    const sky = SKY_FOR_ITEM[it.id];
    if (!err && sky) {
      await setSky(sky);
      onSkyChanged(sky);
    }
    setBusy(false);
    if (err) setMessage({ kind: 'error', text: err });
    else {
      setMessage({
        kind: 'ok',
        text: `${it.name} dünyana eklendi!`,
        item: it.id,
      });
      onBought(it.id, it.owned + 1, false);
    }
  };

  const applySky = async (theme: SkyTheme) => {
    setBusy(true);
    const err = await setSky(theme);
    setBusy(false);
    if (err) setMessage({ kind: 'error', text: err });
    else onSkyChanged(theme);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.page}>
        <SoftBackground />
        <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={onClose} hitSlop={10} style={styles.back}>
            <Ionicons name="chevron-back" size={24} color={ds.ink} />
          </Pressable>
          <View style={styles.flex}>
            <Text style={styles.title} accessibilityRole="header">
              Dünyanı Geliştir
            </Text>
            <Text style={styles.subtitle}>Ekosistemine yeni yaşam alanları ekle!</Text>
          </View>
          <CoinBadge amount={shop.signedIn ? shop.balance : '—'} size="sm" />
        </View>

        <View style={styles.tabs}>
          {TABS.map((t) => (
            <Pressable
              key={t.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === t.key }}
              onPress={() => {
                setTab(t.key);
                setMessage(null);
              }}
              style={[styles.tab, tab === t.key && styles.tabOn]}
            >
              <Text style={[styles.tabText, tab === t.key && styles.tabTextOn]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>

        {message ? (
          <View style={[styles.message, message.kind === 'error' ? styles.messageError : styles.messageOk]}>
            <Text style={[styles.messageText, message.kind === 'error' && { color: ec.danger }]}>{message.text}</Text>
            {message.item ? (
              <Pressable accessibilityRole="button" onPress={() => onBought(message.item as ItemId, shop.items.find((i) => i.id === message.item)?.owned ?? 1, true)} hitSlop={6}>
                <Text style={styles.messageLink}>Dünyada gör</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {!shop.live && !loading ? <Text style={styles.offline}>Mağazaya şu an ulaşılamıyor; katalog görüntüleniyor, satın alma kapalı.</Text> : null}

        {tab === 'history' ? (
          <History history={shop.history} signedIn={shop.signedIn} />
        ) : (
          <ScrollView style={styles.flex} contentContainerStyle={[styles.grid, { paddingBottom: insets.bottom + 20 }]}>
            {loading && !shop.live ? <ActivityIndicator color={ds.gradTo} /> : null}
            {items.map((it) => (
              <ItemCard key={it.id} item={it} onPress={() => setSelected(it.id)} />
            ))}
          </ScrollView>
        )}

        {/* item detail: live 3D preview + actions */}
        {item ? (
          <View style={styles.sheetBackdrop}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelected(null)} accessibilityLabel="Kapat" />
            <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
              <View style={styles.previewBox}>
                {item.id === 'sky_sunset' || item.id === 'sky_morning' ? (
                  <SkyArt sunset={item.id === 'sky_sunset'} wide />
                ) : (
                  <Canvas
                    dpr={[1, 2]}
                    flat
                    camera={{
                      fov: 40,
                      near: 0.1,
                      far: 300,
                      position: [0, 3.6, 8.6],
                    }}
                    onCreated={({ camera }) => camera.lookAt(0, 0.9, 0)}
                  >
                    <ItemPreview key={item.id} id={item.id} />
                  </Canvas>
                )}
              </View>
              <Text style={styles.sheetTitle}>{item.name}</Text>
              <Text style={styles.sheetDesc}>{item.description}</Text>
              <View style={styles.sheetMeta}>
                <CoinBadge amount={item.price} size="sm" />
                <Text style={styles.owned}>
                  {item.owned}/{item.max} sahipsin
                </Text>
              </View>
              {SKY_FOR_ITEM[item.id] && item.owned > 0 ? (
                <GradientButton
                  label={shop.skyTheme === SKY_FOR_ITEM[item.id] ? 'Gündüz gökyüzüne dön' : 'Gökyüzünü uygula'}
                  onPress={() => void applySky(shop.skyTheme === SKY_FOR_ITEM[item.id] ? 'day' : (SKY_FOR_ITEM[item.id] as SkyTheme))}
                  loading={busy}
                  chevron={false}
                  height={52}
                />
              ) : (
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setSelected(null);
                      onPreview(item.id);
                    }}
                    style={styles.previewBtn}
                  >
                    <Ionicons name="eye-outline" size={18} color={ds.ink} />
                    <Text style={styles.previewBtnText}>Dünyamda önizle</Text>
                  </Pressable>
                  <GradientButton
                    label={
                      !shop.signedIn
                        ? 'Giriş yap'
                        : item.owned >= item.max
                          ? 'En fazla sayıda'
                          : shop.balance < item.price
                            ? `${item.price - shop.balance} WC eksik`
                            : `Satın al · ${item.price} WC`
                    }
                    onPress={() => void onBuy(item)}
                    loading={busy}
                    disabled={shop.signedIn && (item.owned >= item.max || shop.balance < item.price || !shop.live)}
                    chevron={false}
                    height={52}
                    style={styles.flex}
                  />
                </View>
              )}
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

function ItemCard({ item, onPress }: { item: ShopItem; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${item.price} World Coins`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.99 }] }]}
    >
      <View style={styles.tile}>
        <ItemArt id={item.id} size={96} />
        {item.owned > 0 ? (
          <View style={styles.ownedBadge}>
            <Text style={styles.ownedBadgeText}>
              {item.owned}/{item.max}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardName} numberOfLines={2}>
          {item.name}
        </Text>
        <Text style={styles.cardDesc} numberOfLines={2}>
          {item.description}
        </Text>
        <CoinBadge amount={item.price} size="sm" />
      </View>
      <View style={styles.chev}>
        <Ionicons name="chevron-forward" size={20} color={ds.ink} />
      </View>
    </Pressable>
  );
}

function History({ history, signedIn }: { history: CoinTx[]; signedIn: boolean }) {
  if (!signedIn) return <Text style={styles.empty}>World Coins geçmişini görmek için giriş yap.</Text>;
  if (!history.length) return <Text style={styles.empty}>Henüz World Coins hareketi yok. Onaylanan ilk katkın World Coins kazandırır.</Text>;
  return (
    <ScrollView style={styles.flex} contentContainerStyle={{ gap: 8, padding: 16 }}>
      {history.map((h, i) => {
        const plus = h.amount > 0;
        const label =
          h.kind === 'purchase'
            ? (CATALOG_BY_ID[h.item_id as ItemId]?.name ?? h.note ?? 'Satın alma')
            : (h.note ?? (h.kind === 'reversal' ? 'Onay geri alındı' : 'Onaylanan katkı'));
        return (
          <View key={`${h.created_at}-${i}`} style={styles.histRow}>
            <Ionicons name={h.kind === 'purchase' ? 'bag-handle' : h.kind === 'reversal' ? 'arrow-undo' : 'checkmark-circle'} size={18} color={plus ? ds.gradTo : ec.muted} />
            <View style={styles.flex}>
              <Text style={styles.histLabel}>{label}</Text>
              <Text style={styles.histDate}>
                {new Date(h.created_at).toLocaleString('tr-TR', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </Text>
            </View>
            <Text style={[styles.histAmount, { color: plus ? ds.gradTo : ec.danger }]}>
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
  page: { flex: 1, backgroundColor: ds.bgMid },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: paper,
    alignItems: 'center',
    justifyContent: 'center',
    ...softShadow,
  },
  title: { fontSize: 24, fontWeight: '900', color: '#0B4A5C' },
  subtitle: { fontSize: 13.5, color: ds.sub, marginTop: 1 },
  tabs: {
    flexDirection: 'row',
    marginHorizontal: 16,
    backgroundColor: glassBg(0.75),
    borderRadius: 0,
    padding: 4,
    gap: 4,
  },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 0, alignItems: 'center' },
  tabOn: { backgroundColor: paper, ...softShadow },
  tabText: { fontSize: 13, fontWeight: '700', color: ds.sub },
  tabTextOn: { color: ds.ink },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    padding: 16,
    maxWidth: 1100,
    width: '100%',
    alignSelf: 'center',
  },
  card: {
    flexGrow: 1,
    flexBasis: 320,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    borderRadius: 0,
    backgroundColor: paper,
    borderWidth: 1,
    borderColor: '#E6F0F4',
    ...softShadow,
  },
  tile: {
    width: 96,
    height: 96,
    borderRadius: 0,
    overflow: 'hidden',
    backgroundColor: '#D9F0FA',
  },
  ownedBadge: {
    position: 'absolute',
    right: 6,
    top: 6,
    backgroundColor: ds.gradTo,
    borderRadius: 0,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  ownedBadgeText: { color: '#fff', fontSize: 10.5, fontWeight: '800' },
  cardBody: { flex: 1, gap: 4, alignItems: 'flex-start' },
  cardName: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '800',
    color: '#1E2B33',
  },
  cardDesc: { fontSize: 13, color: '#6B7A83', lineHeight: 18 },
  chev: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#DDF6EA',
    borderWidth: 1,
    borderColor: '#BDEBD3',
    alignItems: 'center',
    justifyContent: 'center',
    ...softShadow,
  },
  coinChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    overflow: 'hidden',
    borderRadius: 0,
    paddingLeft: 3,
    paddingRight: 10,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#D99A00',
    ...softShadow,
  },
  coinChipSm: { paddingVertical: 2, paddingLeft: 3, paddingRight: 9, gap: 5 },
  coinDot: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinDotSm: { width: 22, height: 22 },
  coinDotText: {
    position: 'absolute',
    color: '#8A5300',
    fontSize: 9,
    fontWeight: '900',
  },
  coinText: {
    color: '#5C3700',
    fontWeight: '900',
    fontSize: 15,
    textShadowColor: 'rgba(255,255,255,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 0,
  },
  message: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 0,
    padding: 10,
    marginHorizontal: 16,
    marginTop: 10,
  },
  messageOk: { backgroundColor: '#E6F7EE' },
  messageError: { backgroundColor: ec.dangerSoft },
  messageText: { flex: 1, color: ds.gradTo, fontWeight: '700', fontSize: 13 },
  messageLink: {
    color: ds.gradTo,
    fontWeight: '800',
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  offline: {
    color: ds.sub,
    fontSize: 12.5,
    marginHorizontal: 16,
    marginTop: 8,
  },
  sheetBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(10, 30, 40, 0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: paper,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    padding: 18,
    gap: 10,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  previewBox: {
    height: 210,
    borderRadius: 0,
    overflow: 'hidden',
    backgroundColor: '#D6EEF8',
  },
  sheetTitle: { fontSize: 20, fontWeight: '900', color: ds.ink },
  sheetDesc: { fontSize: 14, color: ds.sub, lineHeight: 20 },
  sheetMeta: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  owned: { fontSize: 13, color: ds.sub, fontWeight: '600' },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  previewBtn: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 0,
    backgroundColor: '#F1F7F4',
    borderWidth: 1,
    borderColor: ds.cardBorder,
  },
  previewBtnText: { color: ds.ink, fontWeight: '800', fontSize: 14 },
  empty: {
    color: ds.sub,
    fontSize: 13.5,
    textAlign: 'center',
    marginTop: 24,
    lineHeight: 20,
    paddingHorizontal: 24,
  },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 0,
    backgroundColor: glassBg(0.86),
  },
  histLabel: { fontSize: 13.5, fontWeight: '700', color: ds.ink },
  histDate: { fontSize: 11.5, color: ds.sub },
  histAmount: { fontWeight: '800', fontSize: 14 },
});
