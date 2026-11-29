# EcoMap — Kod Açıklaması (dosya dosya)

Bu belge projedeki her dosyanın **ne işe yaradığını** ve **nasıl çalıştığını** sade bir dille anlatır.
Önce genel resim, sonra klasör klasör dosyalar. Sonda jüri için "en önemli 10 kavram" var.

---

## 0. Genel resim — 3 katman

```
Telefon / Tarayıcı (React Native + Expo)      ← ekranlar, butonlar, kamera, GPS, adım sayar
        │  internet (HTTPS + WebSocket)
Supabase (bulut)                               ← kullanıcı girişi, veritabanı, dosya deposu, canlı güncelleme
        │
PostgreSQL veritabanı                          ← tablolar + KURALLAR (RLS) + puan hesaplayan fonksiyonlar (RPC)
```

- **Uygulama hiçbir zaman puanı kendisi yazmaz.** Puanla ilgili her şey veritabanındaki fonksiyonlarda hesaplanır. Telefon sadece "şunu yapmak istiyorum" der; veritabanı "yetkin var mı, kurallara uyuyor mu" diye kontrol eder.
- **RLS (Row Level Security / satır güvenliği):** Her tablonun "kim hangi satırı görebilir" kuralı vardır. Örn. vatandaş sadece kendi puan geçmişini görür.
- **RPC:** Uygulamanın çağırdığı veritabanı fonksiyonu (ör. `muni_adjust_points`). `SECURITY DEFINER` = fonksiyon yetkili kullanıcı olarak çalışır ama **içinde önce çağıranın yetkisini kontrol eder**; yetkisi yoksa `42501` hatası verir, uygulamaya **403 Forbidden** olarak döner.
- **Realtime:** Veritabanında bir satır değişince Supabase bunu açık olan telefonlara anında iletir (WebSocket). Böylece sayfa yenilemeden puan güncellenir.

---

## 1. `supabase/` — Veritabanı ve sunucu

Migration = veritabanını adım adım kuran SQL dosyaları. Sırayla çalışır (dosya adındaki tarih sırası).

### `migrations/20261110090000_schema.sql` — Tablolar (temel)
- `profiles`: kullanıcı profili (ad, şehir, **total_points** = toplam puan, rapor/temizlik sayısı).
- `user_roles` (gözlemci/aktivist), `staff_roles` (moderatör/admin), `user_bans` (engellenenler).
- `municipalities` (belediyeler), `municipal_users` (belediye personeli).
- `pollution_reports`: kirlilik bildirimleri (konum, fotoğraf, yapay zekâ sonucu, şiddet, durum).
- `pollution_photos`, `cleanup_participants`, `cleanup_submissions`: fotoğraflar ve temizlikler.
- `points_transactions`: **puan defteri.** Her puan hareketi bir satırdır; silinmez. Toplam puan bu defterden hesaplanır.
- `report_chat_rooms`, `chat_messages`, `notifications`, `moderation_logs`, `content_reports`.
- En sonda tüm tablolarda RLS açılır (kural yazılana kadar kimse hiçbir şey göremez).

### `migrations/20261110090100_functions.sql` — İş mantığı
- Yardımcılar: `config_num` (ayar okur), `distance_m` (iki konum arası metre), `is_admin`, `is_moderator`…
- `handle_new_user`: yeni kayıt olunca otomatik profil açar.
- `award_points` + `apply_points_transaction` (trigger): deftere satır eklenince profildeki toplam puanı günceller.
- `submit_report`, `submit_cleanup`, `moderate_report`, `moderate_cleanup`: bildirim/temizlik akışları ve puan verme.
- `reverse_report_reward`: bildirim reddedilirse verilen puanı geri alır.

### `migrations/20261110090200_security.sql` — Kim ne yapabilir
- Önce herkesin tüm yetkisi alınır, sonra tek tek izin verilir (GRANT) ve satır kuralları (POLICY) yazılır.
- Örn. profilde sadece ad/şehir gibi alanlar güncellenebilir; **puan alanı uygulamadan asla değiştirilemez.**

### `migrations/20261110090300_storage_realtime_config.sql`
- Fotoğraf depoları (avatars, report-photos, cleanup-photos): herkes kendi klasörüne yükler.
- Realtime yayını ve varsayılan ayarlar (puan miktarları, limitler).

### `migrations/20261112120000_earthcare_municipal_workflow.sql`
- Belediye iş akışı: departmanlar, takip kodu (MRM-1001), durumlar (kabul, atandı, çözüldü, doğrulandı).
- `muni_update`, `muni_resolve`, `muni_verify`, `muni_stats`. Marmaris pilot alanı.

