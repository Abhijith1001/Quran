const BOM_RE = /﻿/g;
// Harakat, Quranic annotation marks, superscript alef and tatweel.
const ARABIC_MARKS_RE = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
export const ARABIC_SCRIPT_RE = /[؀-ۿݐ-ݿࢠ-ࣿ]/;

/** Removes the byte-order mark the API includes at the start of 1:1. */
export const stripBom = (text = '') => text.replace(BOM_RE, '');

/** Diacritic-insensitive form, used only for comparisons (never displayed). */
export function normalizeArabic(text = '') {
  return stripBom(text)
    .replace(ARABIC_MARKS_RE, '')
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();
}

/** Every surah except Al-Fatihah (where it is verse 1) and At-Tawbah opens with a Bismillah. */
export const hasBismillahHeader = (surah) => surah !== 1 && surah !== 9;

/**
 * AlQuran Cloud prefixes verse 1 of each surah with the Bismillah. Split it out
 * so it can be shown as the surah's opening line, keeping the API's exact
 * characters for both parts.
 */
export function splitBismillah(surah, text) {
  const clean = stripBom(text);
  if (!hasBismillahHeader(surah)) return { bismillah: null, text: clean };
  const words = clean.split(' ');
  if (words.length > 4 && normalizeArabic(words[0]) === 'بسم') {
    return { bismillah: words.slice(0, 4).join(' '), text: words.slice(4).join(' ') };
  }
  return { bismillah: null, text: clean };
}

/** "سُورَةُ ٱلْفَاتِحَةِ" → "ٱلْفَاتِحَةِ" for compact lists. */
export function shortArabicName(name = '') {
  const words = stripBom(name).split(' ');
  if (words.length > 1 && normalizeArabic(words[0]) === 'سوره') return words.slice(1).join(' ');
  return name;
}

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const toArabicDigits = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[d]);

export const verseDomId = (surah, ayah) => (ayah === 0 ? `bismillah-${surah}` : `ayah-${surah}-${ayah}`);

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

const ARTICLES = new Set(['al', 'an', 'ar', 'as', 'at', 'ad', 'adh', 'az', 'ash', 'ath', 'aal', 'ai']);

/** Loose Latin key so "baqarah", "Al-Baqara" and "al baqara" all match. */
export function latinKey(text = '', { keepArticle = false } = {}) {
  let tokens = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’`ʿʾ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  if (!keepArticle && tokens.length > 1 && ARTICLES.has(tokens[0])) tokens = tokens.slice(1);
  return tokens
    .join('')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/([a-z])\1+/g, '$1')
    .replace(/ah$/, 'a');
}

/** Ranked surah matches for a free-text query (name, meaning, number or Arabic name). */
export function matchSurahs(surahs, query, limit = 114) {
  if (!surahs) return [];
  const q = query.trim();
  if (!q) return surahs.slice(0, limit);
  const results = [];
  const num = /^\d{1,3}$/.test(q) ? Number(q) : null;
  const isArabic = ARABIC_SCRIPT_RE.test(q);
  const qKey = latinKey(q);
  const qFull = latinKey(q, { keepArticle: true });
  const qAr = isArabic ? normalizeArabic(q) : '';
  const qLower = q.toLowerCase();

  for (const s of surahs) {
    let score = 0;
    if (num !== null) {
      if (s.number === num) score = 100;
      else if (String(s.number).startsWith(q)) score = 40;
    } else if (isArabic) {
      const name = normalizeArabic(s.name);
      if (name.includes(qAr)) score = name.endsWith(qAr) ? 80 : 60;
    } else {
      const key = latinKey(s.englishName);
      const full = latinKey(s.englishName, { keepArticle: true });
      if (qKey && key === qKey) score = 95;
      else if (qKey && key.startsWith(qKey)) score = 80;
      else if (qKey && (key.includes(qKey) || full.includes(qFull))) score = 60;
      else if (s.englishNameTranslation.toLowerCase().includes(qLower)) score = 50;
    }
    if (score) results.push({ s, score });
  }
  results.sort((a, b) => b.score - a.score || a.s.number - b.s.number);
  return results.slice(0, limit).map((r) => r.s);
}

function targetScrollTop(container, el) {
  const toolbar = container.querySelector('[data-toolbar]')?.offsetHeight ?? 64;
  const cRect = container.getBoundingClientRect();
  const eRect = el.getBoundingClientRect();
  const available = cRect.height - toolbar;
  const offset = eRect.top - cRect.top + container.scrollTop;
  const top =
    eRect.height > available * 0.8
      ? offset - toolbar - 12
      : offset - toolbar - Math.max(12, (available - eRect.height) / 2.4);
  return Math.max(0, Math.min(top, container.scrollHeight - container.clientHeight));
}

/**
 * Scrolls an element inside a scroll container, centring it below the sticky toolbar.
 * Off-screen verses use estimated heights (content-visibility), so a long smooth
 * scroll would drift as verses render on the way. Long jumps are therefore made
 * instantly and re-measured for a few frames until the position settles.
 * Returns a cancel function.
 */
export function scrollToElement(container, el, behavior = 'smooth') {
  if (!container || !el) return () => {};
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const top = targetScrollTop(container, el);
  const far = Math.abs(top - container.scrollTop) > container.clientHeight * 1.5;

  if (behavior === 'smooth' && !far && !reduce) {
    container.scrollTo({ top, behavior: 'smooth' });
    return () => {};
  }

  let frames = 0;
  let raf = 0;
  const settle = () => {
    const next = targetScrollTop(container, el);
    if (Math.abs(container.scrollTop - next) > 1) container.scrollTop = next;
    if (++frames < 10) raf = requestAnimationFrame(settle);
  };
  settle();
  return () => cancelAnimationFrame(raf);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
