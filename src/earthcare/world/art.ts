// The pictures of My World (made by design/myworld/build-assets.mjs from the design artwork).
import { isDark, themed } from '@/ui/mode';

import type { ItemId } from './items';

export const ART = themed(() => ({
  island: isDark ? require('@/assets/images/world/island-night.webp') : require('@/assets/images/world/island.webp'),
  islet: isDark ? require('@/assets/images/world/islet-night.webp') : require('@/assets/images/world/islet.webp'),
  clouds: [require('@/assets/images/world/cloud1.webp'), require('@/assets/images/world/cloud2.webp'), require('@/assets/images/world/cloud3.webp')],
}));

/** width / height of the cloud pictures */
export const CLOUD_RATIO = [420 / 210, 360 / 170, 520 / 220];
export const ISLET_RATIO = 195 / 203;

export const ITEM_ART: Record<ItemId, { src: number; ratio: number }> = {
  pine_grove: { src: require('@/assets/images/world/item-tree.png'), ratio: 69 / 75 },
  coastal_plants: { src: require('@/assets/images/world/item-flowers.png'), ratio: 68 / 60 },
  rocky_shore: { src: require('@/assets/images/world/item-rock.png'), ratio: 81 / 55 },
  garden_bench: { src: require('@/assets/images/world/item-bench.png'), ratio: 76 / 60 },
  street_lamp: { src: require('@/assets/images/world/item-lamp.png'), ratio: 42 / 73 },
  garden_pond: { src: require('@/assets/images/world/item-pond.png'), ratio: 89 / 54 },
  small_pier: { src: require('@/assets/images/world/item-bridge.png'), ratio: 107 / 62 },
  solar_panel: { src: require('@/assets/images/world/item-solar.png'), ratio: 73 / 65 },
  wind_turbine: { src: require('@/assets/images/world/item-windmill.png'), ratio: 48 / 92 },
};
