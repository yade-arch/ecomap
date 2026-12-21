// Scenic header photo for the user's city (home screen). Wikimedia Commons files, loaded from
// their 1280 px thumbnails; each keeps its author and licence for the on-photo credit.
// A city without its own photo keeps its name (title) over a general nature photo; an empty city
// falls back to Marmaris.

export type CityPhoto = { uri: string; credit: string; city: string };

const thumb = (path: string) => {
  const file = path.slice(path.lastIndexOf('/') + 1);
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${path}/1280px-${file}`;
};

const PHOTOS: Record<string, CityPhoto> = {
  marmaris: { city: 'Marmaris', uri: thumb('7/73/Marmaris_Marina_View.jpg'), credit: 'Foto: Stern1994 · CC0' },
  istanbul: { city: 'İstanbul', uri: thumb('2/2f/Ortak%C3%B6y_Mosque_and_Bosphorus_Bridge%2C_March_2024_01.jpg'), credit: 'Foto: Calistemon · CC BY-SA 4.0' },
  izmir: { city: 'İzmir', uri: thumb('3/35/TR_Izmir_asv2020-02_img16_Alsancak_seaside.jpg'), credit: 'Foto: A.Savin · FAL' },
  ankara: { city: 'Ankara', uri: thumb('1/13/Ankara_Skyline_%286225862196%29.jpg'), credit: 'Foto: William Neuheisel · CC BY 2.0' },
  antalya: { city: 'Antalya', uri: thumb('7/75/Antalya_kalei%C3%A7i_2.jpg'), credit: 'Foto: REHBER0770 · CC BY-SA 4.0' },
  bodrum: { city: 'Bodrum', uri: thumb('0/04/Bodrum_Castle%2C_Turkey.jpg'), credit: 'Foto: Mustang Joe · CC0' },
  fethiye: { city: 'Fethiye', uri: thumb('2/22/Fethiye_Harbour_area_in_2016_2875.jpg'), credit: 'Foto: Dosseman · CC BY-SA 4.0' },
};

/** "İzmir", "IZMIR", "izmir / Konak" -> "izmir" */
function key(city: string): string {
  return city
    .toLocaleLowerCase('tr-TR')
    .replace(/[ıİ]/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .split(/[\s,/-]+/)[0]
    .trim();
}

const NATURE = { uri: thumb('7/7b/Scenic_view_of_Mediterranean_Sea_integrated_with_nature.jpg'), credit: 'Foto: Cansuua · CC BY-SA 4.0' };

/** "  trabzon / ortahisar" -> "Trabzon" */
function displayName(city: string): string {
  const first = city.trim().split(/[,/]/)[0].trim();
  return first.charAt(0).toLocaleUpperCase('tr-TR') + first.slice(1);
}

// Muğla is the pilot province: a profile saying "Muğla" gets the Marmaris photo.
PHOTOS.mugla = PHOTOS.marmaris;

export function cityPhoto(city: string | null | undefined): CityPhoto {
  if (!city?.trim()) return PHOTOS.marmaris;
  return PHOTOS[key(city)] ?? { ...NATURE, city: displayName(city) };
}
