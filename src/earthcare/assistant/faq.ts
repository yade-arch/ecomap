// Built-in answers for the in-app assistant. They are matched on the device, cost nothing and
// work offline; the AI model is only asked when none of these fit.

export type Faq = { keys: string[]; answer: string };

export const FAQ: Faq[] = [
  {
    keys: ['nedir', 'ne işe', 'uygulama', 'earthcare', 'ecomap', 'amaç', 'ne yapar'],
    answer:
      'EARTHCARE / EcoMap, çevre kirliliğini fotoğrafla bildirip haritada takip ettiğin, temizliklere katılıp EcoPuan kazandığın ve katkılarınla kendi 3D dünyanı (Dünyam) temizlediğin bir uygulamadır.',
  },
  {
    keys: ['kayıt', 'üye', 'giriş', 'şifre', 'parola', 'hesap aç'],
    answer: 'Profil sekmesinden "Hesap oluştur" ile e-posta ve şifreyle üye olabilirsin. Şifren en az 8 karakter olmalı. Hesabın varsa "Giriş yap"a bas.',
  },
  {
    keys: ['onay', 'bekle', 'ne zaman', 'incele', 'moderatör', 'reddedil'],
    answer:
      'Bildirimin önce yapay zekâ ile otomatik kontrol edilir. Emin olunamazsa moderatöre gider; onaylanınca puanın hesabına geçer. Reddedilirse bildirimlerde nedenini görürsün.',
  },
  {
    keys: ['bildirim', 'zil', 'haber'],
    answer: 'Sağ üstteki zil simgesi bildirimlerini açar: bildiriminin durumu, temizlik onayları, Gizli Hazine ve ödül kodları burada görünür.',
  },
  {
    keys: ['geri dönüşüm', 'geri dönüştür', 'ayrıştır', 'ayır', 'çöp', 'atık', 'kağıt', 'cam', 'metal'],
    answer: 'Kağıt, plastik, cam ve metali ayrı biriktirip geri dönüşüm kutularına at. Yemek artıkları ve ıslak atıklar geri dönüşüme girmez. Ambalajları çalkalayıp sıkıştırmak yer kazandırır.',
  },
  {
    keys: ['deniz', 'sahil', 'plaj', 'kıyı'],
    answer: 'Sahilde gördüğün atığı fotoğraflayıp "Kıyı / deniz kirliliği" olarak bildirebilirsin. Denize karışan plastik canlılara zarar verir; kıyı temizliklerine katılarak puan da kazanırsın.',
  },
  {
    keys: ['orman', 'ateş', 'mangal', 'izmarit', 'sigara'],
    answer: 'Ormanda ateş yakma ve izmarit atma; yangınların çoğu dikkatsizlikten çıkar. Duman veya yangın görürsen hemen 112’yi ara.',
  },
  {
    keys: ['puan düş', 'puanım', 'bakiye', 'geçmiş'],
    answer: 'EcoRewards ekranındaki bakiyene dokunarak puan geçmişini görebilirsin: kazandığın ve harcadığın her puan orada listelenir.',
  },
  {
    keys: ['satın al', 'mağaza', 'dünyanı geliştir', 'yunus', 'tekne', 'çam'],
    answer: 'Dünyam ekranında "Dünyanı Geliştir"e bas; deniz, kıyı ve dekor ürünleri var. Önce "Dünyamda önizle" ile görüp sonra World Coins ile satın alabilirsin.',
  },
  {
    keys: ['ecopuan', 'puan', 'kazan', 'puan nasıl'],
    answer:
      'EcoPuan; onaylanan kirlilik bildirimleri, onaylanan temizlikler, yürüyüş/bisiklet (Eko-Ulaşım) ve Gizli Hazine bölgeleriyle kazanılır. Bildirim moderatör ya da otomatik kontrol onaylayınca puan hesabına geçer.',
  },
  {
    keys: ['bildir', 'kirlilik bildir', 'nasıl bildir', 'fotoğraf', 'foto'],
    answer:
      'Ana ekrandaki "Çevresel Katkı Bildir" butonuna bas. Kirliliğin fotoğrafını kamerayla çek (galeri kapalı, sahte fotoğrafları önlemek için), konum otomatik eklenir, türünü seç ve gönder. Fotoğraf otomatik kontrol edilir.',
  },
  {
    keys: ['galeri'],
    answer: 'Galeriden fotoğraf yükleme kapalı. Sadece o an kamerayla çekilen fotoğraflar kabul edilir; böylece konum ve saat güvenilir olur.',
  },
  {
    keys: ['ödül', 'ecorewards', 'qr', 'harca', 'kupon'],
    answer:
      'EcoRewards ekranında puanlarını ödüllere çevirebilirsin. Bir ödüle dokun, onayla; tek kullanımlık QR kod oluşur. Kodu ilgili noktada okutman yeterli. Puan, kod oluşturulduğunda düşülür.',
  },
  {
    keys: ['world coin', 'wc', 'coin'],
    answer:
      'World Coins, EcoPuan’dan ayrı bir para birimidir ve sadece Dünyam’ı geliştirmek için kullanılır. Onaylanan her katkı World Coins kazandırır. EcoPuan ile ödül alınır, World Coins ile dünyana eşya eklenir.',
  },
  {
    keys: ['dünyam', 'my world', 'ada', 'seviye', 'dünya'],
    answer:
      'Dünyam, katkılarınla temizlenen kendi 3D adandır. 4 seviye var: Kirli Dünya, İyileşen Dünya, Dengeli Dünya, Sağlıklı Ekosistem. Seviye sadece onaylanan katkılarla artar. "Dünyanı Geliştir" ile World Coins harcayarak yunus, tekne, çam gibi şeyler ekleyebilirsin.',
  },
  {
    keys: ['önizle'],
    answer: 'Mağazada bir ürüne dokun, "Dünyamda önizle"ye bas: ürün satın almadan önce kendi dünyanda görünür. Beğenirsen "Satın al", beğenmezsen "Vazgeç".',
  },
  {
    keys: ['gizli hazine', 'hazine', 'bölge'],
    answer:
      'Gizli Hazine, haritada süreli açılan EcoPuan bölgesidir. Haritada turuncu-sarı daire ve üstte geri sayımlı bir kart olarak görünür. Süre bitmeden bölgede katkı yaparsan ek puan alırsın.',
  },
  {
    keys: ['harita', 'en yakın', 'yol tarifi', 'tarif'],
    answer:
      'Harita sekmesinde kirlilikleri görürsün. "En yakın kirliliğe git" butonu konumuna en yakın aktif kirliliği bulur. Kartındaki "Yol tarifi" butonu telefonunun harita uygulamasında yürüyüş tarifini açar.',
  },
  {
    keys: ['temizlik', 'gönüllü', 'temizle'],
    answer:
      'Bir kirlilik bildirimini aç, "Temizliğe katılıyorum"a bas. Temizledikten sonra aynı yerde "sonra" fotoğrafını çek. Temizlik onaylanınca katılan herkes puan kazanır. Tehlikeli atıkları kendin temizleme.',
  },
  {
    keys: ['eko-ulaşım', 'eko ulaşım', 'adım', 'yürü', 'bisiklet', 'görev'],
    answer: 'Eko-Ulaşım (Görevler) ekranında günlük adımların sayılır; yürüyüş ve bisikletle günlük hedefleri tamamlayınca EcoPuan kazanırsın. Adım izni gerekir.',
  },
  {
    keys: ['şehir', 'konum değiştir', 'fotoğraf değiş'],
    answer: 'Profil ekranında şehrini seçebilirsin; seçim hemen kaydedilir. Ana ekrandaki fotoğraf ve başlık şehrine göre değişir.',
  },
  {
    keys: ['dil', 'language'],
    answer: 'Profil ekranındaki Dil kutusuna dokun; Türkçe, English, Deutsch, Français, Español, Italiano, Русский ve العربية arasından seçebilirsin.',
  },
  {
    keys: ['liderlik', 'sıralama', 'sıra'],
    answer: 'Liderlik ekranında puan sıralamasını dünya, ülke ve şehir bazında görebilirsin. İstersen profilden kendini sıralamada gizleyebilirsin.',
  },
  {
    keys: ['hesap sil', 'hesabımı sil', 'sil'],
    answer: 'Profilin en altındaki "Hesabımı sil" ile hesabını kalıcı olarak silebilirsin. Bildirimlerin haritada isimsiz olarak kalır.',
  },
  {
    keys: ['plastik', 'çözün', 'kaç yıl'],
    answer: 'Plastik şişe doğada yaklaşık 450 yılda parçalanır; tamamen yok olmaz, mikroplastiğe dönüşür. Sigara izmariti 10 yıla kadar, cam şişe ise binlerce yıl kalabilir.',
  },
  {
    keys: ['pil', 'batarya', 'tehlikeli atık'],
    answer: 'Pil ve bataryaları çöpe atma; marketlerdeki ve belediye noktalarındaki atık pil kutularına bırak. Tehlikeli atık gördüysen dokunmadan uygulamadan bildir.',
  },
  {
    keys: ['acil', '112', 'yangın'],
    answer: 'Can veya mal için acil bir tehlike varsa hemen 112’yi ara. Bu uygulama bir acil durum servisi değildir.',
  },
];

