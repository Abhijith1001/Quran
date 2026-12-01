import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Languages, Pause, Play } from 'lucide-react';
import { fetchSurah } from '../lib/api';
import { VIEW_MODES } from '../lib/constants';
import { copyText, scrollToElement, splitBismillah, stripBom, verseDomId } from '../lib/quran';
import { useAsync } from '../hooks/useAsync';
import VerseCard from './VerseCard';
import { ErrorState, GeometricPattern, IconButton, Ornament, Segmented, Select, Spinner, cx } from './ui';

const rangeLabel = (values, singular, plural) => {
  if (!values.length) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  return min === max ? `${singular} ${min}` : `${plural} ${min}–${max}`;
};

function VerseSkeleton() {
  return (
    <div className="rounded-2xl border border-line bg-surface px-6 pt-4 pb-6" aria-hidden="true">
      <div className="flex justify-between">
        <span className="h-5 w-14 animate-pulse rounded-full bg-surface-2" />
        <span className="h-5 w-32 animate-pulse rounded-full bg-surface-2" />
      </div>
      <span className="mt-6 ml-auto block h-7 w-11/12 animate-pulse rounded-lg bg-surface-2" />
      <span className="mt-3 ml-auto block h-7 w-3/5 animate-pulse rounded-lg bg-surface-2" />
      <span className="mt-6 block h-3.5 w-full animate-pulse rounded bg-surface-2" />
      <span className="mt-2 block h-3.5 w-2/3 animate-pulse rounded bg-surface-2" />
    </div>
  );
}

