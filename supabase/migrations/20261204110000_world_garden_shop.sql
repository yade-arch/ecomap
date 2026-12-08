-- EcoMap 11a: My World's garden shop. The 3D bay is gone: the world is now an island the user
-- furnishes, so the catalogue becomes nine cheap garden objects (World Coins only). Items of the
-- old shop are switched off and whatever was paid for them goes back to the wallet.

alter table public.world_shop_items drop constraint if exists world_shop_items_max_quantity_check;
alter table public.world_shop_items add constraint world_shop_items_max_quantity_check check (max_quantity between 1 and 99);

insert into public.world_shop_items (id, category, name, description, price, max_quantity, sort) values
  ('pine_grove', 'coast', 'Çam ağacı', 'Adana dikebileceğin küçük bir çam.', 5, 60, 10),
  ('coastal_plants', 'coast', 'Çiçek öbeği', 'Pembe çiçekli bir çalı.', 5, 60, 20),
  ('rocky_shore', 'coast', 'Kaya', 'Yosunlu bir kaya kümesi.', 5, 40, 30),
  ('garden_bench', 'decor', 'Bank', 'Dinlenmek için ahşap bir bank.', 10, 30, 40),
  ('street_lamp', 'decor', 'Fener', 'Akşamları sıcak ışık veren bir fener.', 10, 30, 50),
  ('garden_pond', 'coast', 'Gölet', 'Taşlarla çevrili, berrak bir gölet.', 20, 10, 60),
  ('small_pier', 'coast', 'Ahşap köprü', 'Korkuluklu küçük bir ahşap köprü.', 25, 8, 70),
  ('solar_panel', 'decor', 'Güneş paneli', 'Adana temiz enerji üreten bir panel.', 30, 20, 80),
  ('wind_turbine', 'decor', 'Rüzgâr türbini', 'Rüzgârdan elektrik üreten bir türbin.', 40, 10, 90)
on conflict (id) do update set
  category = excluded.category, name = excluded.name, description = excluded.description,
  price = excluded.price, max_quantity = excluded.max_quantity, sort = excluded.sort, active = true;

update public.world_shop_items set active = false
where id not in ('pine_grove', 'coastal_plants', 'rocky_shore', 'garden_bench', 'street_lamp',
                 'garden_pond', 'small_pier', 'solar_panel', 'wind_turbine');

-- Refund the retired items (once: the owned row goes away with the refund; the history stays).
do $$
declare
  t record;
  v_paid integer;
begin
  for t in
    select u.user_id, u.item_id from public.user_world_items u
    join public.world_shop_items i on i.id = u.item_id
    where not i.active
  loop
    select coalesce(-sum(c.amount), 0)::int into v_paid
    from public.world_coin_transactions c
    where c.user_id = t.user_id and c.item_id = t.item_id and c.kind = 'purchase';
    if v_paid > 0 then
      perform private.world_wallet_add(t.user_id, v_paid, 'purchase', null, t.item_id, 'Mağaza yenilendi: eski nesne iadesi');
    end if;
    delete from public.user_world_items u where u.user_id = t.user_id and u.item_id = t.item_id;
  end loop;
end $$;

update public.user_worlds set sky_theme = 'day' where sky_theme <> 'day';