const norm = (s: string) =>
  s
    .toLocaleLowerCase('tr-TR')
    .replace(/[?!.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Best built-in answer for a question, or null when nothing fits. Matches whole phrases and,
 *  for single words, Turkish word stems (first 4+ letters), so "puanlarımı" finds "puan". */
export function matchFaq(question: string): string | null {
  const q = norm(question);
  const words = q.split(' ').filter((w) => w.length >= 3);
  let best: { score: number; answer: string } | null = null;
  for (const f of FAQ) {
    let score = 0;
    for (const k of f.keys) {
      if (q.includes(k)) score += k.length * 2;
      else if (!k.includes(' ')) {
        const stem = k.slice(0, Math.max(4, Math.min(k.length, 5)));
        if (words.some((w) => w.startsWith(stem) || (w.length >= 4 && k.startsWith(w)))) score += stem.length;
      }
    }
    if (score > 0 && (!best || score > best.score)) best = { score, answer: f.answer };
  }
  return best ? best.answer : null;
}

/** Shown when nothing matches and the AI is not available. */
export const TOPICS =
  'Şu konularda hemen yardımcı olabilirim: EcoPuan, kirlilik bildirme, ödüller ve QR, World Coins, Dünyam, Gizli Hazine, harita ve yol tarifi, temizlik, Eko-Ulaşım, geri dönüşüm, dil ve şehir ayarları. Sorunu bu kelimelerden biriyle sorabilirsin.';

export const SUGGESTIONS = ['EcoPuan nasıl kazanılır?', 'Kirlilik nasıl bildirilir?', 'Gizli Hazine nedir?', 'World Coins ne işe yarar?'];
