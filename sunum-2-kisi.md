# EarthCare: 2 kişilik kod anlatımı

Her iki kişi de bir kolay ve bir zor konu anlatır. En alttaki **ortak bölümü ikiniz de** çalışın; jüri ne sorarsa ikinizden biri cevaplayabilsin.

| | A kişisi | B kişisi |
|---|---|---|
| Kolay konu | Telefondaki uygulama | Testler ve diğer sunucu fonksiyonları |
| Zor konu | Puan kuralları ve hile önleme | Yapay zekâ ve veri güvenliği |

---

## A kişisi: Uygulama ve puan kuralları

**Dosyalar:** `src/app`, `src/lib/photo.ts`, `src/lib/geo.ts`, `supabase/migrations` (puan kuralları)

**Metin:**
"EarthCare'i React Native, Expo ve TypeScript ile yaptık; tek kodla Android, iOS ve web'de çalışıyor. `src/app` içindeki her dosya bir ekran. Kullanıcı kirliliği uygulamanın kamerasıyla çeker; galeriden yükleme kapalı. Konum o anda eklenir, fotoğraf küçültülüp sunucuya yüklenir.

Puanlar veritabanında hesaplanır, telefon puan veremez. Bildirim ciddiyetine göre 10, 20 ya da 30 EcoPuan kazandırır. Hileye karşı günde 20 bildirim sınırı, aynı yer için 25 metre kontrolü ve temizlik fotoğrafı için en fazla 300 metre kuralı var. Kendi bildirimini temizleyen moderatör onayı bekler."

**Sorular**
- *Galeri neden kapalı?* Eski ya da internetten alınan fotoğrafla puan alınmasın diye.
- *Puan hilesi nasıl önleniyor?* Kurallar sunucuda; uygulama değiştirilse de puan eklenemez.
- *Konum sürekli izleniyor mu?* Hayır, yalnızca uygulama açıkken.

---

## B kişisi: Yapay zekâ, güvenlik ve testler

**Dosyalar:** `supabase/functions`, `supabase/migrations` (satır güvenliği), `supabase/tests`

**Metin:**
"Telefon yapay zekâya doğrudan bağlanmaz; fotoğraf `ecomap-api` sunucu fonksiyonuna gider, gizli anahtar orada kalır. Google Gemini fotoğrafın kirlilik olup olmadığını, türünü, ciddiyetini ve tehlikesini söyler. Cevabı kontrol etmeden kullanmayız. Güven 0,8 ve üstüyse bildirim yayınlanır, 0,5 ile 0,8 arasıysa moderatör bakar, daha düşükse kabul edilmez. Üç model sırayla denenir; hiçbiri çalışmazsa bildirim insan kontrolüne kalır.

Satır güvenliği sayesinde herkes yalnızca yetkili olduğu kayıtları görür. `assistant` soruları cevaplar, `push-notify` bildirim yollar. Kuralları otomatik testlerle deniyoruz."

**Sorular**
- *Yapay zekâ yanılırsa?* Emin değilse moderatöre gider; kullanıcılar şikâyet de edebilir.
- *Kota biterse?* Uygulama çalışır, kontrol insana kalır, asistan hazır cevap verir.
- *Nasıl test ettiniz?* `npm run test:db`; 28 Aralık'ta main kodunda 204 test geçti.

---

## Ortak bölüm: ikiniz de ezberlemeyin, anlayın
**Akış:** fotoğraf → sunucu → Gemini → veritabanı kararı → harita → temizlik → puan.

- *Proje ne işe yarıyor?* Kirliliği kaydetmeye, temizlenmesine ve temizliğin kanıtlanmasına.
- *Neden Supabase?* Giriş, veritabanı ve fotoğraf deposu birlikte geliyor.
- *Eksikler neler?* Daha fazla telefonda ve gerçek kullanıcıyla test gerekiyor.
- *Gelecek?* Belediyelerle pilot, yüz bulanıklaştırma, internetsizken bildirim.
- *Yapay zekâ ile mi yazdınız?* Evet, kod yazarken Claude kullanıldı. Kendi kararlarınızı anlatın; yapmadığınız şeyi yaptım demeyin.

**Çalışma:** Birbirinize karşı tarafın sorularını sorun.
