# EarthCare: jüriye kod anlatımı

## 30 saniyelik tanıtım

EarthCare, çevre kirliliğini fotoğrafla bildirmeye yarayan bir uygulama. Yapay zekâ fotoğrafı kontrol eder, bildirim haritaya düşer, gönüllüler temizler ve herkes EcoPuan kazanır.

## Kullandığımız teknolojiler

| Parça | Ne | Neden |
|---|---|---|
| Uygulama | React Native + Expo, TypeScript | Tek kodla Android, iOS ve web |
| Sayfalar | Expo Router | `src/app` içindeki her dosya bir ekran |
| Sunucu | Supabase (PostgreSQL, giriş, dosya deposu) | Hazır giriş sistemi ve güvenli veritabanı |
| Sunucu fonksiyonları | Supabase Edge Functions | Gizli anahtarlar telefonda durmaz |
| Yapay zekâ | Google Gemini | Fotoğrafta kirlilik var mı diye bakar |

## Klasörler

- `src/app`: ekranlar (harita, sıralama, profil, bildirim yapma, moderasyon, belediye)
- `src/earthcare`: EcoPuan, rozetler, "Dünyam" adası, yardımcı, telefon bildirimi
- `src/lib`: sunucuyla konuşan kod (`api.ts`), fotoğraf (`photo.ts`), konum (`geo.ts`)
- `supabase/migrations`: veritabanı tabloları ve kuralları (SQL)
- `supabase/functions`: `ecomap-api` (yapay zekâ kontrolü), `push-notify` (telefon bildirimi), `assistant`

## Ana akış: bir bildirim nasıl gider?

1. Fotoğraf **yalnızca kameradan** çekilir, galeri kapalı. Konum o anda alınır (`src/lib/photo.ts`).
2. Fotoğraf küçültülüp kullanıcının kendi klasörüne yüklenir.
3. `ecomap-api` fonksiyonu fotoğrafı Gemini'ye sorar (`supabase/functions/ecomap-api`).
4. Kararı veritabanı verir (`private.decide_report`):
   - güven 0,8 ve üstü: yayınlanır
   - 0,5 ile 0,8 arası: moderatör bakar
   - 0,5'in altı ya da bulanık: "fotoğraf net değil"
   - kirlilik değilse: reddedilir
5. Yayınlanan bildirime puan verilir (düşük 10, orta 20, yüksek 30) ve diğer kullanıcılara haber gider.

Yapay zekâya ulaşılamazsa uygulama durmaz: kullanıcı ciddiyeti kendi seçer, bildirim sonra yeniden kontrol edilir.

## Güvenlik ve hile önleme (jüri büyük ihtimalle sorar)

- **Puanı telefon veremez.** Puan yalnızca veritabanı fonksiyonlarıyla yazılır; uygulama değiştirilse bile puan eklenemez.
- **Satır güvenliği (RLS):** her kullanıcı yalnızca görmeye yetkili olduğu satırları okur.
- **Gizli anahtarlar** (Gemini) sunucudadır, uygulamanın içinde değildir.
- **Sınırlar:** günde 20 bildirim, 60 fotoğraf kontrolü.
- **Aynı yer:** 25 metre içinde açık bildirim varsa uyarı çıkar.
- **Temizlik kanıtı:** sonrası fotoğrafı en fazla 300 metre uzaktan çekilebilir; kendi bildirimini temizleyen moderatör onayı bekler.
- **Aynı fotoğraf iki kez kullanılamaz.**

## Olası sorular

**Neden Supabase?** Veritabanı, giriş ve dosya deposu birlikte geliyor; kuralları doğrudan veritabanında yazabiliyoruz.

**Yapay zekâ yanılırsa?** Emin olmadığı durumda moderatöre gider, kullanıcılar da bildirimi şikâyet edebilir.

**Nasıl test ettiniz?** `npm run test:db` veritabanı kurallarını bellekte çalışan bir PostgreSQL üzerinde dener; `npm run test:world` ada mantığını dener.

**Eksikleri neler?** Her yeni özellik henüz gerçek telefonlarda yeterince denenmedi. Ek fotoğraflar kontrol edilemediği durumda denetimsiz kalabilir. Uygulama şu an Google Play'de iç test aşamasında.

**Yapay zekâ kullanarak mı yazdınız?** Kod yazarken yapay zekâ yardımcısı kullandıysanız açıkça söyleyin ve neyi sizin tasarlayıp karar verdiğinizi anlatın.

## Hazırlık önerisi

Şu üç dosyayı açıp yüksek sesle anlatmayı deneyin: `src/app/(tabs)/ecopuan/contribute.tsx` (bildirim ekranı), `supabase/functions/ecomap-api/index.ts` (yapay zekâ kontrolü), `supabase/migrations/20261110090100_functions.sql` (kurallar ve puanlar). Kural ve puanların bazıları sonraki migration dosyalarında güncellendi.
