// "Neler Yeni?" and the update notice.
// - Update notice: on start (and whenever the app comes back to the front) the app reads
//   public/version.json from the web site. If a newer release is on Google Play, a window offers it;
//   the button only opens the Google Play page (Google installs the update, the app never does).
// - What's new: once after each update, a window lists the improvements in plain words.
//   The window opens with "Uygulama güncellendi", also for a release without notes.
//   Past releases stay readable under Menü › Yenilikler.
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '@/i18n';
import { useAuth } from '@/providers/auth';

import { ds, GradientButton, softShadow } from './components/design';
import { PLAY_PACKAGE, RELEASE, VERSION_URL } from './release';
import { themed } from '@/ui/mode';

type IonName = React.ComponentProps<typeof Ionicons>['name'];

export interface NewsItem {
  icon: IonName;
  title: string;
  text: string;
}

export interface ReleaseNotes {
  release: number;
  title: string;
  items: NewsItem[];
}

/** Newest first. Plain words, no technical terms. */
export const RELEASE_NOTES: ReleaseNotes[] = [
  {
    release: 23,
    title: 'Sürüm 23',
    items: [
      { icon: 'qr-code-outline', title: 'QR Kod ekranı', text: '50 EcoPuan karşılığı çay ya da kahve kodu al. Kod 90 saniye geçerli ve tek kullanımlık.' },
      { icon: 'calendar-outline', title: 'Ayda 15 kod', text: 'Kalan hakkın ekranda yazar. Puan kazanmanın sınırı yok.' },
      { icon: 'time-outline', title: 'Kod geçmişi', text: 'Aldığın kodları Puan Geçmişi ekranında görebilirsin; eski kodlar yeniden açılmaz.' },
      { icon: 'ribbon-outline', title: 'Rozetler ayrı', text: 'Başarılarım yalnızca rozetlerini gösterir; çay ve kahve QR Kod ekranında.' },
      { icon: 'contrast-outline', title: 'Tema beklemeden değişiyor', text: 'Açık ya da Koyu’ya basınca uygulama yeniden açılmadan renkler değişir.' },
      { icon: 'eye-off-outline', title: 'E-posta adresin her yerde gizli', text: 'Puan Geçmişi ekranında da yalnızca ilk harfleri görünür.' },
    ],
  },
  {
    release: 22,
    title: 'Sürüm 22',
    items: [
      { icon: 'contrast-outline', title: 'Tema anında değişiyor', text: 'Açık ve koyu görünüm, uygulamadan çıkmadan uygulanır.' },
      { icon: 'eye-off-outline', title: 'E-posta adresin gizli', text: 'Profilde adresinin yalnızca ilk harfleri görünür.' },
      { icon: 'business-outline', title: 'Belediye ödül çalışması', text: 'Proje aşamasındaki çalışma Başarılarım ekranında tanıtılıyor; etkin değil.' },
      { icon: 'flash-outline', title: 'Yeni ekip logosu', text: 'İTK High Voltage logosu yenilendi.' },
    ],
  },
  {
    release: 21,
    title: 'Sürüm 21',
    items: [
      { icon: 'language-outline', title: 'Bildirim ekranı seçtiğin dilde', text: 'Fotoğraf, konum ve gönderme adımlarının yazıları artık 8 dilde.' },
      { icon: 'phone-portrait-outline', title: 'Gönder düğmesi tuşların üstünde', text: 'Telefonun alt tuşları açılsa bile Gönder düğmesine binmez.' },
    ],
  },
  {
    release: 20,
    title: 'Sürüm 20',
    items: [
      { icon: 'notifications-outline', title: 'Telefon bildirimleri', text: 'İzin verirsen uygulama kapalıyken de bildirim gelir; dokununca ilgili kayıt açılır.' },
      { icon: 'camera-outline', title: 'Fotoğraf anında kontrol', text: 'Çektiğin fotoğraf hemen kontrol edilir; uygun değilse yenisini çekebilirsin.' },
    ],
  },
  {
    release: 19,
    title: 'Sürüm 19',
    items: [
      { icon: 'paper-plane-outline', title: '“Gönder” artık rahat', text: 'Bildirim yaparken Android’in alt tuşları gizlenir; alttan kaydırınca geri gelir.' },
      { icon: 'checkmark-circle-outline', title: 'Güncelleme haberi', text: 'Uygulama güncellenince ekranda haber veriyoruz.' },
    ],
  },
  {
    release: 18,
    title: 'EarthCare Yenilendi!',
    items: [
      { icon: 'map-outline', title: 'Haritada doğru yer', text: 'Aynı noktadaki kayıtlar tam yerinde duruyor; dokununca hepsi listeleniyor.' },
      { icon: 'leaf-outline', title: 'Adanı sen büyütürsün', text: 'Ada seviyesi artık yalnızca World Coin ile alıp yerleştirdiğin eşyalarla yükseliyor.' },
      { icon: 'paper-plane-outline', title: 'Tek dokunuşla gönder', text: '“Yine de bildir” artık başka soru sormadan gönderiyor.' },
      { icon: 'checkmark-circle-outline', title: '“Yine de bildir” düzeldi', text: 'Aynı noktada ikinci bir kirlilik artık tek dokunuşla gönderiliyor.' },
      { icon: 'flash-outline', title: 'Daha Hızlı Fotoğraf', text: 'Fotoğraflar küçültülerek daha çabuk gönderiliyor.' },
      { icon: 'language-outline', title: 'Dil ve Şehir Seçimi', text: 'Menüler seçtiğin dilde; listeler artık ekranı kaplamıyor.' },
      { icon: 'camera-outline', title: 'Tek Adımda Hızlı Bildirim', text: 'Kirlilik bildirmek artık tek akışta: fotoğraf, konum, detay, gönder.' },
      { icon: 'notifications-outline', title: 'Anlık Çevre Uyarıları', text: 'Birisi yeni bir bildirim paylaşınca hemen haberin olur. Zilde kaç yeni bildirimin olduğunu görürsün.' },
      { icon: 'ribbon-outline', title: 'Yenilenen Rozetler', text: 'Yeşil Filiz’den Marmaris Kahramanı’na 5 rozet. Profilinde, Başarılarım’da ve EcoPuan’da hep aynı.' },
      { icon: 'trophy-outline', title: 'Net Sıralama', text: 'Sıralamadaki yerin artık her yerde aynı. Puanların EC olarak yazıyor.' },
      { icon: 'location-outline', title: 'Çevre Dostu Noktalar', text: 'Marmaris’teki noktalara dokun, haritada bak.' },
    ],
  },
  {
    release: 14,
    title: 'Sürüm 14',
    items: [
      { icon: 'people-outline', title: 'İTK High Voltage', text: 'Geliştirici ekibin logosu ana sayfada. Marmaris’teki çevre dostu noktalar listesi eklendi.' },
      { icon: 'mail-outline', title: 'E-posta onayı', text: 'E-postandaki bağlantıya basınca artık “onaylandı” sayfası açılıyor.' },
    ],
  },
  {
    release: 12,
    title: 'Sürüm 12',
    items: [
      { icon: 'flash-outline', title: 'Puanın hemen gelir', text: 'Bildirimin için puanı anında kazanırsın. Aynı yere bildirimler haritada üst üste binmez.' },
      { icon: 'ribbon-outline', title: 'Başarılarım', text: 'EcoPuan’larınla çevre rozetleri topla ve teşekkür kodu al.' },
    ],
  },
];

