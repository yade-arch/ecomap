// "My World" — pure rules shared by the 3D scene, the data hook and the tests (no React, no three).
// The server (get_my_world) is the source of truth for the level; these functions mirror its
// thresholds for the offline fallback and turn a level into what the scene should look like.

import type { OwnedItems, SkyTheme } from './items';

export type Level = 1 | 2 | 3 | 4;

export interface WorldState {
  current_level: Level;
  approved_contributions: number;
  unlocked_elements: string[];
  last_contribution_at: string | null;
  last_updated_at: string | null;
  /** My World's own currency (never EcoPuan) */
  world_coins: number;
  /** shop items bought with World Coins: id -> quantity */
  items: OwnedItems;
  sky_theme: SkyTheme;
}

/** Approved contributions needed for each level (same defaults as app_config world.*). */
export const LEVEL_AT: Record<Level, number> = { 1: 0, 2: 3, 3: 7, 4: 15 };

export const LEVELS: Record<Level, { name: string; description: string }> = {
  1: { name: 'Kirli Dünya', description: 'Deniz bulanık, kıyıda ve suda atıklar var. Ağaçlar solgun, canlılar uzaklaşmış.' },
  2: { name: 'İyileşen Dünya', description: 'Atıkların çoğu kalktı, su açılıyor ve dipte deniz çayırları filizleniyor.' },
  3: { name: 'Dengeli Dünya', description: 'Koy turkuaza döndü. Balık sürüleri ve martılar geri geldi, orman gürleşti.' },
  4: { name: 'Sağlıklı Ekosistem', description: 'Kristal berraklığında bir koy: Caretta caretta, rengârenk balıklar ve açıkta bir yelkenli.' },
};

export function levelFor(total: number): Level {
  if (total >= LEVEL_AT[4]) return 4;
  if (total >= LEVEL_AT[3]) return 3;
  if (total >= LEVEL_AT[2]) return 2;
  return 1;
}

/** Level 4 with a well-developed world (6+ shop items) shows as the fifth stage. */
export const DEVELOPED_AT_ITEMS = 6;

export function stageName(level: Level, itemCount: number): string {
  return level === 4 && itemCount >= DEVELOPED_AT_ITEMS ? 'Gelişmiş Ekosistem' : LEVELS[level].name;
}

export function levelTitle(level: Level): string {
  return `Seviye ${level} — ${LEVELS[level].name}`;
}

/** Same list as private.world_elements_for (cumulative). */
export function elementsFor(level: Level): string[] {
  const list = ['sea', 'shore', 'pines', 'clouds'];
  if (level >= 2) list.push('seagrass', 'clear_shallows');
  if (level >= 3) list.push('fish', 'seagulls', 'forest');
  if (level >= 4) list.push('sea_turtle', 'sailboat', 'sun_rays', 'reef_fish');
  return list;
}

/** Progress inside the current level: null at level 4. */
export function nextLevelInfo(total: number): { next: Level; remaining: number; progress: number; from: number; to: number } | null {
  const level = levelFor(total);
  if (level === 4) return null;
  const next = (level + 1) as Level;
  const from = LEVEL_AT[level];
  const to = LEVEL_AT[next];
  return {
    next,
    from,
    to,
    remaining: Math.max(0, to - total),
    progress: Math.min(1, Math.max(0, (total - from) / (to - from))),
  };
}

export function nextLevelText(total: number): string {
  const info = nextLevelInfo(total);
  if (!info) return 'En üst seviyedesin: koyun tamamen sağlıklı!';
  return `Seviye ${info.next} için ${info.remaining} onaylı katkı kaldı`;
}

export function worldFromTotal(total: number, extra: Partial<WorldState> = {}): WorldState {
  const level = levelFor(Math.max(0, total));
  return {
    current_level: level,
    approved_contributions: Math.max(0, total),
    unlocked_elements: elementsFor(level),
    last_contribution_at: null,
    last_updated_at: null,
    world_coins: 0,
    items: {},
    sky_theme: 'day',
    ...extra,
  };
}

// ---------------------------------------------------------------------------------------------
// What the 3D scene shows at each level. Numbers are targets; the scene eases towards them, so a
// level-up becomes a visible transformation instead of a jump.
// ---------------------------------------------------------------------------------------------
export interface Look {
  /** 0 = murky, 1 = crystal clear */
  clarity: number;
  /** 0..1 share of the litter pieces still visible */
  litter: number;
  /** underwater particles (turbidity), 0..1 */
  haze: number;
  /** pines shown, out of PINE_SLOTS */
  pines: number;
  /** 0 = pale, dry foliage; 1 = deep green */
  greenery: number;
  /** seagrass blades shown, out of SEAGRASS_SLOTS */
  seagrass: number;
  /** fish shown, out of FISH_SLOTS */
  fish: number;
  gulls: number;
  turtle: boolean;
  sailboat: boolean;
  sunRays: boolean;
  /** sky / light: 0 = hazy dull afternoon, 1 = bright clear day */
  sky: number;
  /** other sea life (starfish, sea urchins, crabs), 0..1 */
  critters: number;
}

