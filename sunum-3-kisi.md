# EarthCare: 3 kişilik kod anlatımı

Sıra bir bildirimin yolunu izler: **telefon → sunucu ve yapay zekâ → veritabanı**.

---

## 1. Kişi: Uygulama (telefonda gördüklerimiz)

**Dosyalar:** `src/app`, `src/lib/photo.ts`, `src/lib/geo.ts`, `src/lib/api.ts`, `src/earthcare`

**Konuşma metni:**
"Merhaba, ben uygulamanın telefondaki kısmını anlatacağım. EarthCare'i React Native, Expo ve TypeScript ile yaptık. Tek kodla Android, iOS ve web'de çalışıyor.

`src/app` klasöründeki her dosya bir ekran: harita, sıralama, profil, bildirim yapma, moderasyon ve belediye ekranı. Ekranlar arası geçişi Expo Router yapıyor.

Kullanıcı kirlilik görünce fotoğrafı uygulamanın kamerasıyla çeker. Sahte bildirimi önlemek için galeriden fotoğraf yüklenemez. Konum o anda eklenir ve fotoğraf küçültülerek sunucuya yüklenir.

`src/earthcare` klasöründe puanlar, rozetler, yardımcı ve 'Dünyam' adası var. Katkı yaptıkça ada büyüyor. Uygulama 8 dili destekliyor.

Şimdi fotoğrafın sunucuda nasıl kontrol edildiğini arkadaşım anlatacak."

**Jüri sorarsa**
- *Neden React Native?* Tek kodla üç platform.
- *Galeri neden kapalı?* Eski ya da internetten alınmış fotoğrafla puan alınmasın diye.
- *Konum sürekli izleniyor mu?* Hayır, yalnızca uygulama açıkken.

---

## 2. Kişi: Sunucu fonksiyonları ve yapay zekâ

**Dosyalar:** `supabase/functions/ecomap-api` (`index.ts`, `gemini.ts`, `ai.ts`), `assistant`, `push-notify`

**Konuşma metni:**
"Ben yapay zekâ kısmını anlatacağım. Telefon Gemini'ye doğrudan bağlanmaz. Fotoğrafı sunucudaki `ecomap-api` fonksiyonuna gönderir. Böylece gizli anahtar telefonda durmaz.

Fonksiyon Google Gemini'ye şunları sorar: Bu kirlilik mi? Hangi tür? Ne kadar ciddi? Temizlemek tehlikeli mi? Cevabı olduğu gibi kabul etmeyiz; `ai.ts` her alanın türünü ve sınırlarını kontrol eder. Fotoğrafın içindeki yazılar da komut sayılmaz.

Üç Gemini modeli sırayla denenir. Biri cevap vermezse diğerine geçilir. Hiçbiri cevap vermezse uygulama durmaz, bildirim insan kontrolüne kalır.

Temizlikte de 'önce' ve 'sonra' fotoğrafları karşılaştırılır. Ayrıca `assistant` soruları cevaplar, `push-notify` telefona bildirim yollar.

Son kararı kimin verdiğini arkadaşım anlatacak."

**Jüri sorarsa**
- *Yapay zekâ yanılırsa?* Emin değilse moderatöre gider.
- *Kota biterse?* Raporlar incelemeye düşer, asistan hazır cevaplara geçer.
- *Başka model kullanılabilir mi?* Evet, `ai.ts` ortak bir arayüz tanımlıyor.

---

## 3. Kişi: Veritabanı, puanlar ve güvenlik

**Dosyalar:** `supabase/migrations`, `supabase/tests/points.test.mjs`

**Konuşma metni:**
"Ben veritabanını ve güvenliği anlatacağım. Supabase üzerinde PostgreSQL kullanıyoruz.

Kararı yapay zekâ değil, veritabanındaki kurallar verir. Güven 0,8 ve üstüyse bildirim yayınlanır. 0,5 ile 0,8 arasıysa moderatör bakar. Daha düşükse kullanıcıdan net fotoğraf istenir.

Puanı telefon veremez; puanlar yalnızca veritabanı fonksiyonlarıyla yazılır. Satır güvenliği sayesinde herkes yalnızca yetkili olduğu kayıtları görür.

Hileye karşı sınırlar var: günde 20 bildirim, aynı yerde 25 metre kontrolü, temizlik fotoğrafı için en fazla 300 metre ve aynı fotoğrafın iki kez kullanılamaması.

Bu kuralları otomatik testlerle deniyoruz."

**Jüri sorarsa**
- *Uygulama değiştirilirse puan eklenebilir mi?* Hayır, kurallar sunucuda.
- *Nasıl test ettiniz?* `npm run test:db`; 28 Aralık'ta main kodunda 204 test geçti.
- *Eksikler?* Daha fazla gerçek telefon ve kullanıcı testi gerekiyor.

---

## Üçünüz de bilin
- **Tanıtım:** "Kirliliği fotoğrafla bildir, yapay zekâ kontrol etsin, gönüllüler temizlesin, herkes EcoPuan kazansın."
- **"Yapay zekâ ile mi yazdınız?"** Evet deyin: kod yazarken Claude kullanıldı. Sonra her biriniz kendi yaptığı ve karar verdiği şeyi anlatsın. Yapmadığınız bir şeyi yaptım demeyin.
