import { API_BASE, LANGUAGE_CODES } from './constants';

/*
 * AlQuran Cloud client.
 * Quran text never changes, so successful responses are kept in the Cache
 * Storage API (cache-first) and in memory for the session. Search results are
 * not persisted.
 */

const CACHE_NAME = 'alquran-api-v1';
const memory = new Map();

export class ApiError extends Error {
  constructor(message, kind, status) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}

async function readCache(url) {
  try {
    if (typeof caches === 'undefined') return null;
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(url);
    return hit ? await hit.json() : null;
  } catch {
    return null;
  }
}

async function writeCache(url, body) {
  try {
    if (typeof caches === 'undefined') return;
    const cache = await caches.open(CACHE_NAME);
    await cache.put(url, new Response(body, { headers: { 'Content-Type': 'application/json' } }));
  } catch {
    /* storage full or unavailable: fine, we just refetch next time */
  }
}

async function load(url, persist) {
  if (persist) {
    const cached = await readCache(url);
    if (cached && cached.code === 200) return cached.data;
  }

  let res;
  try {
    res = await fetch(url);
  } catch {
    throw new ApiError('Could not reach the Quran server. Please check your internet connection.', 'network');
  }

  const body = await res.text();
  let json = null;
  try {
    json = JSON.parse(body);
  } catch {
    /* non-JSON error page */
  }

  if (res.status === 404) {
    throw new ApiError(typeof json?.data === 'string' ? json.data : 'Not found.', 'not_found', 404);
  }
  if (!res.ok || !json || json.code !== 200) {
    throw new ApiError(`The Quran server returned an error (${res.status}). Please try again.`, 'server', res.status);
  }

  if (persist) writeCache(url, body);
  return json.data;
}

function request(path, { persist = true } = {}) {
  const url = API_BASE + path;
  if (!memory.has(url)) {
    const promise = load(url, persist);
    memory.set(url, promise);
    promise.catch(() => memory.delete(url));
  }
  return memory.get(url);
}

/** All 114 surahs: number, name, englishName, englishNameTranslation, numberOfAyahs, revelationType. */
export const fetchSurahList = () => request('/surah');

/** Juz and sajda start points. */
export const fetchMeta = () =>
  request('/meta').then((d) => ({ juzs: d.juzs.references, sajdas: d.sajdas.references }));

/** Translation editions for the supported languages. */
export const fetchTranslationEditions = () =>
  request('/edition?format=text&type=translation').then((list) =>
    list.filter((e) => LANGUAGE_CODES.includes(e.language)),
  );

/** One surah in one edition (Arabic script or translation). */
export const fetchSurah = (surah, edition) => request(`/surah/${surah}/${edition}`);

/** Full-text search. The API answers 404 when nothing matches. */
export async function searchText(query, edition) {
  const term = query.replace(/[/?#%\\]/g, ' ').trim();
  if (!term) return { count: 0, matches: [] };
  try {
    return await request(`/search/${encodeURIComponent(term)}/all/${edition}`, { persist: false });
  } catch (error) {
    if (error.kind === 'not_found') return { count: 0, matches: [] };
    throw error;
  }
}