export const PINE_SLOTS = 150;
export const SEAGRASS_SLOTS = 420;
export const FISH_SLOTS = 60;
export const GULL_SLOTS = 5;

const LOOKS: Record<Level, Look> = {
  1: { clarity: 0, litter: 1, haze: 1, pines: 55, greenery: 0.1, seagrass: 0, fish: 0, gulls: 1, turtle: false, sailboat: false, sunRays: false, sky: 0, critters: 0 },
  2: { clarity: 0.5, litter: 0.25, haze: 0.4, pines: 85, greenery: 0.55, seagrass: 170, fish: 4, gulls: 1, turtle: false, sailboat: false, sunRays: false, sky: 0.55, critters: 0.3 },
  3: { clarity: 0.8, litter: 0, haze: 0.1, pines: 120, greenery: 0.85, seagrass: 300, fish: 32, gulls: 3, turtle: false, sailboat: false, sunRays: false, sky: 0.8, critters: 0.75 },
  4: { clarity: 1, litter: 0, haze: 0, pines: PINE_SLOTS, greenery: 1, seagrass: SEAGRASS_SLOTS, fish: FISH_SLOTS, gulls: GULL_SLOTS, turtle: true, sailboat: true, sunRays: true, sky: 1, critters: 1 },
};

export function lookFor(level: Level): Look {
  return LOOKS[level];
}

