import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Header from './components/Header';
import SurahSidebar from './components/SurahSidebar';
import Reader from './components/Reader';
import { MiniPlayer, PlayerCard } from './components/Player';
import SettingsPanel from './components/SettingsPanel';
import Sheet from './components/Sheet';
import { cx } from './components/ui';
import { fetchMeta, fetchSurahList, fetchTranslationEditions } from './lib/api';
import { ARABIC_FONTS, DEFAULT_SETTINGS, FALLBACK_TRANSLATIONS, LIMITS, RECITERS, STORAGE_KEYS, TOTAL_SURAHS } from './lib/constants';
import { useAsync } from './hooks/useAsync';
import { useMediaQuery } from './hooks/useMediaQuery';
import { readStorage, usePersistentState } from './hooks/usePersistentState';
import { useQuranAudio } from './hooks/useQuranAudio';
import { useToast } from './hooks/useToast';

const loadSearch = () => import('./components/SearchDialog');
const SearchDialog = lazy(loadSearch);

const clamp = (v, [min, max]) => Math.min(max, Math.max(min, v));

function parseHash() {
  const m = window.location.hash.match(/^#\/?(\d{1,3})(?:[/:](\d{1,3}))?/);
  if (!m) return null;
  const surah = Number(m[1]);
  if (surah < 1 || surah > TOTAL_SURAHS) return null;
  const ayah = m[2] ? Number(m[2]) : null;
  return { surah, ayah: ayah && ayah > 0 ? ayah : null };
}

function initialView() {
  const fromHash = parseHash();
  if (fromHash) return { ...fromHash, flash: !!fromHash.ayah, nonce: 0 };
  const last = readStorage(STORAGE_KEYS.lastRead, null);
  if (last?.surah >= 1 && last.surah <= TOTAL_SURAHS) {
    return { surah: last.surah, ayah: last.ayah > 1 ? last.ayah : null, flash: false, nonce: 0 };
  }
  return { surah: 1, ayah: null, flash: false, nonce: 0 };
}

function sanitizeSettings(s) {
  return {
    ...s,
    arabicSize: clamp(Number(s.arabicSize) || DEFAULT_SETTINGS.arabicSize, LIMITS.arabicSize),
    translationSize: clamp(Number(s.translationSize) || DEFAULT_SETTINGS.translationSize, LIMITS.translationSize),
    lineHeight: clamp(Number(s.lineHeight) || DEFAULT_SETTINGS.lineHeight, LIMITS.lineHeight),
    volume: clamp(Number.isFinite(s.volume) ? s.volume : DEFAULT_SETTINGS.volume, [0, 1]),
    reciter: RECITERS.some((r) => r.id === s.reciter) ? s.reciter : DEFAULT_SETTINGS.reciter,
  };
}

export default function App() {
  const [rawSettings, setSettings] = usePersistentState(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
  const settings = useMemo(() => sanitizeSettings(rawSettings), [rawSettings]);
  const updateSettings = useCallback((patch) => setSettings((s) => ({ ...s, ...patch })), [setSettings]);

  const [bookmarks, setBookmarks] = usePersistentState(STORAGE_KEYS.bookmarks, []);
  const [lastRead, setLastRead] = usePersistentState(STORAGE_KEYS.lastRead, null);
  const [panelOpen, setPanelOpen] = usePersistentState(STORAGE_KEYS.panel, true);
  const [savedTrack] = useState(() => readStorage(STORAGE_KEYS.track, null));
  const { toast, notify } = useToast();

  const surahList = useAsync(fetchSurahList, []);
  const meta = useAsync(fetchMeta, []);
  const editionsReq = useAsync(fetchTranslationEditions, []);
  const surahs = surahList.data;
  const editions = editionsReq.data?.length ? editionsReq.data : FALLBACK_TRANSLATIONS;
  const translationEdition = editions.find((e) => e.identifier === settings.translation);

  const isLG = useMediaQuery('(min-width: 1024px)');
  const isXL = useMediaQuery('(min-width: 1280px)');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sheet, setSheet] = useState(null); // 'player' | 'settings' | null
  const [searchOpen, setSearchOpen] = useState(false);
  const scrollRef = useRef(null);

  // Fetch the search chunk once the page is idle so the dialog opens instantly.
  useEffect(() => {
    const id = setTimeout(loadSearch, 2500);
    return () => clearTimeout(id);
  }, []);

  /* ---------- theme & typography ---------- */
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    const color = getComputedStyle(document.documentElement).getPropertyValue('--c-header').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color || '#145C43');
  }, [settings.theme]);

  const typography = useMemo(() => {
    const font = ARABIC_FONTS.find((f) => f.id === settings.arabicFont) ?? ARABIC_FONTS[0];
    return {
      '--arabic-font': font.family,
      '--arabic-size': `${settings.arabicSize}px`,
      '--arabic-leading': settings.lineHeight,
      '--translation-size': `${settings.translationSize}px`,
      '--translation-leading': Math.min(2.1, Math.max(1.45, 0.4 + 0.55 * settings.lineHeight)).toFixed(2),
    };
  }, [settings.arabicFont, settings.arabicSize, settings.lineHeight, settings.translationSize]);

  /* ---------- navigation (hash routes: #/surah or #/surah/ayah) ---------- */
  const [view, setView] = useState(initialView);

  useEffect(() => {
    if (!parseHash()) window.history.replaceState(null, '', `#/${view.surah}`);
    const onPop = () => {
      const v = parseHash();
      if (v) setView({ ...v, flash: !!v.ayah, nonce: Date.now() });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navigate = useCallback((surah, ayah = null, { flash = !!ayah } = {}) => {
    if (!(surah >= 1 && surah <= TOTAL_SURAHS)) return;
    setView({ surah, ayah, flash, nonce: Date.now() });
    const hash = ayah ? `#/${surah}/${ayah}` : `#/${surah}`;
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
    setDrawerOpen(false);
  }, []);

  useEffect(() => {
    const info = surahs?.[view.surah - 1];
    document.title = info ? `${info.englishName} (${info.englishNameTranslation}) · Al-Quran` : 'Al-Quran · Read & Listen';
  }, [view.surah, surahs]);

  /* ---------- reading position ---------- */
  const positionTimer = useRef(null);
  const [position, setPosition] = useState(null);
  const onPosition = useCallback(
    (pos) => {
      setPosition(pos);
      clearTimeout(positionTimer.current);
      positionTimer.current = setTimeout(() => setLastRead(pos), 600);
    },
    [setLastRead],
  );
  const currentJuz = position?.surah === view.surah ? position.juz : lastRead?.surah === view.surah ? lastRead.juz : null;

  /* ---------- audio ---------- */
  const audio = useQuranAudio({ surahs, settings, initialTrack: savedTrack, onError: notify });

  useEffect(() => {
    if (audio.track) {
      try {
        localStorage.setItem(STORAGE_KEYS.track, JSON.stringify(audio.track));
      } catch {
        /* ignore */
      }
    }
  }, [audio.track]);

  const togglePlay = useCallback(() => {
    if (audio.playing) audio.pause();
    else if (audio.track) audio.play();
    else audio.playSurah(view.surah);
  }, [audio, view.surah]);

  // When the recitation moves on to the next surah, bring the reader along.
  const prevAudioSurah = useRef(audio.track?.surah ?? null);
  useEffect(() => {
    const s = audio.track?.surah ?? null;
    const before = prevAudioSurah.current;
    prevAudioSurah.current = s;
    if (s && before && s !== before && before === view.surah && settings.autoScroll && audio.playing) {
      navigate(s, null, { flash: false });
    }
  }, [audio.track?.surah, audio.playing, settings.autoScroll, view.surah, navigate]);

  const locatePlaying = useCallback(() => {
    const t = audio.track;
    if (!t) return;
    navigate(t.surah, t.ayah || null, { flash: true });
    setSheet(null);
  }, [audio.track, navigate]);

  /* ---------- bookmarks ---------- */
  const bookmarkSet = useMemo(() => new Set(bookmarks.map((b) => `${b.surah}:${b.ayah}`)), [bookmarks]);
  const toggleBookmark = useCallback(
    (surah, ayah) => {
      const key = `${surah}:${ayah}`;
      const exists = bookmarkSet.has(key);
      setBookmarks((list) =>
        exists ? list.filter((b) => `${b.surah}:${b.ayah}` !== key) : [{ surah, ayah, at: Date.now() }, ...list],
      );
      notify(exists ? `Removed ${key} from saved verses` : `Saved verse ${key}`);
    },
    [bookmarkSet, setBookmarks, notify],
  );
  const removeBookmark = useCallback(
    (surah, ayah) => setBookmarks((list) => list.filter((b) => !(b.surah === surah && b.ayah === ayah))),
    [setBookmarks],
  );

  /* ---------- panels ---------- */
  const openSettings = useCallback(() => {
    if (isXL) setPanelOpen((open) => !open);
    else setSheet('settings');
  }, [isXL, setPanelOpen]);
  const expandPlayer = useCallback(() => {
    if (isXL) setPanelOpen(true);
    else setSheet('player');
  }, [isXL, setPanelOpen]);
  const closeSheet = useCallback(() => setSheet(null), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  /* ---------- keyboard shortcuts ---------- */
  const keyState = useRef(null);
  useEffect(() => {
    keyState.current = { togglePlay, audio, navigate, surah: view.surah };
  });
  useEffect(() => {
    const onKey = (e) => {
      const { togglePlay: toggle, audio: player, navigate: go, surah } = keyState.current;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || t.closest('input, textarea, select'))) return;
      const onControl = t instanceof HTMLElement && t.closest('button, a, [role="switch"], [role="radio"]');

      if (e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === ' ' && !onControl) {
        e.preventDefault();
        toggle();
      } else if (e.key === 'ArrowRight' && e.shiftKey) {
        e.preventDefault();
        go(surah + 1);
      } else if (e.key === 'ArrowLeft' && e.shiftKey) {
        e.preventDefault();
        go(surah - 1);
      } else if (e.key === 'ArrowRight' && player.track) {
        e.preventDefault();
        player.next();
      } else if (e.key === 'ArrowLeft' && player.track) {
        e.preventDefault();
        player.prev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const reciterName = RECITERS.find((r) => r.id === settings.reciter)?.name ?? '';
  const showMiniPlayer = !isXL || !panelOpen;

  const sidebar = (
    <SurahSidebar
      surahList={surahList}
      meta={meta}
      bookmarks={bookmarks}
      currentSurah={view.surah}
      currentJuz={currentJuz}
      playingSurah={audio.track?.surah}
      onSelectSurah={(n) => navigate(n)}
      onGoTo={(s, a) => navigate(s, a, { flash: true })}
      onRemoveBookmark={removeBookmark}
    />
  );

  const playerCard = (
    <PlayerCard
      audio={audio}
      surahs={surahs}
      viewSurah={view.surah}
      settings={settings}
      onSettingsChange={updateSettings}
      onTogglePlay={togglePlay}
      onLocate={locatePlaying}
    />
  );

  const settingsPanel = (
    <SettingsPanel
      settings={settings}
      onChange={updateSettings}
      editions={editions}
      editionsStatus={editionsReq.status}
    />
  );

  return (
    <div className="flex h-dvh flex-col bg-page text-ink" style={typography}>
      <a href="#reader" className="skip-link" onClick={(e) => { e.preventDefault(); scrollRef.current?.focus(); }}>
        Skip to verses
      </a>

      <Header
        theme={settings.theme}
        onThemeChange={(theme) => updateSettings({ theme })}
        onOpenMenu={() => setDrawerOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenSettings={openSettings}
        settingsOpen={isXL ? panelOpen : sheet === 'settings'}
      />

      <div className="flex min-h-0 flex-1">
        {isLG && (
          <aside className="flex w-80 shrink-0 flex-col border-r border-line bg-surface" aria-label="Surah list">
            {sidebar}
          </aside>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <main id="reader" ref={scrollRef} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto focus:outline-none">
            <Reader
              view={view}
              surahs={surahs}
              settings={settings}
              onSettingsChange={updateSettings}
              translationEdition={translationEdition}
              audio={audio}
              bookmarkSet={bookmarkSet}
              onToggleBookmark={toggleBookmark}
              onNavigate={navigate}
              onPosition={onPosition}
              onOpenSettings={() => (isXL ? setPanelOpen(true) : setSheet('settings'))}
              notify={notify}
              scrollRef={scrollRef}
            />
          </main>
          {showMiniPlayer && (
            <MiniPlayer
              audio={audio}
              surahs={surahs}
              viewSurah={view.surah}
              reciterName={reciterName}
              onTogglePlay={togglePlay}
              onExpand={expandPlayer}
              onLocate={locatePlaying}
            />
          )}
        </div>

        {isXL && panelOpen && (
          <aside className="w-[22rem] shrink-0 space-y-4 overflow-y-auto border-l border-line bg-page p-4" aria-label="Player and settings">
            {playerCard}
            {settingsPanel}
          </aside>
        )}
      </div>

      {!isLG && (
        <Sheet open={drawerOpen} onClose={closeDrawer} side="left" title="Surahs">
          {sidebar}
        </Sheet>
      )}
      {!isXL && (
        <>
          <Sheet open={sheet === 'player'} onClose={closeSheet} title="Recitation">
            <div className="px-3">{playerCard}</div>
          </Sheet>
          <Sheet open={sheet === 'settings'} onClose={closeSheet} title="Settings">
            <div className="px-3">{settingsPanel}</div>
          </Sheet>
        </>
      )}

      {searchOpen && (
        <Suspense fallback={null}>
          <SearchDialog
            onClose={closeSearch}
            surahs={surahs}
            juzRefs={meta.data?.juzs}
            translation={settings.translation}
            onGo={navigate}
          />
        </Suspense>
      )}

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4">
        {toast && (
          <div
            key={toast.id}
            className={cx(
              'anim-pop rounded-full px-4 py-2 text-sm font-semibold shadow-lg',
              toast.tone === 'error' ? 'bg-[#7A2E1F] text-white' : 'bg-ink text-page',
            )}
          >
            {toast.message}
          </div>
        )}
      </div>
    </div>
  );
}
