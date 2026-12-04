# EcoMap'i Google Play'e yükleme

## 1. Senin yapman gerekenler (ben yapamam)

1. **Geliştirici hesabı:** https://play.google.com/console → hesap aç, 25 $ tek seferlik ücreti öde, kimlik doğrulamasını tamamla.
   Kişisel hesaplarda Google, yayından önce **en az 12 test kullanıcısıyla 14 gün kapalı test** isteyebilir.
2. **Uygulama oluştur:** Play Console → "Uygulama oluştur" → ad: `EARTHCARE – EcoMap`, dil: Türkçe, tür: Uygulama, Ücretsiz.
3. **AAB dosyasını yükle:** "Test → Kapalı test" (ya da "Dahili test") → yeni sürüm → EAS'ın verdiği `.aab` dosyasını yükle.
   Play App Signing'i kabul et (önerilen). Bizim anahtarımız "yükleme anahtarı" olur.
4. **Gizlilik politikası adresi:** https://ecomap-web-app.netlify.app/privacy.html
5. Aşağıdaki mağaza metinlerini ve formları doldur, ekran görüntülerini yükle, incelemeye gönder.

## 2. Mağaza metinleri

**Uygulama adı (30):** EARTHCARE – EcoMap

**Kısa açıklama (80):** Kirliliği bildir, temizliklere katıl, EcoPuan kazan ve kendi dünyanı temizle.

**Tam açıklama:**

EARTHCARE ile şehrindeki çevre kirliliğini birkaç saniyede bildir, haritada takip et ve temizliğine katıl.

• Fotoğrafla bildir: Kirliliğin fotoğrafını çek, konum otomatik eklensin. Yapay zekâ fotoğrafı kontrol eder.
• Harita: Yakındaki kirlilikleri gör, en yakınına tek dokunuşla git, yürüyüş tarifi al.
• Temizliğe katıl: Gönüllülerle buluş, temizlik sonrası fotoğrafı yükle, birlikte puan kazanın.
• EcoPuan ve ödüller: Onaylanan katkılarla EcoPuan kazan, anlaşmalı noktalarda QR kodla kullan.
• Dünyam: Katkıların, kendi 3D adanı kirli bir dünyadan sağlıklı bir ekosisteme dönüştürür. World Coins ile yunus, yelkenli, çam korusu gibi eşyalar ekle.
• Eko-Ulaşım: Yürü ya da bisiklete bin, günlük hedefleri tamamla.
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
  - Toplanan: E-posta, ad, kullanıcı kimliği, kesin konum, fotoğraflar, uygulama içi mesajlar, fiziksel aktivite (adım), uygulama etkileşimleri.
  - Amaç: Uygulama işlevselliği, dolandırıcılık önleme, hesap yönetimi.
  - Paylaşım: Üçüncü taraflarla satış/reklam için paylaşım yok (hizmet sağlayıcılar: Supabase, Google Gemini).
  - Aktarım şifreli: Evet. Kullanıcı silme talep edebilir: Evet (uygulama içinden hesap silme).
- **Uygulama erişimi:** İnceleme için test hesabı gerekir (e-posta + şifre). İnceleme ekibine özel bir test hesabı açıp bilgilerini Play Console'a gir.
- **İzinler:** Kamera (bildirim fotoğrafı), konum (bildirim ve harita), fiziksel aktivite (Eko-Ulaşım adımları), bildirimler.

## 4. Gerekli görseller

- Uygulama ikonu 512×512 PNG (assets/images/icon.png'den üretilebilir).
- Öne çıkan görsel 1024×500.
- En az 2 telefon ekran görüntüsü (öneri: Ana ekran, Harita, Dünyam, EcoRewards, Asistan).

## 5. Sonraki güncellemeler

Her yeni sürümde `eas build -p android --profile production` ile yeni AAB derlenir (versionCode otomatik artar) ve Play Console'a yüklenir.
İstersen bir "hizmet hesabı" anahtarı oluşturup `eas submit` ile yüklemeyi otomatikleştirebiliriz.

## 6. Hazır dosyalar (play-store/ klasörü)

| Dosya | Play Console'da nereye |
|---|---|
| `icon-512.png` | Uygulama simgesi (512×512) |
| `feature-1024x500.png` | Öne çıkan görsel |
| `screen-1.png` … `screen-5.png` | Telefon ekran görüntüleri (Ana ekran, Dünyam, Harita, EcoRewards, Dünyanı Geliştir) — 1082×1922 |

**Test hesabı:** İnceleme ekibi için uygulamada yeni bir hesap aç (ör. `playreview+ecomap@...`), şifreyi Play Console → Uygulama erişimi bölümüne yaz. Bu bilgileri bana gönderme.
