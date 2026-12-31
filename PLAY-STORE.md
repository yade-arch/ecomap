# EcoMap'i Google Play'e yükleme

## 1. Senin yapman gerekenler (ben yapamam)

1. **Geliştirici hesabı:** https://play.google.com/console → hesap aç, 25 $ tek seferlik ücreti öde, kimlik doğrulamasını tamamla.
   Kişisel hesaplarda Google, yayından önce **en az 12 test kullanıcısıyla 14 gün kapalı test** isteyebilir.
2. **Uygulama oluştur:** Play Console → "Uygulama oluştur" → ad: `EARTHCARE – EcoMap`, dil: Türkçe, tür: Uygulama, Ücretsiz.
3. **AAB dosyasını yükle:** "Test → Kapalı test" (ya da "Dahili test") → yeni sürüm → EAS'ın verdiği `.aab` dosyasını yükle.
   Play App Signing'i kabul et (önerilen). Bizim anahtarımız "yükleme anahtarı" olur.
4. **Gizlilik politikası adresi:** https://ecomap-web-app.netlify.app/gizlilik
   **Hesap silme adresi (Veri güvenliği formu):** https://ecomap-web-app.netlify.app/hesap-silme
5. Aşağıdaki mağaza metinlerini ve formları doldur, ekran görüntülerini yükle, incelemeye gönder.

## 2. Mağaza metinleri

**Uygulama adı (30):** EARTHCARE – EcoMap

**Kısa açıklama (80):** Kirliliği bildir, temizliklere katıl, EcoPuan kazan ve kendi dünyanı temizle.

**Tam açıklama:**

EARTHCARE ile şehrindeki çevre kirliliğini birkaç saniyede bildir, haritada takip et ve temizliğine katıl.

• Fotoğrafla bildir: Kirliliğin fotoğrafını çek, konum otomatik eklensin. Yapay zekâ fotoğrafı kontrol eder.
• Harita: Yakındaki kirlilikleri gör, en yakınına tek dokunuşla git, yol tarifi al.
• Temizliğe katıl: Gönüllülerle buluş, temizlik sonrası fotoğrafı yükle, birlikte puan kazanın.
• EcoPuan ve rozetler: Onaylanan katkılarla EcoPuan kazan, çevre rozetleri topla, 50 puana çay ya da kahve al.
• Dünyam: Kendi uçan adanı kur. World Coins ile ağaç, çiçek, bank, gölet, güneş paneli ve rüzgâr türbini al, istediğin yere yerleştir. Her katkı ve her eşya XP kazandırır; seviye atladıkça adan büyür ve her yeni seviye 30 EcoPuan verir.
• Eko-Ulaşım: Paylaşımlı bisiklete bin, EcoPuan kazan.
• Gizli Hazine: Haritada süreli açılan bonus bölgeleri yakala.
• Asistan: Uygulama ve çevre hakkında sorularına cevap veren yardımcı.
• Koyu / açık mod, 8 dil desteği.

Daha temiz bir şehir için her katkı önemli.

**Kategori:** Eğitim (alternatif: Yaşam Tarzı) · **İletişim e-postası:** itk.high.voltage@gmail.com

## 3. Formlar için cevaplar

- **Reklam içeriyor mu:** Hayır.
- **Hedef kitle:** 13 yaş ve üzeri (13-15, 16-17, 18+). Çocuklara yönelik değil; Aileler Politikası gerekmez.
- **İçerik derecelendirmesi:** Şiddet/cinsellik/kumar yok; kullanıcılar birbirine mesaj atabiliyor ve fotoğraf paylaşabiliyor (kullanıcı etkileşimi: evet).
- **Veri güvenliği (Data safety):**
  - Toplanan: E-posta, ad, kullanıcı kimliği, kesin ve yaklaşık konum, fotoğraflar, uygulama içi mesajlar, uygulama etkileşimleri, kullanıcının yazdığı diğer içerik (profil yazısı, asistan soruları).
  - Reklam kimliği: Kullanılmıyor (AD_ID izni engellendi).
  - Amaç: Uygulama işlevselliği, dolandırıcılık önleme, hesap yönetimi.
  - Paylaşım: Üçüncü taraflarla satış/reklam için paylaşım yok (hizmet sağlayıcılar: Supabase, Google Gemini).
  - Aktarım şifreli: Evet. Kullanıcı silme talep edebilir: Evet (uygulama içinden hesap silme).
- **Uygulama erişimi:** İnceleme için test hesabı gerekir (e-posta + şifre). İnceleme ekibine özel bir test hesabı açıp bilgilerini Play Console'a gir.
- **İzinler:** Kamera (bildirim fotoğrafı; görevlilerin ödül QR kodunu okutması), konum yalnızca uygulama açıkken (bildirim ve harita), bildirimler. Arka plan konumu, mikrofon, galeri/dosya erişimi, tam ekran bildirim, fiziksel aktivite (adım sayma Android’de kapalı), kesin alarm ve reklam kimliği izinleri engellendi.
- **Kullanıcı içeriği (UGC):** Bildirimler ve sohbet mesajları "Şikâyet et" ile moderatörlere gönderilebilir, kullanıcılar "Engelle" ile engellenebilir; moderatörler şikâyetleri Moderasyon ekranında gizler veya kapatır.
- **Hedef SDK:** 36 (app.json → expo-build-properties).
- **Paket adı:** com.earthcare.app

## 4. Gerekli görseller

- Uygulama ikonu 512×512 PNG (assets/images/icon.png'den üretilebilir).
- Öne çıkan görsel 1024×500.
- En az 2 telefon ekran görüntüsü (öneri: Ana ekran, Harita, Dünyam, Başarılarım, Asistan).

## 5. Sonraki güncellemeler

Her yeni sürümde `eas build -p android --profile production` ile yeni AAB derlenir (versionCode otomatik artar) ve Play Console'a yüklenir.
İstersen bir "hizmet hesabı" anahtarı oluşturup `eas submit` ile yüklemeyi otomatikleştirebiliriz.

## 6. Hazır dosyalar (play-store/ klasörü)

| Dosya | Play Console'da nereye |
|---|---|
| `icon-512.png` | Uygulama simgesi (512×512) |
| `feature-1024x500.png` | Öne çıkan görsel |
| `screen-1.png` … `screen-4.png` | Telefon ekran görüntüleri (Ana ekran, Dünyam, Harita, Başarılarım) — 1080×1920 |
| `icon-source.png` | Yeni ikonun orijinali (icon-512 ve uygulama ikonları bundan üretildi) |

**Test hesabı:** İnceleme ekibi için uygulamada yeni bir hesap aç (ör. `playreview+ecomap@...`), şifreyi Play Console → Uygulama erişimi bölümüne yaz. Bu bilgileri bana gönderme.
