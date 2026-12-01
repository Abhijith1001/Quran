import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AUDIO_BASE, AUDIO_CDN_BASE, RECITERS, TOTAL_SURAHS } from '../lib/constants';
import { hasBismillahHeader } from '../lib/quran';

/*
 * Verse-by-verse recitation engine.
 * Each verse is its own audio file, so the verse being heard is always known
 * exactly: highlighting is driven by the track, not by timestamps.
 * Ayah 0 stands for the Bismillah recited before a surah (the 1:1 file).
 *
 * Sources: EveryAyah first, then AlQuran Cloud's CDN (same files) if EveryAyah
 * fails or stalls. Once the backup has worked it is tried first for the rest
 * of the session, so a blocked host doesn't cost a failed request per verse.
 */

const pad = (n) => String(n).padStart(3, '0');
const STALL_MS = 9000;

function everyAyahUrl(reciter, surah, ayah) {
  return ayah === 0
    ? `${AUDIO_BASE}/${reciter}/001001.mp3`
    : `${AUDIO_BASE}/${reciter}/${pad(surah)}${pad(ayah)}.mp3`;
}

/** Position of a verse in the whole Quran (1–6236), as the CDN numbers its files. */
function globalAyahNumber(surahs, surah, ayah) {
  if (ayah === 0) return 1;
  if (!surahs || surahs.length < surah) return null;
  let n = 0;
  for (let i = 0; i < surah - 1; i += 1) n += surahs[i].numberOfAyahs;
  return n + ayah;
}

function cdnUrl(reciterId, surahs, surah, ayah) {
  const cdn = RECITERS.find((r) => r.id === reciterId)?.cdn;
  const number = globalAyahNumber(surahs, surah, ayah);
  return cdn && number ? `${AUDIO_CDN_BASE}/${cdn.bitrate}/${cdn.edition}/${number}.mp3` : null;
}

