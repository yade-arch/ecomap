-- EcoPuan no longer buys goods or services: partner rewards are switched off (not deleted) and
-- replaced by badges with a thank-you code that is worth nothing anywhere.

update public.rewards set active = false where slug in ('bike_rental', 'halk_cafe', 'parking', 'halk_ekmek');

insert into public.rewards (slug, title, subtitle, description, partner, cost, icon, accent, sort_order, valid_minutes, active)
values
  ('cevre_gonullusu', 'Çevre Gönüllüsü', 'Teşekkür belgesi', 'İlk katkıların için çevre gönüllüsü rozeti.', 'EarthCare', 100, 'leaf', '#16A34A', 1, 43200, true),
  ('geri_donusum', 'Geri Dönüşüm Dostu', 'Teşekkür belgesi', 'Temiz bir çevre için emek verenlere rozet.', 'EarthCare', 200, 'recycle', '#0D9488', 2, 43200, true),
  ('deniz_koruyucu', 'Deniz Koruyucusu', 'Teşekkür belgesi', 'Kıyıları ve denizi koruyanlara rozet.', 'EarthCare', 400, 'water', '#2563EB', 3, 43200, true),
  ('doga_kahramani', 'Doğa Kahramanı', 'Teşekkür belgesi', 'Uzun soluklu katkılar için rozet.', 'EarthCare', 800, 'tree', '#D97706', 4, 43200, true)
on conflict (slug) do update set active = true;