/** #RRGGBB blend (t = 0 -> a, 1 -> b). */
export function mix(a: string, b: string, t: number): string {
  const k = Math.min(1, Math.max(0, t));
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `#${pa.map((v, i) => Math.round(v + (pb[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
}

// ---------------------------------------------------------------------------------------------
// Tap info cards
// ---------------------------------------------------------------------------------------------
export type Thing =
  | 'fish'
  | 'reef_fish'
  | 'seagrass'
  | 'pine'
  | 'turtle'
  | 'litter'
  | 'sailboat'
  | 'rowboat'
  | 'fishing_boat'
  | 'pier'
  | 'gull'
  | 'lighthouse'
  | 'sea'
  | 'shore'
  | 'rock'
  | 'village'
  | 'starfish'
  | 'urchin'
  | 'crab'
  | 'kelp'
  | 'coral'
  | 'sponge'
  | 'dolphin'
  | 'flowers'
  | 'turbine'
  | 'factory'
  | 'bare_tree'
  | 'solar';

export interface ThingInfo {
  title: string;
  role: string;
  status: string;
}

export function thingInfo(thing: Thing, level: Level): ThingInfo {
  const look = lookFor(level);
  switch (thing) {
    case 'fish':
    case 'reef_fish':
      return {
        title: thing === 'reef_fish' ? 'Rengârenk resif balıkları' : 'Balık sürüsü (çipura, istavrit)',
        role: 'Besin zincirinin ortasında yer alırlar; çayırlarda yumurtlar, temiz suda çoğalırlar.',
        status: level >= 4 ? 'Sürüler kalabalık ve çeşitli.' : 'Sürüler koya yeni dönüyor.',
      };
    case 'seagrass':
      return {
        title: 'Deniz çayırı (Posidonia oceanica)',
        role: 'Akdeniz’in akciğeri: oksijen üretir, kıyıyı erozyona karşı korur, balıklara yuva olur.',
        status: level >= 4 ? 'Çayırlar gür ve sağlıklı.' : level === 3 ? 'Çayırlar gürleşiyor.' : level === 2 ? 'Çayırlar filizleniyor.' : 'Bulanık suda ışık alamıyor.',
      };
    case 'pine':
      return {
        title: 'Kızılçam (Pinus brutia)',
        role: 'Marmaris kıyılarının simgesi; toprağı tutar, gölge ve yaşam alanı sağlar.',
        status: look.greenery >= 0.8 ? 'Orman gür ve yeşil.' : 'Ağaçlar solgun, bakıma ihtiyacı var.',
      };
    case 'turtle':
      return {
        title: 'Caretta caretta',
        role: 'Nesli tehlikedeki deniz kaplumbağası; denizanası nüfusunu dengeler, deniz çayırlarını besler.',
        status: 'Koyuna yerleşti: ekosistem tamamen sağlıklı!',
      };
    case 'litter':
      return {
        title: 'Plastik atık',
        role: 'Doğada yüzlerce yıl kalır; parçalanınca mikroplastiğe dönüşür, canlılar onu besin sanır.',
        status: 'Onaylanan her temizlik katkın bu atıkları koyundan kaldırır.',
      };
    case 'sailboat':
      return {
        title: 'Yelkenli',
        role: 'Rüzgârla giden, denizi kirletmeyen bir yolculuk.',
        status: 'Temiz koylar denizcileri geri getirir.',
      };
    case 'rowboat':
      return {
        title: 'Balıkçı kayığı',
        role: 'Geleneksel kıyı balıkçılığı sağlıklı bir denize bağlıdır.',
        status: level >= 3 ? 'Bol balıklı günler.' : 'Ağlar boş dönüyor.',
      };
    case 'gull':
      return {
        title: 'Martı',
        role: 'Kıyı ekosisteminin habercisi; balık bol olduğunda koya döner.',
        status: level >= 3 ? 'Koyun üstünde süzülüyorlar.' : 'Tek tük görünüyor.',
      };
    case 'lighthouse':
      return {
        title: 'Fener',
        role: 'Gemilere yol gösterir; koyun bekçisi.',
        status: 'Her seviyede yerinde.',
      };
    case 'fishing_boat':
      return {
        title: 'Balıkçı teknesi',
        role: 'Küçük ölçekli balıkçılık, temiz ve bereketli bir denize bağlıdır.',
        status: level >= 3 ? 'Ağlar dolu dönüyor.' : 'Balık azaldığı için tekneler limanda bekliyor.',
      };
    case 'pier':
      return {
        title: 'Ahşap iskele',
        role: 'Teknelerin yanaştığı, koyla kıyıyı buluşturan iskele.',
        status: 'İskelenin dibi midye ve küçük balıklarla dolu.',
      };
    case 'village':
      return {
        title: 'Kıyı köyü',
        role: 'Beyaz badanalı evleriyle Marmaris kıyılarının tanıdık görüntüsü.',
        status: level >= 3 ? 'Köy halkı temiz koyun tadını çıkarıyor.' : 'Köylüler kirlilikten şikâyetçi.',
      };
    case 'starfish':
      return {
        title: 'Deniz yıldızı',
        role: 'Dipteki midyeleri ve ölü canlıları yiyerek tabanı temiz tutar.',
        status: 'Temizlenen dipte yeniden çoğalıyor.',
      };
    case 'urchin':
      return {
        title: 'Deniz kestanesi',
        role: 'Kayalardaki yosunları otlayarak dengeyi korur.',
        status: 'Temiz suya geri döndü.',
      };
    case 'crab':
      return {
        title: 'Kum yengeci',
        role: 'Kıyının temizlikçisi; kumsaldaki organik artıkları yer.',
        status: 'Çöpler kalkınca kumsala geri geldi.',
      };
    case 'kelp':
      return {
        title: 'Deniz yosunu',
        role: 'Su altında orman gibi yükselir, küçük canlılara saklanacak yer olur.',
        status: 'Akıntıyla salınıyor.',
      };
    case 'coral':
    case 'sponge':
      return {
        title: thing === 'coral' ? 'Mercan ve gorgonya' : 'Deniz süngeri',
        role: 'Suyu süzer, dipte yüzlerce canlıya yaşam alanı oluşturur.',
        status: 'Senin kurduğun yaşam alanı büyüyor.',
      };
    case 'dolphin':
      return {
        title: 'Afalina yunusu',
        role: 'Akdeniz’in en sevilen memelisi; sağlıklı balık stoklarının işaretidir.',
        status: 'Temiz koyunda oyun oynuyorlar.',
      };
    case 'factory':
      return {
        title: 'Kirletici fabrika',
        role: 'Bacalarından çıkan duman havayı, atıkları da denizi kirletir.',
        status: 'Onaylanan katkıların arttıkça yerini temiz enerjiye bırakır.',
      };
    case 'bare_tree':
      return {
        title: 'Kurumuş ağaç',
        role: 'Kirli hava ve toprakta ağaçlar yapraklarını kaybeder.',
        status: 'Koy temizlendikçe yerini yeşil çamlara bırakır.',
      };
    case 'turbine':
    case 'solar':
      return {
        title: thing === 'turbine' ? 'Rüzgâr türbini' : 'Güneş paneli',
        role: 'Adanın enerjisini temiz kaynaklardan üretir; fosil yakıt kullanılmaz.',
        status: 'Koyun ihtiyacı kadar temiz enerji üretiliyor.',
      };
    case 'flowers':
      return {
        title: 'Zakkum ve lavanta',
        role: 'Arıları ve kelebekleri kıyıya çeker, toprağı tutar.',
        status: 'Kıyı rengârenk.',
      };
    case 'rock':
      return {
        title: 'Kıyı kayalıkları',
        role: 'Midye, yengeç ve deniz kestanesine yuva olur.',
        status: level >= 3 ? 'Kayalar canlılarla dolu.' : 'Kayalarda yosun ve atık birikmiş.',
      };
    case 'shore':
      return {
        title: 'Kumsal',
        role: 'Caretta caretta’ların yumurta bıraktığı kumsallar temiz kalmalı.',
        status: look.litter > 0 ? 'Kumsalda hâlâ atıklar var.' : 'Kumsal tertemiz.',
      };
    case 'sea':
    default:
      return {
        title: 'Koy',
        role: 'Berrak su, ışığın dibe ulaşmasını ve deniz çayırlarının büyümesini sağlar.',
        status:
          look.clarity >= 0.9 ? 'Su kristal berraklığında.' : look.clarity >= 0.4 ? 'Su açılıyor, dip görünmeye başladı.' : 'Su bulanık; ışık dibe ulaşamıyor.',
      };
  }
}
