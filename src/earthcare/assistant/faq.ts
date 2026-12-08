// Built-in answers for the in-app assistant. They are matched on the device, cost nothing and
// work offline; the AI model is only asked when none of these fit.

export type Faq = { keys: string[]; answer: string };

export const FAQ: Faq[] = [
  {
    keys: ['nasılsın', 'nasılsınız', 'naber', 'ne haber', 'iyi misin', 'napıyorsun', 'ne yapıyorsun'],
    answer: 'İyiyim, teşekkür ederim! Bugün dünyayı biraz daha temiz yapmak için buradayım. Sen nasılsın? Puanların, ödüllerin ya da Dünyam hakkında yardımcı olabilirim.',
  },
  {
    keys: ['kimsin', 'sen kimsin', 'adın ne', 'robot musun', 'yapay zeka mısın', 'insan mısın'],
    answer: 'Ben EcoMap asistanıyım; uygulamayı kullanman ve çevre konularında sana yardım etmek için buradayım. Bir yapay zekâ asistanıyım, insan değilim.',
  },
  {
    keys: ['günaydın'],
    answer: 'Günaydın! Güzel bir gün olsun. Bugün yürüyüşe çıkarsan Eko-Ulaşım ile puan da kazanabilirsin.',
  },
  {
    keys: ['iyi akşamlar', 'iyi geceler'],
    answer: 'Sana da iyi akşamlar! Yarın için küçük bir hedef: bir kirlilik bildirmek ya da bir temizliğe katılmak ister misin?',
  },
  {
    keys: ['iyiyim', 'ben de iyiyim', 'fena değil'],
    answer: 'Buna sevindim! Bir şey sormak istersen buradayım.',
  },
  {
    keys: ['canım sıkılıyor', 'sıkıldım', 'ne yapsam'],
    answer: 'Kısa bir yürüyüşe çıkıp Eko-Ulaşım ile puan toplayabilir, haritada yakındaki bir kirliliğe bakabilir ya da Dünyam’ını süsleyebilirsin.',
  },
  {
    keys: ['seni seviyorum', 'harikasın', 'süpersin', 'çok iyisin'],
    answer: 'Çok naziksin, teşekkürler! Asıl harika olan doğaya yaptığın katkılar.',
  },
  {
    keys: ['görüşürüz', 'hoşça kal', 'bay bay', 'güle güle'],
    answer: 'Görüşmek üzere! Temiz kalan her köşe senin sayende.',
  },
  {
    keys: ['şaka', 'fıkra', 'komik'],
    answer: 'Neden geri dönüşüm kutusu hiç üzülmez? Çünkü her şey ona yeniden başlama şansı verir! ♻️',
  },
  {
    keys: ['kod süresi', 'süresi doldu', 'kod geçersiz', 'kod çalışmıyor'],
    answer: 'Kodun süresi dolduysa ya da daha önce kullanıldıysa geçersiz olur. Süresi dolmuş kodlar için harcanan puan iade edilmez; bu yüzden kodu almadan önce kullanacağın yere gitmeye hazır olduğundan emin ol. Bir sorun varsa bildirimler bölümünden bize yaz.',
  },
  {
    keys: ['hangi ödül', 'ödüller neler', 'ne alabilirim', 'bisiklet', 'otopark', 'kafe'],
    answer: 'EcoRewards ekranında şu an geçerli ödülleri görürsün: bisiklet kiralama, otopark, kafe ve benzeri anlaşmalı hizmetler. Her ödülün yanında kaç EcoPuan gerektiği yazar; puanın yetmeyen ödüller soluk görünür.',
  },
  {
    keys: ['puan gelmedi', 'puanım gelmedi', 'puan eklenmedi', 'neden puan'],
    answer: 'Puanlar bildirim ya da temizlik onaylandıktan sonra eklenir. Otomatik kontrol emin olamazsa moderatör inceler; bu biraz sürebilir. Bildirimlerin durumunu zil simgesinden takip edebilirsin.',
  },
  {
    keys: ['reddedildi', 'red', 'neden reddedildi', 'kabul edilmedi'],
    answer: 'Fotoğraf kirlilik göstermiyorsa, çok karanlık/bulanıksa, aynı yer daha önce bildirildiyse ya da konum uyuşmuyorsa bildirim reddedilebilir. Yeni ve net bir fotoğrafla tekrar deneyebilirsin.',
  },
  {
    keys: ['konum', 'gps', 'konum izni', 'konum açık'],
    answer: 'Bildirim yaparken ve en yakın kirliliği bulurken konum gerekir. Telefonunun ayarlarından EcoMap için konum iznini "uygulamayı kullanırken" olarak aç. Profil ekranında "Konum izni ayarları" kısayolu da var.',
  },
  {
    keys: ['kamera', 'kamera açılmıyor', 'kamera izni'],
    answer: 'Kamera açılmıyorsa telefon ayarlarından EcoMap için kamera iznini aç. Bildirimlerde sadece canlı kamera fotoğrafı kabul edilir.',
  },
  {
    keys: ['profil fotoğrafı', 'fotoğrafımı', 'avatar', 'resmimi'],
    answer: 'Profil ekranında yuvarlak resmine dokun; galeriden seçebilir ya da kamerayla çekebilirsin. Fotoğraf kare kırpılır ve liderlikte de görünür.',
  },
  {
    keys: ['hakkımda', 'açıklama', 'biyografi', 'bio'],
    answer: 'Profilinde "Hakkımda" kutusuna en fazla 160 karakterlik bir açıklama yazıp "Açıklamayı kaydet"e basabilirsin.',
  },
  {
    keys: ['koyu mod', 'karanlık', 'gece modu', 'açık mod', 'tema'],
    answer: 'Profil ekranında dil seçiminin altındaki Açık / Koyu butonlarıyla görünümü değiştirebilirsin.',
  },
  {
    keys: ['isim değiştir', 'adımı değiştir', 'kullanıcı adı', 'görünen ad'],
    answer: 'Profil ekranında "Görünen ad" alanını düzenleyip Kaydet’e bas. Ad 2–40 karakter olmalı ve herkese görünür.',
  },
  {
    keys: ['gizle', 'görünmesin', 'gizlilik', 'sıralamada görünme'],
    answer: 'Profilde "Beni sıralamada gösterme" seçeneğini açarsan liderlik tablosunda görünmezsin. Bildirimlerin haritada kalır.',
  },
  {
    keys: ['rol', 'gözlemci', 'aktivist'],
    answer: 'Gözlemci kirlilik bildirir, Aktivist temizliklere katılır. Profilde ikisini birden açabilirsin; en az bir rol açık kalmalı.',
  },
  {
    keys: ['sohbet', 'mesaj', 'chat'],
    answer: 'Her bildirimin altında bir sohbet bölümü var. Temizliği planlamak için diğer gönüllülerle orada yazışabilirsin (giriş yapmış olman gerekir).',
  },
  {
    keys: ['ben de gördüm', 'destekle', 'destek'],
    answer: 'Bir bildirimde "Ben de gördüm"e basarak onu destekleyebilirsin. Destek sayısı arttıkça sorun daha öncelikli görünür. Kendi bildirimini destekleyemezsin.',
  },
  {
    keys: ['takip kodu', 'durum', 'ne aşamada'],
    answer: 'Her bildirimin bir takip kodu ve geçmişi vardır: Alındı, Kabul edildi, Ekibe atandı, Çalışılıyor, Çözüldü gibi. Bildirime dokunup "Geçmiş" kısmından görebilirsin.',
  },
  {
    keys: ['seviye atla', 'seviye nasıl', 'seviye artır'],
    answer: 'Dünyam’da XP topladıkça seviye atlarsın: onaylanan her bildirim ya da temizlik 100 XP, aldığın her eşya 30–40 XP verir. Her yeni seviye adanı büyütür ve hesabına 30 EcoPuan ekler.',
  },
  {
    keys: ['world coin kazan', 'coin nasıl', 'coin kazan'],
    answer: 'World Coins, onaylanan her katkıdan otomatik kazanılır. EcoPuan’dan ayrıdır ve sadece Dünyam mağazasında harcanır.',
  },
  {
    keys: ['internet', 'çevrimdışı', 'offline', 'bağlantı'],
    answer: 'Bildirim göndermek ve puanları görmek için internet gerekir. Dünyam son görülen haliyle çevrimdışı da açılır.',
  },
  {
    keys: ['ücretli', 'para', 'ücret', 'bedava'],
    answer: 'EcoMap’in kullanımı ücretsizdir. Puanlar ve World Coins gerçek parayla alınmaz, sadece katkılarla kazanılır.',
  },
  {
    keys: ['hata', 'çalışmıyor', 'sorun bildir', 'destek al'],
    answer: 'Bir şey çalışmıyorsa uygulamayı kapatıp aç ve internetini kontrol et. Bir bildirimde sorun varsa bildirimin altındaki "Bu bildirimle ilgili sorun bildir" bağlantısını kullanabilirsin.',
  },
  {
    keys: ['mikroplastik'],
    answer: 'Mikroplastikler 5 mm’den küçük plastik parçacıklarıdır; büyük plastiklerin parçalanmasıyla oluşur ve deniz canlılarından insanlara kadar ulaşabilir. Tek kullanımlık plastiği azaltmak en etkili önlemdir.',
  },
  {
    keys: ['kompost', 'organik atık', 'yemek artığı'],
    answer: 'Kompost için meyve-sebze kabukları, çay-kahve posası ve kuru yaprakları bir kutuda katmanlar halinde biriktir; ara sıra karıştır ve nemli tut. Et, süt ve yağlı yiyecekleri ekleme. Birkaç ayda verimli toprağa dönüşür.',
  },
  {
    keys: ['elektronik atık', 'e-atık', 'telefon atık', 'ampul'],
    answer: 'Eski telefon, şarj aleti, ampul gibi elektronik atıkları çöpe atma; elektronik mağazalarındaki ya da belediyelerdeki e-atık toplama noktalarına bırak.',
  },
  {
    keys: ['yağ', 'kızartma yağı', 'atık yağ'],
    answer: 'Kullanılmış kızartma yağını lavaboya dökme; şişede biriktirip atık yağ toplama noktalarına ver. 1 litre atık yağ binlerce litre suyu kirletebilir.',
  },
  {
    keys: ['su tasarrufu', 'su israfı'],
    answer: 'Diş fırçalarken musluğu kapat, kısa duş al, çamaşır ve bulaşık makinesini tam dolu çalıştır. Damlayan bir musluk yılda binlerce litre su israf eder.',
  },
  {
    keys: ['karbon', 'iklim', 'küresel ısınma'],
    answer: 'Karbon ayak izini azaltmak için yürü veya bisiklet kullan, toplu taşımayı tercih et, enerji tasarrufu yap ve tek kullanımlık ürünleri azalt. Eko-Ulaşım ile yürüyüşlerin puana da dönüşür.',
  },
  {
    keys: ['hayvan', 'yaralı hayvan', 'kuş', 'kaplumbağa'],
    answer: 'Yaralı ya da tehlikedeki bir yaban hayvanı görürsen ona dokunmadan 112’yi veya yerel doğa koruma birimini ara. Habitat tehdidini uygulamadan "Yaban hayatına tehdit" olarak bildirebilirsin.',
  },
  {
    keys: ['merhaba', 'selam'],
    answer: 'Merhaba! Ben EcoMap asistanıyım. Puanlar, ödüller, bildirim yapma, Dünyam ya da çevre hakkında ne sormak istersin?',
  },
  {
    keys: ['teşekkür', 'sağol', 'sağ ol', 'eyvallah'],
    answer: 'Rica ederim! Daha temiz bir çevre için yaptığın her katkı önemli.',
  },
  {
    keys: ['kod', 'qr kod', 'kodu', 'kod aldım', 'kodu aldıktan', 'nerede kullan', 'nasıl kullan', 'okut', 'anlaşmalı'],
    answer:
      'QR kodu aldıktan sonra ödülün geçerli olduğu anlaşmalı noktaya git (ör. bisiklet kiralama, otopark, kafe) ve kodu görevliye göster ya da okut. Kod tek kullanımlıktır ve süresi dolmadan kullanmalısın. Kullanılmamış kodlarını EcoRewards ekranında "Kullanıma hazır kodlarım" bölümünde görebilirsin.',
  },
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
    keys: ['satın al', 'mağaza', 'dünyanı geliştir', 'eşya', 'ağaç', 'çam', 'yerleştir'],
    answer: 'Dünyam ekranının altındaki raftan (Doğa, Yapılar, Süsler) bir eşya seç, çimene dokunup yerini belirle ve "Yerleştir"e bas. Ağaç, çiçek, kaya, bank, fener, gölet, köprü, güneş paneli ve rüzgâr türbini var; fiyatlar 5–40 World Coins.',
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
      'Dünyam, gökyüzünde süzülen kendi adandır. Onaylanan katkılarla World Coins kazanır, ağaç, çiçek, gölet gibi eşyalar alıp istediğin yere koyarsın. Her katkı ve her eşya XP verir; seviye atladıkça adan büyür ve her seviye 30 EcoPuan kazandırır. Yeşil Başlangıç’tan Yeşil Gezegen’e kadar aşamalar var.',
  },
  {
    keys: ['önizle'],
    answer: 'Raftan bir eşya seçince adanda yarı saydam olarak görünür. Çimene dokunup ya da sürükleyip yerini seç; beğenirsen "Yerleştir", beğenmezsen "Vazgeç". Yerleştirdiğin eşyaya dokunup taşıyabilir ya da kaldırabilirsin.',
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
    keys: ['şikâyet', 'şikayet', 'engelle', 'taciz', 'rahatsız', 'kötü mesaj'],
    answer: 'Bir bildirimin sohbetinde başkasının mesajının altındaki "Şikâyet et"e basabilirsin; mesaj moderatörlere gider. "Engelle" ile o kişinin mesajlarını bir daha görmezsin. Engellediklerini profilinden geri açabilirsin.',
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

/** Question words that must not pull in a topic on their own. */
const COMMON = new Set(['nasıl', 'neden', 'nered', 'nerey', 'hangi', 'yapıy', 'ediyo']);

/** Best built-in answer for a question, or null when nothing fits. Matches whole phrases and,
 *  for single words, Turkish word stems (first 4+ letters), so "puanlarımı" finds "puan". */
export function matchFaq(question: string): string | null {
  const q = norm(question);
  const words = q.split(' ').filter((w) => w.length >= 3);
  let best: { score: number; answer: string } | null = null;
  for (const f of FAQ) {
    let score = 0;
    for (const k of f.keys) {
      if (k.includes(' ')) {
        if (q.includes(k)) score += k.length * 2;
        continue;
      }
      // single words: a question word must start with the key (or the key with a 4+ letter word)
      if (words.some((w) => w === k || w.startsWith(k) || (w.length >= 6 && k.startsWith(w)))) score += k.length * 2;
      else if (k.length >= 5 && !COMMON.has(k.slice(0, 5)) && words.some((w) => w.startsWith(k.slice(0, 5)))) score += 5;
    }
    if (score > 0 && (!best || score > best.score)) best = { score, answer: f.answer };
  }
  return best ? best.answer : null;
}

/** Shown when nothing matches and the AI is not available. */
export const TOPICS =
  'Şu konularda hemen yardımcı olabilirim: EcoPuan, kirlilik bildirme, ödüller ve QR, World Coins, Dünyam, Gizli Hazine, harita ve yol tarifi, temizlik, Eko-Ulaşım, geri dönüşüm, dil ve şehir ayarları. Sorunu bu kelimelerden biriyle sorabilirsin.';

export const SUGGESTIONS = ['EcoPuan nasıl kazanılır?', 'Kirlilik nasıl bildirilir?', 'Gizli Hazine nedir?', 'World Coins ne işe yarar?'];
