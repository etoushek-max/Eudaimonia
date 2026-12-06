// Portraits for the "Make it yours" cards: Wikimedia Commons images that are freely licensed
// (CC BY-SA or public domain), credited on the card as their licences require.
// Cards without a free portrait (e.g. Mel Robbins, Cal Newport, Landmark) show a monogram instead.
// Kept apart from src/lib/influences.ts so that file stays loadable in plain Node tests.

export interface InfluencePhoto {
  /** A bundled image (the number Metro returns for require). */
  source: number;
  /** Shown on the card, e.g. "Photo: Gage Skidmore, CC BY-SA 2.0". */
  credit: string;
  /** The image's Commons page (author, licence and full terms). */
  page: string;
}

const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`;

export const INFLUENCE_PHOTOS: Record<string, InfluencePhoto> = {
  'atomic-habits': {
    source: require('@/assets/images/influences/atomic-habits.jpg'),
    credit: 'Photo: James Clear, CC BY-SA 4.0',
    page: commons('James_Clear_in_2010.jpg'),
  },
  'dr-phil': {
    source: require('@/assets/images/influences/dr-phil.jpg'),
    credit: 'Photo: The White House, public domain',
    page: commons('Phil_McGraw,_2025.jpg'),
  },
  'power-of-now': {
    source: require('@/assets/images/influences/power-of-now.jpg'),
    credit: 'Photo: Kyle Hoobin, CC BY-SA 3.0',
    page: commons('Eckhart_Tolle_front.jpg'),
  },
  'tony-robbins': {
    source: require('@/assets/images/influences/tony-robbins.jpg'),
    credit: 'Photo: Gustavo.medina.neto, CC BY-SA 4.0',
    page: commons('Tony_Robbins_2019.jpg'),
  },
  'brene-brown': {
    source: require('@/assets/images/influences/brene-brown.jpg'),
    credit: 'Photo: Bea Phi, CC BY-SA 4.0',
    page: commons('Brené_Brown_and_Malcolm_Gladwell_at_SXSW_2025_06_(cropped).jpg'),
  },
  stoics: {
    source: require('@/assets/images/influences/stoics.jpg'),
    credit: 'Bust of Marcus Aurelius. Photo: Daniel Martin, CC BY-SA 4.0',
    page: commons('MSR-ra-61-b-1-DM.jpg'),
  },
  'david-goggins': {
    source: require('@/assets/images/influences/david-goggins.jpg'),
    credit: 'Photo: Paul Rudman, CC BY-SA 3.0',
    page: commons('DavidGogginsMay08.jpg'),
  },
  'jay-shetty': {
    source: require('@/assets/images/influences/jay-shetty.jpg'),
    credit: 'Photo: Steven Erle, CC BY-SA 4.0',
    page: commons('Jay_Shetty_Headshot_2021.jpg'),
  },
  'getting-things-done': {
    source: require('@/assets/images/influences/getting-things-done.jpg'),
    credit: 'Photo: Vera de Kok, CC BY-SA 4.0',
    page: commons('TNW_Con_EU15-David_Allen_-_4.jpg'),
  },
  jesus: {
    source: require('@/assets/images/influences/jesus.jpg'),
    credit: 'Christ Pantocrator, Saint Catherine’s Monastery, Sinai (6th century). Public domain',
    page: commons('Spas_vsederzhitel_sinay_(cropped1).jpg'),
  },
  buddha: {
    source: require('@/assets/images/influences/buddha.jpg'),
    credit: 'Buddha in the Sarnath Museum. Photo: พระมหาเทวประภาส วชิรญาณเมธี, CC BY-SA 3.0',
    page: commons('Buddha_in_Sarnath_Museum_(Dhammajak_Mutra).jpg'),
  },
  'viktor-frankl': {
    source: require('@/assets/images/influences/viktor-frankl.jpg'),
    credit: 'Photo: Prof. Dr. Franz Vesely, CC BY-SA 3.0 DE',
    page: commons('Viktor_Frankl2.jpg'),
  },
  'michelle-obama': {
    source: require('@/assets/images/influences/michelle-obama.jpg'),
    credit: 'Official White House photo by Chuck Kennedy, public domain',
    page: commons('Michelle_Obama_2013_official_portrait.jpg'),
  },
  'jordan-peterson': {
    source: require('@/assets/images/influences/jordan-peterson.jpg'),
    credit: 'Photo: Gage Skidmore, CC BY-SA 2.0',
    page: commons('Jordan_Peterson_in_2018_(3x4_cropped).jpg'),
  },
  'esther-perel': {
    source: require('@/assets/images/influences/esther-perel.jpg'),
    credit: 'Photo: Mateusz Malta, CC BY-SA 4.0',
    page: commons('Esther_Perel_at_SXSW_London_2026.jpg'),
  },
  huberman: {
    source: require('@/assets/images/influences/huberman.jpg'),
    credit: 'Photo: Jamesbrianbounds, CC BY-SA 4.0',
    page: commons('Andrew_D._Huberman,_Ph.D..jpg'),
  },
  oprah: {
    source: require('@/assets/images/influences/oprah.jpg'),
    credit: 'Photo: US Embassy South Africa, public domain',
    page: commons('Oprah_Winfrey_2016.jpg'),
  },
};

/** "Mel Robbins" → "MR"; "The Power of Now (Eckhart Tolle)" → "PN". For cards without a photo. */
export function monogram(name: string): string {
  const words = name
    .replace(/\(.*\)/, '')
    .split(/[\s&]+/)
    .filter((w) => w && !/^(the|of|and|a)$/i.test(w));
  return words
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}
