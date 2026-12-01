// My World shop catalogue (display side). The database (world_shop_items) is the source of truth
// for prices and limits; this mirror gives each item its icon and lets the shop render offline.
// tests/world-model.test.mjs checks that it matches the migration exactly.

export type ItemCategory = 'sea' | 'coast' | 'decor';
export type SkyTheme = 'day' | 'sunset' | 'morning';

export type ItemId =
  | 'seagrass_meadow'
  | 'fish_school'
  | 'sea_plants'
  | 'reef_habitat'
  | 'rock_formation'
  | 'dolphins'
  | 'pine_grove'
  | 'coastal_plants'
  | 'small_pier'
  | 'rocky_shore'
  | 'seagulls'
  | 'sailboat'
  | 'small_boat'
  | 'sky_sunset'
  | 'sky_morning';

export interface CatalogItem {
  id: ItemId;
  category: ItemCategory;
  name: string;
  description: string;
  price: number;
  max: number;
  /** MaterialCommunityIcons name */
  icon: string;
  tint: string;
}

export const CATEGORY_LABELS: Record<ItemCategory, string> = {
  sea: 'Deniz ve Ekosistem',
  coast: 'Kıyı ve Doğa',
  decor: 'Dünya Dekorasyonları',
};

export const CATALOG: CatalogItem[] = [
  { id: 'seagrass_meadow', category: 'sea', name: 'Deniz çayırı alanı', description: 'Koyuna yeni bir Posidonia çayırı ekler; balıklara yuva olur.', price: 60, max: 3, icon: 'grass', tint: '#2f855a' },
  { id: 'fish_school', category: 'sea', name: 'Balık sürüsü', description: 'Koyda yüzen rengârenk yeni bir balık sürüsü.', price: 80, max: 3, icon: 'fish', tint: '#0284c7' },
  { id: 'sea_plants', category: 'sea', name: 'Su altı bitkileri', description: 'Akıntıyla salınan yosunlar ve deniz bitkileri.', price: 70, max: 2, icon: 'sprout', tint: '#4d7c0f' },
  { id: 'reef_habitat', category: 'sea', name: 'Deniz tabanı yaşam alanı', description: 'Süngerler, deniz yıldızları ve kestaneleriyle canlı bir dip.', price: 120, max: 2, icon: 'star-four-points', tint: '#ea580c' },
  { id: 'rock_formation', category: 'sea', name: 'Doğal kaya oluşumu', description: 'Denizden yükselen, canlılara sığınak olan kayalar.', price: 90, max: 2, icon: 'terrain', tint: '#78716c' },
  { id: 'dolphins', category: 'sea', name: 'Yunus ailesi', description: 'Açıkta zıplayarak yüzen üç yunus.', price: 250, max: 1, icon: 'dolphin', tint: '#0369a1' },
  { id: 'pine_grove', category: 'coast', name: 'Çam korusu', description: 'Tepelere yeni kızılçamlar diker.', price: 70, max: 3, icon: 'pine-tree', tint: '#166534' },
  { id: 'coastal_plants', category: 'coast', name: 'Kıyı bitkileri', description: 'Zakkum ve lavantalar kıyıyı renklendirir.', price: 40, max: 3, icon: 'flower', tint: '#db2777' },
  { id: 'small_pier', category: 'coast', name: 'Küçük iskele', description: 'Karşı kıyıya ahşap bir iskele ve kayığı.', price: 120, max: 1, icon: 'bridge', tint: '#92400e' },
  { id: 'rocky_shore', category: 'coast', name: 'Kayalık sahil', description: 'Doğal kaya kümeleriyle sahil dekorasyonu.', price: 60, max: 2, icon: 'image-filter-hdr', tint: '#57534e' },
  { id: 'seagulls', category: 'coast', name: 'Martı sürüsü', description: 'Koyun üstünde süzülen yeni martılar.', price: 50, max: 2, icon: 'bird', tint: '#475569' },
  { id: 'sailboat', category: 'decor', name: 'Yelkenli', description: 'Koyda rüzgârla süzülen bir yelkenli.', price: 150, max: 3, icon: 'sail-boat', tint: '#1d4ed8' },
  { id: 'small_boat', category: 'decor', name: 'Küçük tekne', description: 'Dalgalarla hafifçe sallanan bir balıkçı teknesi.', price: 90, max: 3, icon: 'rowing', tint: '#0e7490' },
  { id: 'sky_sunset', category: 'decor', name: 'Gün batımı gökyüzü', description: 'Dünyanı turuncu-pembe bir gün batımıyla aydınlat.', price: 200, max: 1, icon: 'weather-sunset', tint: '#e11d48' },
  { id: 'sky_morning', category: 'decor', name: 'Altın sabah ışığı', description: 'Yumuşak, altın renkli bir sabah ışıklandırması.', price: 160, max: 1, icon: 'weather-sunset-up', tint: '#d97706' },
];

export const CATALOG_BY_ID = Object.fromEntries(CATALOG.map((i) => [i.id, i])) as Record<ItemId, CatalogItem>;

export const SKY_FOR_ITEM: Partial<Record<ItemId, SkyTheme>> = { sky_sunset: 'sunset', sky_morning: 'morning' };

export type OwnedItems = Partial<Record<ItemId, number>>;

/** How many of an item to draw (never more than its limit, never negative). */
export function ownedCount(items: OwnedItems, id: ItemId): number {
  const n = Math.floor(Number(items[id] ?? 0));
  return Math.max(0, Math.min(CATALOG_BY_ID[id]?.max ?? 0, Number.isFinite(n) ? n : 0));
}

/** Shop error codes from the server -> what the user reads. */
export function shopErrorText(message: string): string {
  if (message.includes('insufficient_world_coins')) return 'Bunun için yeterli World Coins yok. Onaylanan her katkı World Coins kazandırır.';
  if (message.includes('item_limit_reached')) return 'Bu nesneden alabileceğin en fazla sayıya ulaştın.';
  if (message.includes('not_authenticated')) return 'Satın almak için giriş yap.';
  if (message.includes('theme_not_owned')) return 'Bu gökyüzünü kullanmak için önce satın al.';
  if (message.includes('item_not_found')) return 'Bu nesne artık mağazada yok.';
  return 'Mağazaya şu an ulaşılamıyor. İnternet bağlantını kontrol edip tekrar dene.';
}
