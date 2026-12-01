# Al-Quran · Read & Listen

A single-page Quran reader built with React, Vite, Tailwind CSS and Lucide icons.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

## Data sources

| What | Source |
| --- | --- |
| Surah list, Arabic text (Uthmani / Simple), translations, word search | [AlQuran Cloud API](https://alquran.cloud/api) |
| Juz start points | AlQuran Cloud `/meta` |
| Verse-by-verse recitations (14 reciters) | [EveryAyah](https://everyayah.com/), falling back to AlQuran Cloud's audio CDN (`cdn.islamic.network`, identical files) for 11 of them if EveryAyah can't be reached |

All Quran text and translations come straight from the API. The only change is display-level: the Bismillah that the API puts in front of verse 1 is shown as the surah's opening line, using the API's own characters. API responses are cached with the browser's Cache Storage, since the text never changes.

## Features

- Arabic, Arabic + translation, or translation-only reading modes
- Translations in English, Malayalam, Hindi, Tamil and Urdu, switchable without a reload (all translators the API offers for those languages)
- Per-verse play, bookmark, copy, share and hide-translation actions
- Persistent player: play/pause, previous/next verse and surah, seek, volume, speed (0.75×–2×), repeat verse or surah, continuous playback into the next surah, reciter choice
- The verse being recited is highlighted and scrolled into view. Each verse is its own audio file, so highlighting always matches the audio exactly
- Search by surah name or number, verse reference (`2:255`), Juz (`Juz 30`), or words in the translation or Arabic text
- Settings saved in localStorage: theme (light, sepia, dark), Arabic font, script, font sizes, line spacing, verse numbers, follow-recitation
- Shareable links: `#/2/255`
- Keyboard: `Space` play/pause, `←/→` verse, `Shift+←/→` surah, `Ctrl+K` or `/` search, `Esc` closes panels

## Deploy

The site is hosted on GitHub Pages at https://abhijith1001.github.io/Quran/.
Every push to `main` builds and deploys it through `.github/workflows/deploy.yml`.
`vite.config.js` uses a relative `base`, so the same build also works at a domain root.