/** Tiny store so per-frame time updates re-render only the progress bars. */
function createTimeStore() {
  let snapshot = { current: 0, duration: 0 };
  const listeners = new Set();
  return {
    get: () => snapshot,
    set(current, duration) {
      if (current === snapshot.current && duration === snapshot.duration) return;
      snapshot = { current, duration };
      listeners.forEach((l) => l());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function useAudioTime(store) {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

export function useQuranAudio({ surahs, settings, initialTrack = null, onError }) {
  const audioRef = useRef(null);
  const preloadRef = useRef(null);
  const timeStore = useMemo(createTimeStore, []);

  const [track, setTrack] = useState(initialTrack);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [error, setError] = useState(null);

  const trackRef = useRef(initialTrack);
  const loadedRef = useRef(false); // is trackRef's file loaded into the element?
  const wantPlayRef = useRef(false); // does the listener expect sound right now?
  const sourcesRef = useRef([]); // candidate URLs for the current track
  const sourceIdxRef = useRef(0);
  const attemptRef = useRef(0); // bumps on every src change; stale callbacks compare against it
  const stallTimerRef = useRef(0);
  const switchingRef = useRef(false); // src is being swapped; ignore the element's 'pause'
  const preferCdnRef = useRef(false);
  const settingsRef = useRef(settings);
  const surahsRef = useRef(surahs);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    settingsRef.current = settings;
    surahsRef.current = surahs;
    onErrorRef.current = onError;
  });

  const ayahCount = (surah) => surahsRef.current?.[surah - 1]?.numberOfAyahs ?? 0;
  const firstAyah = (surah) => (settingsRef.current.playBismillah && hasBismillahHeader(surah) ? 0 : 1);

  const sourcesFor = useCallback((t) => {
    const { reciter } = settingsRef.current;
    const primary = everyAyahUrl(reciter, t.surah, t.ayah);
    const backup = cdnUrl(reciter, surahsRef.current, t.surah, t.ayah);
    if (!backup) return [primary];
    return preferCdnRef.current ? [backup, primary] : [primary, backup];
  }, []);

  /** What follows `cur`. `manual` = the user pressed next (ignores repeat settings). */
  const computeNext = useCallback((cur, manual) => {
    const { repeat, continuous } = settingsRef.current;
    if (!manual && repeat === 'verse' && cur.ayah !== 0) return cur;
    if (cur.ayah < ayahCount(cur.surah)) return { surah: cur.surah, ayah: cur.ayah + 1 };
    if (!manual && repeat === 'surah') return { surah: cur.surah, ayah: firstAyah(cur.surah) };
    if ((manual || continuous) && cur.surah < TOTAL_SURAHS) {
      return { surah: cur.surah + 1, ayah: firstAyah(cur.surah + 1) };
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearStall = () => {
    clearTimeout(stallTimerRef.current);
    stallTimerRef.current = 0;
  };

  /** Points the element at sources[index] and, if wanted, starts playback. */
  const startSource = useCallback(
    (index) => {
      const audio = audioRef.current;
      const url = sourcesRef.current[index];
      if (!audio || !url) return;
      const attempt = ++attemptRef.current;
      sourceIdxRef.current = index;
      const { playbackRate } = settingsRef.current;
      switchingRef.current = true;
      audio.src = url;
      audio.defaultPlaybackRate = playbackRate;
      audio.playbackRate = playbackRate;
      clearStall();
      if (!wantPlayRef.current) return;

      setPlaying(true);
      setBuffering(true);
      audio.play().catch((err) => {
        // Ignore rejections from an attempt that has since been replaced.
        if (attempt !== attemptRef.current || err?.name === 'AbortError') return;
        if (err?.name === 'NotAllowedError') {
          wantPlayRef.current = false;
          setPlaying(false);
          setBuffering(false);
        }
        // Load failures arrive through the element's 'error' event.
      });
      // A host that never answers doesn't always raise 'error'; give up on it after a while.
      stallTimerRef.current = setTimeout(() => {
        if (attempt === attemptRef.current && audio.readyState < 2) {
          audio.dispatchEvent(new CustomEvent('sourcestall'));
        }
      }, STALL_MS);
    },
    [],
  );

  const load = useCallback(
    (next, autoplay = true) => {
      if (!audioRef.current || !next) return;
      trackRef.current = next;
      loadedRef.current = true;
      wantPlayRef.current = autoplay;
      setTrack(next);
      setError(null);
      timeStore.set(0, 0);
      if (!autoplay) {
        setPlaying(false);
        setBuffering(false);
      }
      sourcesRef.current = sourcesFor(next);
      startSource(0);

      // Warm the browser cache with the following verse to keep gaps short.
      const upcoming = computeNext(next, false);
      if (upcoming && preloadRef.current && (upcoming.surah !== next.surah || upcoming.ayah !== next.ayah)) {
        preloadRef.current.src = sourcesFor(upcoming)[0];
      }
    },
    [computeNext, sourcesFor, startSource, timeStore],
  );

  // Create the single audio element once (one element keeps mobile autoplay working between verses).
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    const preload = new Audio();
    preload.preload = 'auto';
    preload.muted = true;
    audioRef.current = audio;
    preloadRef.current = preload;

    const syncTime = () =>
      timeStore.set(audio.currentTime || 0, Number.isFinite(audio.duration) ? audio.duration : 0);
    const onData = () => {
      switchingRef.current = false;
      clearStall();
    };
    const onPlaying = () => {
      switchingRef.current = false;
      clearStall();
      setBuffering(false);
      setPlaying(true);
    };
    const onPlay = () => setPlaying(true);
    const onWaiting = () => setBuffering(true);
    const onPause = () => {
      if (audio.ended || !loadedRef.current || switchingRef.current) return;
      wantPlayRef.current = false;
      setPlaying(false);
      setBuffering(false);
    };
    const onEnded = () => {
      const cur = trackRef.current;
      const next = cur && computeNext(cur, false);
      if (!next) {
        wantPlayRef.current = false;
        setPlaying(false);
        setBuffering(false);
        return;
      }
      if (next.surah === cur.surah && next.ayah === cur.ayah) {
        audio.currentTime = 0;
        audio.play().catch(() => setPlaying(false));
        return;
      }
      load(next, true);
    };

    const onFailure = (reason) => {
      if (!loadedRef.current || !audio.getAttribute('src')) return;
      switchingRef.current = false;
      clearStall();
      const failedUrl = sourcesRef.current[sourceIdxRef.current];
      const code = audio.error?.code;
      console.warn(
        `[audio] ${reason === 'stall' ? 'no response from' : 'failed to load'} ${failedUrl}` +
          (code ? ` (MediaError ${code}${audio.error?.message ? `: ${audio.error.message}` : ''})` : ''),
      );

      const nextIndex = sourceIdxRef.current + 1;
      if (nextIndex < sourcesRef.current.length) {
        const nextUrl = sourcesRef.current[nextIndex];
        startSource(nextIndex);
        // Remember which host answers; the 'playing' check below confirms it.
        const confirm = () => {
          if (audio.currentSrc === nextUrl || audio.src === nextUrl) {
            preferCdnRef.current = nextUrl.startsWith(AUDIO_CDN_BASE);
          }
        };
        audio.addEventListener('loadeddata', confirm, { once: true });
        return;
      }

      const cur = trackRef.current;
      wantPlayRef.current = false;
      loadedRef.current = false; // the next play() retries from the first source
      setPlaying(false);
      setBuffering(false);
      const where = cur ? (cur.ayah === 0 ? `the Bismillah of surah ${cur.surah}` : `verse ${cur.surah}:${cur.ayah}`) : 'this verse';
      const hasBackup = sourcesRef.current.length > 1;
      let message;
      if (navigator.onLine === false) message = 'You appear to be offline. Recitations need an internet connection.';
      else if (hasBackup) message = `Couldn't load the recitation for ${where} from EveryAyah or the backup server.`;
      else message = `Couldn't load the recitation for ${where} from EveryAyah, and this reciter has no backup source. Try another reciter.`;
      setError(message);
      onErrorRef.current?.(message, 'error');
    };
    const onErr = () => onFailure('error');
    const onStall = () => onFailure('stall');

    const events = [
      ['timeupdate', syncTime],
      ['durationchange', syncTime],
      ['loadedmetadata', syncTime],
      ['loadeddata', onData],
      ['canplay', onData],
      ['playing', onPlaying],
      ['play', onPlay],
      ['waiting', onWaiting],
      ['pause', onPause],
      ['ended', onEnded],
      ['error', onErr],
      ['sourcestall', onStall],
    ];
    events.forEach(([name, fn]) => audio.addEventListener(name, fn));

    return () => {
      events.forEach(([name, fn]) => audio.removeEventListener(name, fn));
      clearStall();
      loadedRef.current = false;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      preload.removeAttribute('src');
    };
  }, [computeNext, load, startSource, timeStore]);

  /* ---------- live settings ---------- */
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.defaultPlaybackRate = settings.playbackRate;
    a.playbackRate = settings.playbackRate;
  }, [settings.playbackRate]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.volume = settings.volume;
    a.muted = settings.muted;
  }, [settings.volume, settings.muted]);

  // Switching reciter restarts the current verse in the new voice.
  const reciterRef = useRef(settings.reciter);
  useEffect(() => {
    if (reciterRef.current === settings.reciter) return;
    reciterRef.current = settings.reciter;
    const a = audioRef.current;
    if (!a || !trackRef.current || !loadedRef.current) return;
    load(trackRef.current, wantPlayRef.current);
  }, [settings.reciter, load]);

  /* ---------- controls ---------- */
  const play = useCallback(() => {
    const audio = audioRef.current;
    const cur = trackRef.current;
    if (!audio || !cur) return;
    if (!loadedRef.current || audio.ended) {
      load(cur, true);
      return;
    }
    wantPlayRef.current = true;
    setPlaying(true);
    audio.play().catch((err) => {
      if (err?.name !== 'AbortError') setPlaying(false);
    });
  }, [load]);

  const pause = useCallback(() => {
    wantPlayRef.current = false;
    switchingRef.current = false;
    clearStall();
    audioRef.current?.pause();
    setPlaying(false);
    setBuffering(false);
  }, []);

  const playAt = useCallback((surah, ayah) => load({ surah, ayah }, true), [load]);

  const playSurah = useCallback(
    (surah) => load({ surah, ayah: firstAyah(surah) }, true),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [load],
  );

  const isRunning = () => wantPlayRef.current;

  const next = useCallback(() => {
    const cur = trackRef.current;
    if (!cur) return;
    const target = computeNext(cur, true);
    if (target) load(target, isRunning());
  }, [computeNext, load]);

  const prev = useCallback(() => {
    const cur = trackRef.current;
    if (!cur) return;
    let target = cur;
    if (cur.ayah > firstAyah(cur.surah)) target = { surah: cur.surah, ayah: cur.ayah - 1 };
    else if (cur.surah > 1 && ayahCount(cur.surah - 1)) target = { surah: cur.surah - 1, ayah: ayahCount(cur.surah - 1) };
    load(target, isRunning());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const jumpSurah = useCallback(
    (delta) => {
      const cur = trackRef.current;
      if (!cur) return;
      const surah = cur.surah + delta;
      if (surah < 1 || surah > TOTAL_SURAHS) return;
      load({ surah, ayah: firstAyah(surah) }, isRunning());
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [load],
  );
  const nextSurah = useCallback(() => jumpSurah(1), [jumpSurah]);
  const prevSurah = useCallback(() => jumpSurah(-1), [jumpSurah]);

  const seek = useCallback(
    (seconds) => {
      const a = audioRef.current;
      if (!a || !Number.isFinite(a.duration)) return;
      a.currentTime = Math.min(Math.max(0, seconds), a.duration);
      timeStore.set(a.currentTime, a.duration);
    },
    [timeStore],
  );

  /* ---------- lock-screen / media keys ---------- */
  useEffect(() => {
    if (!('mediaSession' in navigator) || !track) return;
    const info = surahs?.[track.surah - 1];
    const reciter = RECITERS.find((r) => r.id === settings.reciter);
    const name = info?.englishName ?? `Surah ${track.surah}`;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.ayah === 0 ? `${name} · Bismillah` : `${name} · Ayah ${track.ayah}`,
        artist: reciter?.name ?? '',
        album: 'Al-Quran',
        artwork: [{ src: `${import.meta.env.BASE_URL}favicon.svg`, sizes: 'any', type: 'image/svg+xml' }],
      });
    } catch {
      /* MediaMetadata unsupported */
    }
  }, [track, surahs, settings.reciter]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return undefined;
    const handlers = { play, pause, previoustrack: prev, nexttrack: next };
    Object.entries(handlers).forEach(([action, fn]) => {
      try {
        navigator.mediaSession.setActionHandler(action, fn);
      } catch {
        /* action unsupported */
      }
    });
    return () => {
      Object.keys(handlers).forEach((action) => {
        try {
          navigator.mediaSession.setActionHandler(action, null);
        } catch {
          /* ignore */
        }
      });
    };
  }, [play, pause, prev, next]);

  return {
    track,
    playing,
    buffering,
    error,
    timeStore,
    play,
    pause,
    playAt,
    playSurah,
    next,
    prev,
    nextSurah,
    prevSurah,
    seek,
  };
}
