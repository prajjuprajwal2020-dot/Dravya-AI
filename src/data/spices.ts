export const SPICE_CLASSES = [
  'Black_Cardamom',
  'Black_Pepper',
  'Green_Cardamom',
  'Kala_Jeera',
  'Long_Pepper',
  'Tejpata',
  'Turmeric',
] as const;

export type SpiceClassKey = (typeof SPICE_CLASSES)[number];

export const MASALA_BOX_IMAGE_URL =
  '/src/assets/images/south_indian_masala_dabba_1797081238806.jpg';

export const MASALA_BOX_CLOSED_IMAGE_URL =
  '/src/assets/images/south_indian_masala_dabba_closed_1797081998354.jpg';

export interface SpiceRecord {
  key: SpiceClassKey;
  displayName: string;
  sanskritName: string;
  botanicalName: string;
  hindiName: string;
  tamilName: string;
  origin: string;
  importance: string;
  uses: string;
  aromaNotes: string;
  ayurvedicRasa: string;
  imageUrl: string;
}

export const SPICE_CATALOG: Record<SpiceClassKey, SpiceRecord> = {
  Black_Pepper: {
    key: 'Black_Pepper',
    displayName: 'Black Pepper',
    sanskritName: 'Maricha',
    botanicalName: 'Piper nigrum',
    hindiName: 'Kali Mirch',
    tamilName: 'Milagu',
    origin: 'Malabar Coast, southwestern India',
    importance: 'Known as the King of Spices and valued for its pungent flavour.',
    uses: 'Curries, soups, sauces and marinades.',
    aromaNotes: 'Sharp woody bite, piney warmth, clean piperine heat',
    ayurvedicRasa: 'Katu (Pungent) · Ushna (Warming)',
    imageUrl: '/src/assets/images/spice_black_pepper_1797081239257.jpg',
  },
  Green_Cardamom: {
    key: 'Green_Cardamom',
    displayName: 'Green Cardamom',
    sanskritName: 'Ela',
    botanicalName: 'Elettaria cardamomum',
    hindiName: 'Chhoti Elaichi',
    tamilName: 'Elakkai',
    origin: 'Western Ghats, southern India',
    importance: 'Popular for its sweet and aromatic fragrance.',
    uses: 'Tea, biryani, sweets and desserts.',
    aromaNotes: 'Floral eucalyptus, bright citrus lift, camphoraceous sweetness',
    ayurvedicRasa: 'Madhura & Katu · Sheeta (Cooling)',
    imageUrl: '/src/assets/images/spice_green_cardamom_1797081239954.jpg',
  },
  Black_Cardamom: {
    key: 'Black_Cardamom',
    displayName: 'Black Cardamom',
    sanskritName: 'Brihat Ela',
    botanicalName: 'Amomum subulatum',
    hindiName: 'Badi Elaichi',
    tamilName: 'Periya Elakkai',
    origin: 'Himalayan region and surrounding areas',
    importance: 'Known for its strong smoky aroma.',
    uses: 'Curries, biryani and savoury dishes.',
    aromaNotes: 'Resinous hearth smoke, cool menthol undertone, deep woody warmth',
    ayurvedicRasa: 'Katu & Tikta · Ushna (Warming)',
    imageUrl: '/src/assets/images/spice_black_cardamom_1797081241253.jpg',
  },
  Tejpata: {
    key: 'Tejpata',
    displayName: 'Tejpata',
    sanskritName: 'Tamalapatra',
    botanicalName: 'Cinnamomum tamala',
    hindiName: 'Tej Patta',
    tamilName: 'Biriyani Ilai',
    origin: 'Himalayan region and Indian subcontinent',
    importance: 'Adds a distinctive aromatic flavour.',
    uses: 'Pulao, biryani, rice and curries.',
    aromaNotes: 'Clove-warm cassia bark, subtle peppery balsam, dry forest leaf',
    ayurvedicRasa: 'Katu & Madhura · Ushna (Warming)',
    imageUrl: '/src/assets/images/spice_tejpata_1797081242742.jpg',
  },
  Kala_Jeera: {
    key: 'Kala_Jeera',
    displayName: 'Kala Jeera',
    sanskritName: 'Krishna Jiraka',
    botanicalName: 'Bunium persicum',
    hindiName: 'Shahi Jeera',
    tamilName: 'Shahi Seeragam',
    origin: 'Indian subcontinent',
    importance: 'An aromatic spice used in traditional cooking.',
    uses: 'Rice dishes, curries and spice blends.',
    aromaNotes: 'Refined earthy anise, toasted nutty sweetness, gentle peppery finish',
    ayurvedicRasa: 'Katu & Tikta · Deepana (Digestive)',
    imageUrl: '/src/assets/images/spice_kala_jeera_1797081243196.jpg',
  },
  Turmeric: {
    key: 'Turmeric',
    displayName: 'Turmeric',
    sanskritName: 'Haridra',
    botanicalName: 'Curcuma longa',
    hindiName: 'Haldi',
    tamilName: 'Manjal',
    origin: 'Indian subcontinent',
    importance: 'Known for its earthy flavour and yellow colour.',
    uses: 'Curries, dals, pickles and spice mixtures.',
    aromaNotes: 'Warm earthy rhizome, mild ginger-mustard zest, rich ochre hue',
    ayurvedicRasa: 'Tikta & Katu · Ushna (Balancing)',
    imageUrl: '/src/assets/images/spice_turmeric_1797081244155.jpg',
  },
  Long_Pepper: {
    key: 'Long_Pepper',
    displayName: 'Long Pepper',
    sanskritName: 'Pippali',
    botanicalName: 'Piper longum',
    hindiName: 'Pipli',
    tamilName: 'Thippili',
    origin: 'Indian subcontinent',
    importance: 'An ancient spice with a distinctive pungent flavour.',
    uses: 'Traditional spice blends, pickles and curries.',
    aromaNotes: 'Complex sweet-hot warmth, nutmeg-cinnamon nuance, lingering pungency',
    ayurvedicRasa: 'Katu · Anushna (Rejuvenating)',
    imageUrl: '/src/assets/images/spice_long_pepper_1797081243534.jpg',
  },
};

export const ORDERED_SPICES: SpiceRecord[] = [
  SPICE_CATALOG.Black_Pepper,
  SPICE_CATALOG.Green_Cardamom,
  SPICE_CATALOG.Black_Cardamom,
  SPICE_CATALOG.Tejpata,
  SPICE_CATALOG.Kala_Jeera,
  SPICE_CATALOG.Turmeric,
  SPICE_CATALOG.Long_Pepper,
];
