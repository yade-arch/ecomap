-- EcoMap 10: no municipality branding in user-facing data.
-- The reward "partner" is shown on the QR code screen; the pilot area name appears in the admin
-- panel. Both get neutral names. Data update only: nothing is deleted.
update public.rewards set partner = 'Bisiklet kiralama noktası'
where partner ilike '%belediye%' and icon = 'bicycle';

update public.rewards set partner = 'Otopark girişi'
where partner ilike '%belediye%' and icon = 'car';

update public.rewards set partner = 'İş ortağı'
where partner ilike '%belediye%';

update public.municipalities set name = 'Marmaris (pilot test alanı)'
where name ilike '%belediye%';
