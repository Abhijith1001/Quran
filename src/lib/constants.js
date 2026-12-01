export const API_BASE = 'https://api.alquran.cloud/v1';
export const AUDIO_BASE = 'https://everyayah.com/data';
/** AlQuran Cloud's audio CDN mirrors the EveryAyah files byte for byte; used as a backup. */
export const AUDIO_CDN_BASE = 'https://cdn.islamic.network/quran/audio';

export const STORAGE_KEYS = {
  settings: 'alquran.settings.v1',
  bookmarks: 'alquran.bookmarks.v1',
  lastRead: 'alquran.lastRead.v1',
  track: 'alquran.track.v1',
  panel: 'alquran.panel.v1',
};

export const TOTAL_SURAHS = 114;

/** Arabic text editions served by AlQuran Cloud. */
export const SCRIPTS = [
  { id: 'quran-uthmani', label: 'Uthmani' },
  { id: 'quran-simple', label: 'Simple' },
];

export const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English', defaultEdition: 'en.sahih' },
  { code: 'ml', label: 'Malayalam', native: 'മലയാളം', defaultEdition: 'ml.abdulhameed' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', defaultEdition: 'hi.hindi' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்', defaultEdition: 'ta.tamil' },
  { code: 'ur', label: 'Urdu', native: 'اردو', defaultEdition: 'ur.jalandhry' },
];
export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code);

/**
 * Used only if the /edition endpoint is unreachable. Every identifier here was
 * verified against https://api.alquran.cloud/v1/edition?type=translation.
 */
export const FALLBACK_TRANSLATIONS = [
  { identifier: 'en.sahih', language: 'en', englishName: 'Saheeh International', direction: 'ltr' },
  { identifier: 'en.pickthall', language: 'en', englishName: 'Mohammed Marmaduke William Pickthall', direction: 'ltr' },
  { identifier: 'en.yusufali', language: 'en', englishName: 'Abdullah Yusuf Ali', direction: 'ltr' },
  { identifier: 'en.itani', language: 'en', englishName: "Clear Qur'an by Talal Itani", direction: 'ltr' },
  { identifier: 'ml.abdulhameed', language: 'ml', englishName: 'Cheriyamundam Abdul Hameed and Kunhi Mohammed Parappoor', direction: 'ltr' },
  { identifier: 'ml.karakunnu', language: 'ml', englishName: 'Karakunnu & Elayavoor', direction: 'ltr' },
  { identifier: 'hi.hindi', language: 'hi', englishName: 'Suhel Farooq Khan and Saifur Rahman Nadwi', direction: 'ltr' },
  { identifier: 'hi.farooq', language: 'hi', englishName: 'Muhammad Farooq Khan and Muhammad Ahmed', direction: 'ltr' },
  { identifier: 'ta.tamil', language: 'ta', englishName: 'Jan Turst Foundation', direction: 'ltr' },
  { identifier: 'ur.jalandhry', language: 'ur', englishName: 'Fateh Muhammad Jalandhry', direction: 'rtl' },
  { identifier: 'ur.junagarhi', language: 'ur', englishName: 'Muhammad Junagarhi', direction: 'rtl' },
  { identifier: 'ur.ahmedali', language: 'ur', englishName: 'Ahmed Ali', direction: 'rtl' },
];

/**
 * `id` is the EveryAyah folder (verified to serve every verse, 001001 – 114006).
 * `cdn` is the matching verse-by-verse edition on cdn.islamic.network, used when
 * EveryAyah can't be reached (verified for 1:1 and 2:255). Not every reciter has one.
 */
export const RECITERS = [
  { id: 'Alafasy_128kbps', name: 'Mishary Rashid Alafasy', cdn: { edition: 'ar.alafasy', bitrate: 128 } },
  { id: 'Abdul_Basit_Murattal_192kbps', name: 'Abdul Basit Abdus Samad', cdn: { edition: 'ar.abdulbasitmurattal', bitrate: 192 } },
  { id: 'Husary_128kbps', name: 'Mahmoud Khalil Al-Husary', cdn: { edition: 'ar.husary', bitrate: 128 } },
  { id: 'Minshawy_Murattal_128kbps', name: 'Mohamed Siddiq Al-Minshawi', cdn: { edition: 'ar.minshawi', bitrate: 128 } },
  { id: 'MaherAlMuaiqly128kbps', name: 'Maher Al-Muaiqly', cdn: { edition: 'ar.mahermuaiqly', bitrate: 128 } },
  { id: 'Abdurrahmaan_As-Sudais_192kbps', name: 'Abdur-Rahman As-Sudais', cdn: { edition: 'ar.abdurrahmaansudais', bitrate: 192 } },
  { id: 'Saood_ash-Shuraym_128kbps', name: "Sa'ud Ash-Shuraym", cdn: { edition: 'ar.saoodshuraym', bitrate: 64 } },
  { id: 'Ghamadi_40kbps', name: 'Saad Al-Ghamdi', cdn: null },
  { id: 'Hudhaify_128kbps', name: 'Ali Al-Hudhaify', cdn: { edition: 'ar.hudhaify', bitrate: 128 } },
  { id: 'Muhammad_Ayyoub_128kbps', name: 'Muhammad Ayyub', cdn: { edition: 'ar.muhammadayyoub', bitrate: 128 } },
  { id: 'Abu_Bakr_Ash-Shaatree_128kbps', name: 'Abu Bakr Ash-Shatri', cdn: { edition: 'ar.shaatree', bitrate: 128 } },
  { id: 'Yasser_Ad-Dussary_128kbps', name: 'Yasser Ad-Dossari', cdn: null },
  { id: 'Nasser_Alqatami_128kbps', name: 'Nasser Al-Qatami', cdn: null },
  { id: 'Abdullah_Basfar_192kbps', name: 'Abdullah Basfar', cdn: { edition: 'ar.abdullahbasfar', bitrate: 192 } },
];

export const ARABIC_FONTS = [
  { id: 'amiri-quran', label: 'Amiri Quran', family: "'Amiri Quran', 'Amiri', serif" },
  { id: 'amiri', label: 'Amiri', family: "'Amiri', serif" },
  { id: 'scheherazade', label: 'Scheherazade', family: "'Scheherazade New', serif" },
  { id: 'noto-naskh', label: 'Noto Naskh', family: "'Noto Naskh Arabic', serif" },
];

export const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2];

export const THEMES = [
  { id: 'light', label: 'Light' },
  { id: 'sepia', label: 'Sepia' },
  { id: 'dark', label: 'Dark' },
];

export const VIEW_MODES = [
  { id: 'arabic', label: 'Arabic' },
  { id: 'both', label: 'Both' },
  { id: 'translation', label: 'Translation' },
];

export const LIMITS = {
  arabicSize: [20, 56],
  translationSize: [12, 28],
  lineHeight: [1.6, 3],
};

export const DEFAULT_SETTINGS = {
  theme: 'light',
  script: 'quran-uthmani',
  arabicFont: 'amiri-quran',
  arabicSize: 32,
  translationSize: 17,
  lineHeight: 2.2,
  viewMode: 'both',
  showVerseNumbers: true,
  translation: 'en.sahih',
  reciter: 'Alafasy_128kbps',
  playbackRate: 1,
  volume: 0.9,
  muted: false,
  repeat: 'none', // 'none' | 'verse' | 'surah'
  continuous: true, // carry on into the next surah when one finishes
  autoScroll: true,
  playBismillah: true,
};