### `migrations/20261125090000_earthcare_points_enums.sql`
- Defter türlerine `municipal_adjustment`, `municipal_set`, `reward_redeem` eklenir (ayrı dosya çünkü Postgres yeni türü aynı işlemde kullanamaz).

### `migrations/20261125090100_earthcare_points.sql` — EcoPuan yönetimi
- `is_points_admin()`: belediye yöneticisi mi? (`municipal_users.role = 'manager'` veya platform admini).
- `points_audit_log`: yöneticinin her puan değişikliği (kim, kime, önceki, değişim, yeni, neden, zaman). **Trigger ile silinemez/değiştirilemez.**
- `muni_adjust_points`: puan ekle/düş/ata. Satırı kilitler (`FOR UPDATE`, iki yönetici aynı anda değiştirirse çakışmaz), bakiye 0'ın altına inemez, yönetici kendi puanını değiştiremez, neden zorunlu.
- `rewards` (ödüller) ve `reward_redemptions` (QR kodlar). `redeem_reward`: puan harcar, `EC-XXXX-XXXX` kodu üretir. `muni_use_redemption`: kasada kodu "kullanıldı" yapar.
- `get_my_earthcare_summary`: ana sayfa istatistikleri. Realtime yayınına puan tabloları eklenir.

### `migrations/20261126090000_mystery_eco_enums.sql`
- Defter türlerine `mystery_bonus`, `eco_walk`, `eco_bike` eklenir.

### `migrations/20261126090100_mystery_drops_eco_mobility.sql`
- **Gizli Hazine:** `mystery_drops` tablosu (merkez, yarıçap, çarpan veya sabit bonus, süre).
  - `apply_mystery_bonus` trigger: deftere bildirim/temizlik ödülü yazılınca, **katkının yapıldığı anda** o konum aktif bir bölgenin içindeyse otomatik bonus satırı ekler. Ödül iptal edilirse bonus da iptal edilir.
  - `muni_create_mystery_drop`, `muni_end_mystery_drop`: sadece yönetici. Açılınca o şehirdeki herkese bildirim.
- **Eko-Ulaşım:** `eco_mobility_logs` (günlük adım/bisiklet), `bike_rides` (sürüşler).
  - `sync_walk_steps`: telefonun gönderdiği adımı alır; zamana göre imkânsız artışı kırpar; 3.000 adım = 20 EC; günlük 100 EC sınırı.
  - `start_bike_ride` / `finish_bike_ride`: süre **sunucu saatinden**; mesafe 35 km/s'yi aşamaz; 15 dk veya 3 km = 30 EC; günlük 120 EC; 1 dk altı sayılmaz.
  - `record_municipal_bike_ride`: gerçek kiralama sistemi bağlanınca kullanacağı fonksiyon (uygulama çağıramaz).
- **Fotoğraf doğrulama:** `photo_captures` tablosu + `record_photo_capture`: fotoğrafın çekim GPS'i ve sunucu zamanı.

### `seed.sql` — Sadece yerel test verisi
1 yönetici + 3 vatandaş test hesabı. **Canlıya gönderilmez.**

### `tests/points.test.mjs` — Otomatik testler (`npm run test:db`)
Bellekte geçici bir Postgres (PGlite) açar, tüm migration'ları çalıştırır ve 75 kuralı dener: vatandaşın 403 alması, puanın eksiye düşmemesi, audit log'un silinememesi, bonus hesabı, adım/bisiklet limitleri, hız sınırı…

### `functions/ecomap-api/` (`index.ts`, `ai.ts`, `gemini.ts`)
Supabase Edge Function (sunucu kodu). Bildirim/temizlik fotoğrafını **Google Gemini** yapay zekâsına gönderir: "kirlilik var mı, ne tür, ne kadar ciddi?" ya da "temizlenmiş mi?". Sonuca göre `submit_report` / `submit_cleanup` çağrılır. API anahtarı sunucuda gizli durur.

---

## 2. `src/app/` — Ekranlar (Expo Router: dosya = sayfa)