function SurahBanner({ info, juzLabel, pageLabel, onPlay, playingThis, buffering }) {
  return (
    <section
      className="relative overflow-hidden rounded-3xl px-5 py-7 text-center text-[#F8F6EF] shadow-card sm:px-8 sm:py-9"
      style={{ background: 'linear-gradient(135deg, var(--c-banner-from), var(--c-banner-to))' }}
      aria-labelledby="surah-title"
    >
      <GeometricPattern id="banner-girih" className="text-[#E9D9A6] opacity-[0.09]" />
      <div className="pointer-events-none absolute inset-2 rounded-[1.3rem] border border-[#E9D9A6]/20" aria-hidden="true" />
      <div className="relative">
        <p className="text-[11px] font-bold tracking-[0.24em] text-[#E9D9A6]/80 uppercase">Surah {info.number}</p>
        <p lang="ar" dir="rtl" className="font-quran mt-1 text-4xl leading-[1.9] text-[#F1DFA8] sm:text-5xl sm:leading-[1.8]">
          {stripBom(info.name)}
        </p>
        <h1 id="surah-title" className="text-xl font-extrabold tracking-tight sm:text-2xl">
          {info.englishName}
        </h1>
        <p className="text-sm text-white/70">{info.englishNameTranslation}</p>
        <ul className="mt-4 flex flex-wrap justify-center gap-1.5 text-xs font-semibold" aria-label="Surah details">
          {[info.revelationType, `${info.numberOfAyahs} Ayahs`, juzLabel, pageLabel].filter(Boolean).map((chip) => (
            <li key={chip} className="rounded-full border border-white/15 bg-white/8 px-3 py-1 text-white/85">
              {chip}
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={onPlay}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#C6A45C] px-5 py-2.5 text-sm font-bold text-[#1F2A22] shadow-sm transition-colors hover:bg-[#D4B46E] focus-visible:outline-[#F1DFA8]"
        >
          {playingThis && buffering ? (
            <Spinner className="h-4 w-4" />
          ) : playingThis ? (
            <Pause className="h-4 w-4" fill="currentColor" />
          ) : (
            <Play className="h-4 w-4" fill="currentColor" />
          )}
          {playingThis ? 'Pause recitation' : 'Play surah'}
        </button>
      </div>
    </section>
  );
}

export default function Reader({
  view,
  surahs,
  settings,
  onSettingsChange,
  translationEdition,
  audio,
  bookmarkSet,
  onToggleBookmark,
  onNavigate,
  onPosition,
  onOpenSettings,
  notify,
  scrollRef,
}) {
  const surah = view.surah;
  const wantsTranslation = settings.viewMode !== 'arabic';

  const arabic = useAsync(() => fetchSurah(surah, settings.script), [surah, settings.script]);
  const translation = useAsync(() => fetchSurah(surah, settings.translation), [surah, settings.translation], {
    enabled: wantsTranslation,
  });

  // Data may be stale while a new request is in flight: only use it if it matches.
  const arabicData = arabic.data?.number === surah ? arabic.data : null;
  const translationData =
    translation.data?.number === surah && translation.data?.edition?.identifier === settings.translation
      ? translation.data
      : null;
  const translationStatus = translationData ? 'success' : translation.status === 'error' ? 'error' : 'loading';
  const trMeta = translationData?.edition ?? translationEdition ?? { language: 'en', direction: 'ltr' };

  const info =
    surahs?.[surah - 1] ??
    (arabicData && {
      number: arabicData.number,
      name: arabicData.name,
      englishName: arabicData.englishName,
      englishNameTranslation: arabicData.englishNameTranslation,
      revelationType: arabicData.revelationType,
      numberOfAyahs: arabicData.numberOfAyahs,
    });

  const { verses, bismillah } = useMemo(() => {
    if (!arabicData) return { verses: [], bismillah: null };
    let opening = null;
    const list = arabicData.ayahs.map((a, i) => {
      let text = stripBom(a.text);
      if (i === 0) {
        const split = splitBismillah(arabicData.number, text);
        opening = split.bismillah;
        text = split.text;
      }
      return {
        surah: arabicData.number,
        ayah: a.numberInSurah,
        text,
        juz: a.juz,
        page: a.page,
        hizbQuarter: a.hizbQuarter,
        sajda: a.sajda && typeof a.sajda === 'object' ? a.sajda : null,
      };
    });
    return { verses: list, bismillah: opening };
  }, [arabicData]);

  const translations = useMemo(
    () => (translationData ? translationData.ayahs.map((a) => stripBom(a.text)) : null),
    [translationData],
  );

  const ready = verses.length > 0 && (!wantsTranslation || translationStatus !== 'loading');
  const count = info?.numberOfAyahs ?? verses.length;

  /* ---------- per-surah UI state ---------- */
  const [hidden, setHidden] = useState(() => new Set());
  const [visibleAyah, setVisibleAyah] = useState(view.ayah || 1);
  const [flashAyah, setFlashAyah] = useState(null);
  const lastUserScroll = useRef(0);

  useLayoutEffect(() => {
    setHidden(new Set());
    setVisibleAyah(view.ayah || 1);
    if (!view.ayah && scrollRef.current) scrollRef.current.scrollTop = 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surah]);

  /* ---------- scroll to a requested verse ---------- */
  const handledNonce = useRef(null);
  const shownSurah = useRef(null);
  useEffect(() => {
    if (!ready || handledNonce.current === view.nonce) return undefined;
    handledNonce.current = view.nonce;
    const firstShow = shownSurah.current !== surah;
    shownSurah.current = surah;
    const container = scrollRef.current;
    if (!container) return undefined;

    if (!view.ayah) {
      if (!firstShow) container.scrollTo({ top: 0, behavior: 'smooth' });
      return undefined;
    }
    const el = document.getElementById(verseDomId(surah, view.ayah));
    if (!el) return undefined;
    if (view.flash) setFlashAyah(view.ayah);
    return scrollToElement(container, el, firstShow ? 'auto' : 'smooth');
  }, [ready, view.nonce, view.ayah, view.flash, surah, scrollRef]);

  useEffect(() => {
    if (flashAyah === null) return undefined;
    const id = setTimeout(() => setFlashAyah(null), 1900);
    return () => clearTimeout(id);
  }, [flashAyah]);

  /* ---------- follow the recitation ---------- */
  const activeAyah = audio.track && audio.track.surah === surah ? audio.track.ayah : null;
  useEffect(() => {
    if (activeAyah === null || !ready || !settings.autoScroll || !audio.playing) return;
    if (Date.now() - lastUserScroll.current < 4000) return;
    const el = document.getElementById(verseDomId(surah, activeAyah));
    scrollToElement(scrollRef.current, el, 'smooth');
  }, [activeAyah, ready, settings.autoScroll, audio.playing, surah, scrollRef]);

  // Remember manual scrolling so auto-follow doesn't fight the reader.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const mark = () => {
      lastUserScroll.current = Date.now();
    };
    const onKey = (e) => {
      if (['PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) mark();
    };
    el.addEventListener('wheel', mark, { passive: true });
    el.addEventListener('touchmove', mark, { passive: true });
    el.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('wheel', mark);
      el.removeEventListener('touchmove', mark);
      el.removeEventListener('keydown', onKey);
    };
  }, [scrollRef]);

  /* ---------- reading position ---------- */
  const onPositionRef = useRef(onPosition);
  useEffect(() => {
    onPositionRef.current = onPosition;
  });

  useEffect(() => {
    const root = scrollRef.current;
    if (!ready || !root) return undefined;
    const visible = new Set();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const n = Number(entry.target.dataset.ayah);
          if (entry.isIntersecting) visible.add(n);
          else visible.delete(n);
        }
        if (visible.size) setVisibleAyah(Math.min(...visible));
      },
      { root, rootMargin: '-96px 0px -45% 0px' },
    );
    root.querySelectorAll('[data-ayah]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ready, verses, settings.viewMode, scrollRef]);

  const visibleVerse = verses[visibleAyah - 1];
  useEffect(() => {
    if (visibleVerse) onPositionRef.current?.({ surah, ayah: visibleVerse.ayah, juz: visibleVerse.juz });
  }, [visibleVerse, surah]);

  /* ---------- verse actions ---------- */
  const latest = useRef(null);
  useEffect(() => {
    latest.current = { audio, translations, trMeta, info, onToggleBookmark, notify };
  });

  const handleAction = useCallback(async (type, verse) => {
    const { audio: player, translations: trs, trMeta: meta, info: si, onToggleBookmark: toggleBm, notify: say } = latest.current;
    const ref = `${verse.surah}:${verse.ayah}`;
    const buildText = () => {
      const tr = trs?.[verse.ayah - 1];
      const parts = [verse.text];
      if (tr) parts.push('', tr);
      parts.push('', `— Quran, ${si?.englishName ?? 'Surah'} ${ref}${tr && meta?.englishName ? ` (${meta.englishName})` : ''}`);
      return parts.join('\n');
    };

    switch (type) {
      case 'play': {
        const t = player.track;
        const isThis = t && t.surah === verse.surah && t.ayah === verse.ayah;
        if (isThis && player.playing) player.pause();
        else if (isThis) player.play();
        else player.playAt(verse.surah, verse.ayah);
        break;
      }
      case 'bookmark':
        toggleBm(verse.surah, verse.ayah);
        break;
      case 'copy': {
        const ok = await copyText(buildText());
        say(ok ? `Copied verse ${ref}` : 'Could not copy to clipboard', ok ? 'default' : 'error');
        break;
      }
      case 'share': {
        const url = `${window.location.origin}${window.location.pathname}#/${verse.surah}/${verse.ayah}`;
        const text = buildText();
        if (navigator.share) {
          try {
            await navigator.share({ title: `Quran ${ref}`, text, url });
            return;
          } catch (e) {
            if (e?.name === 'AbortError') return;
          }
        }
        const ok = await copyText(`${text}\n${url}`);
        say(ok ? 'Verse and link copied to share' : 'Sharing is not available here', ok ? 'default' : 'error');
        break;
      }
      case 'toggle-translation':
        setHidden((prev) => {
          const next = new Set(prev);
          if (next.has(verse.ayah)) next.delete(verse.ayah);
          else next.add(verse.ayah);
          return next;
        });
        break;
      default:
    }
  }, []);

  const playingThisSurah = audio.track?.surah === surah && audio.playing;
  const toggleSurahPlayback = () => {
    if (playingThisSurah) audio.pause();
    else if (audio.track?.surah === surah) audio.play();
    else audio.playSurah(surah);
  };

  const juzLabel = rangeLabel([...new Set(verses.map((v) => v.juz))], 'Juz', 'Juz');
  const pageLabel = rangeLabel([...new Set(verses.map((v) => v.page))], 'Page', 'Pages');
  const progress = count ? Math.round((visibleAyah / count) * 100) : 0;
  const prevInfo = surahs?.[surah - 2];
  const nextInfo = surahs?.[surah];
  const translatorName = trMeta?.englishName;

  return (
    <>
      {/* Sticky toolbar */}
      <div data-toolbar className="sticky top-0 z-20 border-b border-line bg-page/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center gap-1.5 px-3 pt-2 pb-1.5 sm:gap-2 sm:px-6">
          <IconButton label="Previous surah" disabled={surah <= 1} onClick={() => onNavigate(surah - 1)}>
            <ChevronLeft className="h-5 w-5" />
          </IconButton>
          <Select
            className="min-w-0 flex-1 md:max-w-60"
            label="Choose surah"
            value={surah}
            onChange={(v) => onNavigate(Number(v))}
            disabled={!surahs}
          >
            {surahs ? (
              surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.englishName}
                </option>
              ))
            ) : (
              <option value={surah}>Surah {surah}</option>
            )}
          </Select>
          <IconButton label="Next surah" disabled={surah >= 114} onClick={() => onNavigate(surah + 1)}>
            <ChevronRight className="h-5 w-5" />
          </IconButton>
          <Select
            className="w-[6.75rem] shrink-0"
            label="Go to verse"
            value={visibleAyah}
            onChange={(v) => onNavigate(surah, Number(v), { flash: true })}
            disabled={!verses.length}
          >
            {Array.from({ length: count || 1 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                Verse {i + 1}
              </option>
            ))}
          </Select>
          <Segmented
            className="ml-auto hidden md:flex"
            size="sm"
            label="Reading mode"
            value={settings.viewMode}
            options={VIEW_MODES}
            onChange={(v) => onSettingsChange({ viewMode: v })}
          />
        </div>
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-3 pb-2 sm:px-6">
          <div
            className="h-1 flex-1 overflow-hidden rounded-full bg-line"
            role="progressbar"
            aria-label="Reading progress in this surah"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div className="h-full rounded-full bg-gold transition-[width] duration-300" style={{ width: `${progress}%` }} />
          </div>
          <span className="shrink-0 text-[11px] font-semibold text-muted tabular-nums">
            {visibleVerse ? (
              <>
                Juz {visibleVerse.juz}
                <span className="hidden sm:inline"> · Hizb {Math.ceil(visibleVerse.hizbQuarter / 4)}</span> · Page{' '}
                {visibleVerse.page} · {progress}%
              </>
            ) : (
              'Loading…'
            )}
          </span>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-3 pt-5 pb-20 sm:px-6">
        {info ? (
          <SurahBanner
            info={info}
            juzLabel={juzLabel}
            pageLabel={pageLabel}
            onPlay={toggleSurahPlayback}
            playingThis={playingThisSurah}
            buffering={audio.buffering}
          />
        ) : (
          <div className="h-64 animate-pulse rounded-3xl bg-surface-2" aria-hidden="true" />
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <Segmented
            className="w-full md:hidden"
            size="sm"
            label="Reading mode"
            value={settings.viewMode}
            options={VIEW_MODES}
            onChange={(v) => onSettingsChange({ viewMode: v })}
          />
          {wantsTranslation && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex max-w-full items-center gap-2 rounded-full px-1 text-xs text-muted hover:text-ink"
            >
              <Languages className="h-3.5 w-3.5 shrink-0 text-gold-ink" />
              <span className="truncate">
                Translation: <span className="font-semibold text-ink">{translatorName ?? settings.translation}</span>
              </span>
              <span className="shrink-0 font-semibold text-accent underline-offset-2 hover:underline">Change</span>
            </button>
          )}
        </div>

        {wantsTranslation && translationStatus === 'error' && (
          <div className="mt-4">
            <ErrorState
              compact
              title="Translation couldn't be loaded"
              message={translation.error?.message}
              onRetry={translation.retry}
            />
          </div>
        )}

        <div className="mt-4 space-y-3">
          {arabic.status === 'error' && !arabicData ? (
            <ErrorState title="Couldn't load this surah" message={arabic.error?.message} onRetry={arabic.retry} />
          ) : !arabicData ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading verses">
              {Array.from({ length: 4 }, (_, i) => (
                <VerseSkeleton key={i} />
              ))}
            </div>
          ) : (
            <>
              {bismillah && (
                <div
                  id={verseDomId(surah, 0)}
                  className={cx(
                    'scroll-mt-24 rounded-2xl px-3 py-3 text-center transition-colors',
                    activeAyah === 0 && 'bg-active ring-1 ring-primary/30',
                  )}
                >
                  <div className="flex items-center justify-center gap-3 sm:gap-5">
                    <Ornament flip className="max-sm:hidden" />
                    <p
                      lang="ar"
                      dir="rtl"
                      className="font-arabic text-accent"
                      style={{ fontSize: 'calc(var(--arabic-size) * 0.95)', lineHeight: 2 }}
                    >
                      {bismillah}
                    </p>
                    <Ornament className="max-sm:hidden" />
                  </div>
                </div>
              )}
              {verses.map((v, i) => {
                const isActive = activeAyah === v.ayah;
                return (
                  <VerseCard
                    key={v.ayah}
                    verse={v}
                    translation={translations?.[i]}
                    translationStatus={translationStatus}
                    translationLang={trMeta.language}
                    translationDir={trMeta.direction}
                    viewMode={settings.viewMode}
                    showNumbers={settings.showVerseNumbers}
                    isActive={isActive}
                    isPlaying={isActive && audio.playing}
                    isBuffering={isActive && audio.buffering}
                    isBookmarked={bookmarkSet.has(`${surah}:${v.ayah}`)}
                    translationHidden={hidden.has(v.ayah)}
                    flash={flashAyah === v.ayah}
                    juzStart={i > 0 && v.juz !== verses[i - 1].juz}
                    onAction={handleAction}
                  />
                );
              })}
            </>
          )}
        </div>

        {arabicData && (
          <nav className="mt-8 grid gap-3 sm:grid-cols-2" aria-label="Surah navigation">
            {prevInfo ? (
              <button
                type="button"
                onClick={() => onNavigate(surah - 1)}
                className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-left transition-colors hover:border-gold/60"
              >
                <ArrowLeft className="h-5 w-5 shrink-0 text-gold-ink" />
                <span className="min-w-0">
                  <span className="block text-xs text-muted">Previous surah</span>
                  <span className="block truncate font-bold text-ink">
                    {prevInfo.number}. {prevInfo.englishName}
                  </span>
                </span>
              </button>
            ) : (
              <span className="hidden sm:block" />
            )}
            {nextInfo && (
              <button
                type="button"
                onClick={() => onNavigate(surah + 1)}
                className="flex items-center justify-end gap-3 rounded-2xl border border-line bg-surface p-4 text-right transition-colors hover:border-gold/60"
              >
                <span className="min-w-0">
                  <span className="block text-xs text-muted">Next surah</span>
                  <span className="block truncate font-bold text-ink">
                    {nextInfo.number}. {nextInfo.englishName}
                  </span>
                </span>
                <ArrowRight className="h-5 w-5 shrink-0 text-gold-ink" />
              </button>
            )}
          </nav>
        )}
      </div>
    </>
  );
}
