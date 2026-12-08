// The objects of My World. The database (world_shop_items) is the source of truth for prices and
// limits; this mirror lets the tray render offline. tests/world-model.test.mjs checks that both
// match. `name` and `description` are the database texts, `label` is what the My World page shows.

export type ItemId =
  | 'pine_grove'
  | 'coastal_plants'
  | 'rocky_shore'
  | 'garden_bench'
  | 'street_lamp'
  | 'garden_pond'
  | 'small_pier'
  | 'solar_panel'
  | 'wind_turbine';

export type ItemGroup = 'nature' | 'structures' | 'decorations';

export interface CatalogItem {
  id: ItemId;
  category: 'coast' | 'decor';
  name: string;
  description: string;
  price: number;
  max: number;
  label: string;
  group: ItemGroup;
  /** height on the island, as a share of the level-1 island width */
  size: number;
  /** XP the object gives when it is bought */
  xp: number;
}

export const GROUPS: { id: ItemGroup; label: string }[] = [
  { id: 'nature', label: 'Nature' },
  { id: 'structures', label: 'Structures' },
  { id: 'decorations', label: 'Decorations' },
];

export const CATALOG: CatalogItem[] = [
  { id: 'pine_grove', category: 'coast', name: 'Çam ağacı', description: 'Adana dikebileceğin küçük bir çam.', price: 5, max: 60, label: 'Tree', group: 'nature', size: 0.17, xp: 30 },
  { id: 'coastal_plants', category: 'coast', name: 'Çiçek öbeği', description: 'Pembe çiçekli bir çalı.', price: 5, max: 60, label: 'Flowers', group: 'nature', size: 0.1, xp: 30 },
  { id: 'rocky_shore', category: 'coast', name: 'Kaya', description: 'Yosunlu bir kaya kümesi.', price: 5, max: 40, label: 'Rock', group: 'nature', size: 0.085, xp: 30 },
  { id: 'garden_bench', category: 'decor', name: 'Bank', description: 'Dinlenmek için ahşap bir bank.', price: 10, max: 30, label: 'Bench', group: 'decorations', size: 0.105, xp: 30 },
  { id: 'street_lamp', category: 'decor', name: 'Fener', description: 'Akşamları sıcak ışık veren bir fener.', price: 10, max: 30, label: 'Lamp', group: 'decorations', size: 0.19, xp: 30 },
  { id: 'garden_pond', category: 'coast', name: 'Gölet', description: 'Taşlarla çevrili, berrak bir gölet.', price: 20, max: 10, label: 'Pond', group: 'nature', size: 0.1, xp: 40 },
  { id: 'small_pier', category: 'coast', name: 'Ahşap köprü', description: 'Korkuluklu küçük bir ahşap köprü.', price: 25, max: 8, label: 'Bridge', group: 'structures', size: 0.11, xp: 40 },
  { id: 'solar_panel', category: 'decor', name: 'Güneş paneli', description: 'Adana temiz enerji üreten bir panel.', price: 30, max: 20, label: 'Solar panel', group: 'structures', size: 0.12, xp: 40 },
  { id: 'wind_turbine', category: 'decor', name: 'Rüzgâr türbini', description: 'Rüzgârdan elektrik üreten bir türbin.', price: 40, max: 10, label: 'Windmill', group: 'structures', size: 0.29, xp: 40 },
];

export const CATALOG_BY_ID = Object.fromEntries(CATALOG.map((i) => [i.id, i])) as Record<ItemId, CatalogItem>;

export type OwnedItems = Partial<Record<ItemId, number>>;

/** How many of an item the user owns (never more than its limit, never negative). */
export function ownedCount(items: OwnedItems, id: ItemId): number {
  const n = Math.floor(Number(items[id] ?? 0));
  return Math.max(0, Math.min(CATALOG_BY_ID[id]?.max ?? 0, Number.isFinite(n) ? n : 0));
}

/** Shop error codes from the server -> what the user reads. */
export function shopErrorText(message: string): string {
  if (message.includes('insufficient_world_coins')) return 'Not enough World Coins. Every approved contribution earns more.';
  if (message.includes('item_limit_reached')) return 'You already own as many of these as you can.';
  if (message.includes('not_authenticated')) return 'Sign in to buy objects.';
  if (message.includes('item_not_found')) return 'This object is not in the shop right now.';
  return 'The shop cannot be reached. Check your connection and try again.';
}