| Dosya | Ne yapar |
|---|---|
| `_layout.tsx` | Kök düzen. Dil, giriş, canlı EcoPuan sağlayıcısı, Gizli Hazine bildirim izleyicisi ve adım sayar burada başlar; tüm sayfaları tanımlar. |
| `index.tsx` | Açılışta haritaya yönlendirir. |
| `explore.tsx` | Şablondan kalan boş sayfa. |
| `(tabs)/_layout.tsx` | Alt çubuk: Harita · Sıralama · EcoPuan · Profil. |
| `(tabs)/map.tsx` | Ana harita: bildirimler, filtreler, "en yakın kirliliği bul", canlı puan rozeti, Gizli Hazine bölgeleri ve geri sayım şeridi, yeni bildirim butonu. |
| `(tabs)/leaderboard.tsx` | Puan sıralaması (şehre göre). |
| `(tabs)/profile.tsx` | Profil, roller, dil, bildirimler, panel bağlantıları, hesap silme. |
| `(tabs)/ecopuan/_layout.tsx` | EcoPuan sekmesinin kendi sayfa yığını (alt çubuk hep görünür). |
| `(tabs)/ecopuan/index.tsx` | EcoPuan ana sayfası (kodu `earthcare/screens/home.tsx`'te). |
| `(tabs)/ecopuan/contribute.tsx` | Katkı Sağla: öncesi/sonrası **kamera** fotoğrafı → bildirim + temizlik gönderimi. |
| `(tabs)/ecopuan/rewards.tsx` | Ödül listesi, "QR Kod Oluştur", kullanıma hazır kodlar. |
| `(tabs)/ecopuan/redeem/[id].tsx` | QR kod ekranı; kasada kullanılınca canlı "kullanıldı" olur. |
| `(tabs)/ecopuan/history.tsx` | Salt okunur puan geçmişi, rozetler, belediye işlemleri. |
| `(tabs)/ecopuan/mobility.tsx` | Eko-Ulaşım: adım/km/CO₂, ilerleme çubuğu, izin kartı; bisiklet başlat/bitir. |
| `auth/sign-in.tsx`, `auth/sign-up.tsx` | Giriş ve kayıt. |
| `report/new.tsx` | Yeni bildirim: kamera, konum, kategori, yapay zekâ sonucu. |
| `report/[id].tsx` | Bildirim detayı: fotoğraflar, temizliğe katıl, temizlik fotoğrafı gönder, sohbet, belediye bölümü. |
| `moderation.tsx` | Moderatör kuyruğu: şüpheli bildirim/temizlik onay-red. |
| `municipality.tsx` | Belediye Paneli: **İhbar Yönetimi** · **Vatandaş Puan Yönetimi** · **Gizli Hazine** sekmeleri. |
| `points/[userId].tsx` | Telefonda tek vatandaşın puan düzenleyicisi + işlem kaydı. |
| `notifications.tsx` | Bildirim listesi (tür başına Türkçe/İngilizce metin). |

---

## 3. `src/earthcare/` — EcoPuan modülü

| Dosya | Ne yapar |
|---|---|
| `api.ts` | EcoPuan veritabanı çağrıları: özet, defter, ödüller, QR, vatandaş listesi, puan değiştirme, audit log. Hata kodlarını taşır (403 dahil). |
| `types.ts` | Veri türleri (defter satırı, audit satırı, ödül, kod…). |
| `points-context.tsx` | **Canlı bakiye.** Açılışta bir kez okur, sonra Realtime ile profil/defter/audit değişikliklerini dinler. Tüm ekranlar aynı sayıyı görür. Sunucu cevap verene kadar profil verisini gösterir. |
| `use-admin-live.ts` | Yönetici için canlı vatandaş listesi ve canlı audit log. |
| `use-rewards.ts` | Ödül kataloğunu yükler. |
| `mystery.ts` | Gizli Hazine verisi: aktif bölgeler (canlı), etiket ("2x"), kalan süre ("23s 45d"). |
| `drop-alerts.tsx` | Yeni bölge açılınca, telefonun son konumu bölgeye ≤3 km ise **yerel bildirim** gönderir. Konum iznini kendisi istemez. |
| `walk.ts` | Adım sayar. iOS: günün toplamını telefondan okur. Android: uygulama açıkken sayar, günlük saklar. Her dakika sunucuya gönderir. |
| `bike.ts` | Bisiklet sürüşü: başlat/bitir/iptal, sürüş sırasında GPS mesafesi (50 m'den kötü ölçümleri atar). |
| `strings.ts` | Türkçe hata mesajları, işlem adları, tarih biçimleri. |
| `theme.ts` | Renkler (EcoMap temasından), gölgeler, sayı biçimi (1.250). |
| `screens/home.tsx` | EcoPuan ana sayfası: banner, bakiye kartı, istatistikler, Eko-Ulaşım kartı, ödüller. |
| `components/ui.tsx` | Ortak parçalar: yeşil başlık + menü, bakiye kartı (değişince renk yanıp söner), butonlar, ödül simgeleri, "Canlı" rozeti. |
| `components/logos.tsx` | SVG logolar (yaprak, İTK, Marmaris Belediyesi). Web'de çakışmasın diye her SVG'ye benzersiz kimlik verir. |
| `components/scenes.tsx` | Koy ve park illüstrasyonları (fotoğraf yerine SVG). |
| `components/admin.tsx` | Vatandaş satırı, **puan düzenleyici** (ekle/düş/ata, hazır nedenler, önizleme), audit listesi, 403 ekranı. |
| `components/points-admin-panel.tsx` | Vatandaş Puan Yönetimi paneli (geniş ekranda iki sütun) + ödül kodu doğrulama. |
| `components/mystery-admin-panel.tsx` | Gizli Hazine oluşturma: haritadan konum, yarıçap, çarpan/bonus, süre, aktif/geçmiş liste, erken sonlandırma. |

---

## 4. Diğer klasörler

| Dosya | Ne yapar |
|---|---|
| `lib/supabase.ts` | Supabase bağlantısı; oturumu telefonda saklar. |
| `lib/config.ts` | Supabase adresi ve herkese açık anahtar (gizli değildir), fotoğraf boyutu, şehir listesi. |
| `lib/api.ts` | Orijinal EcoMap çağrıları (bildirimler, sohbet, profil, belediye). |
| `lib/photo.ts` | **Sadece kamera** açar, çekim anı GPS'ini alır, fotoğrafı küçültüp yükler, sonra `record_photo_capture` ile konum+zaman kaydeder. |
| `lib/geo.ts` | Konum izni/okuma, iki nokta arası mesafe, adres bulma. |
| `lib/errors.ts` | Sunucu hata kodlarını ekrandaki mesajlara çevirir. |
| `lib/types.ts`, `lib/categories.ts`, `lib/base64.ts` | Veri türleri, kirlilik kategorileri, dosya dönüştürme. |
| `providers/auth.tsx` | Giriş durumu, profil ve yetkiler (`get_my_access`: admin mi, belediye yöneticisi mi…). |
| `map/PollutionMap.tsx` | Telefonda harita: WebView içinde Leaflet + OpenStreetMap (Google anahtarı gerekmez). İşaretler, kullanıcı konumu, **Gizli Hazine daireleri**, dokunulan konumu bildirme. |
| `map/PollutionMap.web.tsx` | Aynı harita, web sürümü (iframe). |
| `map/types.ts` | Harita veri türleri (işaret, odak, bölge). |
| `municipal/MuniSection.tsx` | Bildirim detayındaki belediye bölümü: zaman çizelgesi, kabul/atama/çözüm/doğrulama butonları. |
| `municipal/CaptureProof.tsx` | Personele "Fotoğraf doğrulaması": çekim konumu, bildirime uzaklık (300 m üstü uyarı), sunucu zamanı. |
| `i18n/` | Çok dilli metinler (tr, en, de, fr, es). |
| `ui/theme.ts`, `ui/components.tsx` | EcoMap renkleri ve ortak butonlar/kartlar. |
| `hooks/`, `components/`, `global.css` | Expo şablonundan kalan yardımcılar. |

### Kök dosyalar
- `app.json`: uygulama adı, paket kimliği (`com.ecomap.app`), ikonlar, **izin metinleri**, engellenen izinler.
- `eas.json`: bulutta derleme profilleri (geliştirme, test APK, mağaza).
- `locales/tr.json`, `en.json`: iOS izin metinlerinin Türkçe/İngilizce hâli.
- `package.json`: kullanılan kütüphaneler ve komutlar.

---

## 5. Jüri için en önemli 10 kavram

1. **Puan neden telefonda hesaplanmıyor?** Telefon değiştirilebilir; sunucu değiştirilemez. Bu yüzden tüm puan kuralları veritabanı fonksiyonlarında.
2. **Defter (ledger) mantığı:** Puan bir sayı olarak "üzerine yazılmaz"; her hareket ayrı satır. Toplam = satırların toplamı. Geçmiş hiç kaybolmaz.
3. **RLS:** Vatandaş başkasının puan geçmişini **sorgu yazsa bile** göremez; kural veritabanında.
4. **403:** Yetkisiz kişi yönetici fonksiyonunu çağırırsa veritabanı reddeder; arayüzde buton gizlemek tek başına güvenlik değildir.
5. **Audit log:** Her yönetici işlemi kim/ne zaman/neden ile yazılır; trigger silmeyi engeller.
6. **Satır kilidi (`FOR UPDATE`):** İki yönetici aynı anda puan değiştirirse işlemler sırayla uygulanır, kayıp olmaz.
7. **Realtime:** Veritabanı değişikliği WebSocket ile anında ekrana gelir.
8. **Trigger ile bonus:** Gizli Hazine bonusu ayrı bir koda gerek kalmadan, ödül deftere yazıldığı an otomatik eklenir.
9. **Hile korumaları:** sadece kamera + GPS + sunucu zamanı; adımda zamana göre üst sınır; bisiklette hız sınırı; günlük limitler.
10. **Test:** 75 otomatik test kuralların gerçekten çalıştığını kanıtlar (`npm run test:db`).