const SEEN_KEY = 'ec.whatsnew.seen';

function readSeen(): number | null {
  try {
    const v = localStorage.getItem(SEEN_KEY);
    return v == null ? null : Number(v) || 0;
  } catch {
    return null;
  }
}

function writeSeen(n: number) {
  try {
    localStorage.setItem(SEEN_KEY, String(n));
  } catch {
    // not fatal: the window may show once more
  }
}

interface RemoteVersion {
  release: number;
  minRelease: number;
  notes: string[];
}

async function fetchRemoteVersion(): Promise<RemoteVersion | null> {
  try {
    const res = await fetch(`${VERSION_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const json = (await res.json()) as Partial<RemoteVersion>;
    if (typeof json.release !== 'number') return null;
    return {
      release: json.release,
      minRelease: typeof json.minRelease === 'number' ? json.minRelease : 0,
      notes: Array.isArray(json.notes) ? json.notes.filter((x): x is string => typeof x === 'string').slice(0, 6) : [],
    };
  } catch {
    return null;
  }
}

function openStore() {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.location.reload();
    return;
  }
  void Linking.openURL(`market://details?id=${PLAY_PACKAGE}`).catch(() => Linking.openURL(`https://play.google.com/store/apps/details?id=${PLAY_PACKAGE}`).catch(() => {}));
}

/** Shared list of improvements, used by the window and by the Yenilikler page. */
export function NewsList({ items }: { items: NewsItem[] }) {
  return (
    <View style={styles.list}>
      {items.map((item) => (
        <View key={item.title} style={styles.item}>
          <View style={styles.itemIcon}>
            <Ionicons name={item.icon} size={22} color={ds.gradTo} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.itemTitle}>{item.title}</Text>
            <Text style={styles.itemText}>{item.text}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/** Mounted once in the root layout. Shows at most one window at a time: update first, then news. */
export function WhatsNewPrompt() {
  const { ready, userId } = useAuth();
  const { t, language } = useI18n();
  const [update, setUpdate] = useState<RemoteVersion | null>(null);
  const [dismissedRelease, setDismissedRelease] = useState(0);
  const [news, setNews] = useState<ReleaseNotes | null>(null);
  const checked = useRef(false);

  // update check: at start and every time the app comes back to the front
  useEffect(() => {
    let active = true;
    let checkedAt = 0;
    const check = async () => {
      if (Date.now() - checkedAt < 5 * 60_000) return;
      checkedAt = Date.now();
      const remote = await fetchRemoteVersion();
      if (active && remote && remote.release > RELEASE) setUpdate(remote);
      if (active && remote && remote.release <= RELEASE) setUpdate(null);
    };
    void check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  // what's new: once per release, for people who already used the app before
  useEffect(() => {
    if (!ready || checked.current) return;
    checked.current = true;
    const seen = readSeen();
    if (seen === RELEASE) return;
    if (seen == null && !userId) {
      // a brand-new install has nothing "new" to show
      writeSeen(RELEASE);
      return;
    }
    const notes = RELEASE_NOTES.find((n) => n.release === RELEASE);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNews(notes ?? { release: RELEASE, title: '', items: [] });
  }, [ready, userId]);

  const forced = !!update && update.minRelease > RELEASE;
  const showUpdate = !!update && (forced || dismissedRelease !== update.release);

  if (showUpdate && update) {
    return (
      <Modal visible transparent animationType="fade" onRequestClose={() => (forced ? undefined : setDismissedRelease(update.release))}>
        <View style={styles.backdrop}>
          <View style={styles.card}>
            <View style={styles.badge}>
              <Ionicons name="cloud-download-outline" size={30} color="#fff" />
            </View>
            <Text style={styles.title}>{t('upd.title')}</Text>
            <Text style={styles.sub}>{t(forced ? 'upd.forced' : 'upd.body')}</Text>
            {/* version.json notes are written in Turkish */}
            {language === 'tr' && update.notes.length > 0 ? (
              <View style={styles.notes}>
                {update.notes.map((note) => (
                  <View key={note} style={styles.noteRow}>
                    <Ionicons name="checkmark-circle" size={18} color={ds.gradFrom} />
                    <Text style={styles.noteText}>{note}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            <GradientButton label={t('upd.now')} icon="download-outline" chevron={false} onPress={openStore} height={54} />
            {!forced ? (
              <Pressable accessibilityRole="button" onPress={() => setDismissedRelease(update.release)} style={styles.later}>
                <Text style={styles.laterText}>{t('upd.later')}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>
    );
  }

  if (news) {
    const close = () => {
      writeSeen(RELEASE);
      setNews(null);
    };
    return (
      <Modal visible transparent animationType="fade" onRequestClose={close}>
        <View style={styles.backdrop}>
          <View style={styles.card}>
            <View style={styles.badge}>
              <Ionicons name="checkmark" size={32} color="#fff" />
            </View>
            <Text style={styles.title}>{t('upd.done')}</Text>
            <Text style={styles.sub}>{t('upd.installed', { n: news.release })}</Text>
            <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
              <NewsList items={news.items} />
            </ScrollView>
            <GradientButton label={t('upd.ok')} icon="checkmark-circle-outline" chevron={false} onPress={close} height={54} />
          </View>
        </View>
      </Modal>
    );
  }

  return null;
}

const styles = themed(() => StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(8,24,17,0.55)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 420, maxHeight: '88%', backgroundColor: ds.card, padding: 20, gap: 14, borderWidth: 1, borderColor: ds.cardBorder, ...softShadow },
  badge: { alignSelf: 'center', width: 62, height: 62, borderRadius: 31, backgroundColor: ds.gradTo, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '900', color: ds.ink, textAlign: 'center' },
  sub: { fontSize: 14, color: ds.sub, textAlign: 'center', lineHeight: 20 },
  scroll: { flexGrow: 0 },
  list: { gap: 14 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  itemIcon: { width: 40, height: 40, backgroundColor: '#E3F7E9', alignItems: 'center', justifyContent: 'center' },
  itemTitle: { fontSize: 15, fontWeight: '800', color: ds.ink },
  itemText: { fontSize: 13.5, color: ds.sub, lineHeight: 19, marginTop: 2 },
  notes: { gap: 8 },
  noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  noteText: { flex: 1, fontSize: 14, color: ds.ink, lineHeight: 19 },
  later: { alignItems: 'center', paddingVertical: 6 },
  laterText: { fontSize: 14.5, fontWeight: '700', color: ds.sub },
}));
