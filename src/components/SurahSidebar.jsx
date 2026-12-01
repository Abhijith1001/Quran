import { useEffect, useMemo, useRef, useState } from 'react';
import { AudioLines, Bookmark, Search, Trash2, X } from 'lucide-react';
import { matchSurahs, shortArabicName } from '../lib/quran';
import { ErrorState, IconButton, NumberBadge, Segmented, cx } from './ui';

const TABS = [
  { id: 'surah', label: 'Surah' },
  { id: 'juz', label: 'Juz' },
  { id: 'saved', label: 'Saved' },
];

function SkeletonRows() {
  return (
    <div className="space-y-1 p-2" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className="flex animate-pulse items-center gap-3 rounded-xl px-3 py-3">
          <span className="h-7 w-7 rounded-md bg-surface-2" />
          <span className="flex-1 space-y-2">
            <span className="block h-3 w-28 rounded bg-surface-2" />
            <span className="block h-2.5 w-20 rounded bg-surface-2" />
          </span>
          <span className="h-4 w-12 rounded bg-surface-2" />
        </div>
      ))}
    </div>
  );
}

export default function SurahSidebar({
  surahList,
  meta,
  bookmarks,
  currentSurah,
  currentJuz,
  playingSurah,
  onSelectSurah,
  onGoTo,
  onRemoveBookmark,
}) {
  const [tab, setTab] = useState('surah');
  const [filter, setFilter] = useState('');
  const listRef = useRef(null);
  const surahs = surahList.data;

  const filtered = useMemo(() => matchSurahs(surahs, filter), [surahs, filter]);

  // Keep the current surah visible in the list.
  useEffect(() => {
    if (tab !== 'surah' || filter) return;
    const el = listRef.current?.querySelector('[aria-current="page"]');
    el?.scrollIntoView({ block: 'nearest' });
  }, [currentSurah, tab, filter, surahs]);

  const sortedBookmarks = useMemo(
    () => [...bookmarks].sort((a, b) => a.surah - b.surah || a.ayah - b.ayah),
    [bookmarks],
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 space-y-3 border-b border-line p-3">
        <Segmented value={tab} options={TABS} onChange={setTab} label="Browse by" />
        {tab === 'surah' && (
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter by name or number"
              aria-label="Filter surahs"
              className="w-full rounded-xl border border-line bg-surface py-2 pr-9 pl-9 text-sm text-ink placeholder:text-muted/80 focus:border-gold/70 focus:outline-none"
            />
            {filter && (
              <IconButton
                size="sm"
                label="Clear filter"
                className="absolute top-1/2 right-1 -translate-y-1/2"
                onClick={() => setFilter('')}
              >
                <X className="h-4 w-4" />
              </IconButton>
            )}
          </div>
        )}
      </div>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto">
        {tab === 'surah' && (
          <>
            {surahList.status === 'loading' && !surahs && <SkeletonRows />}
            {surahList.status === 'error' && !surahs && (
              <div className="p-3">
                <ErrorState compact title="Couldn't load surahs" message={surahList.error?.message} onRetry={surahList.retry} />
              </div>
            )}
            {surahs && filtered.length === 0 && (
              <p className="p-6 text-center text-sm text-muted">No surah matches “{filter}”.</p>
            )}
            {surahs && (
              <ul className="space-y-0.5 p-2" aria-label="Surahs">
                {filtered.map((s) => {
                  const active = s.number === currentSurah;
                  return (
                    <li key={s.number}>
                      <button
                        type="button"
                        onClick={() => onSelectSurah(s.number)}
                        aria-current={active ? 'page' : undefined}
                        className={cx(
                          'group relative flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors',
                          active ? 'bg-soft' : 'hover:bg-surface-2',
                        )}
                      >
                        {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-gold" aria-hidden="true" />}
                        <NumberBadge n={s.number} active={active} />
                        <span className="min-w-0 flex-1">
                          <span className={cx('flex items-center gap-1.5 truncate text-sm font-bold', active ? 'text-accent' : 'text-ink')}>
                            <span className="truncate">{s.englishName}</span>
                            {playingSurah === s.number && (
                              <AudioLines className="h-3.5 w-3.5 shrink-0 text-gold" aria-label="Now playing" />
                            )}
                          </span>
                          <span className="block truncate text-xs text-muted">{s.englishNameTranslation}</span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end">
                          <span lang="ar" dir="rtl" className={cx('font-amiri text-[17px] leading-7', active ? 'text-accent' : 'text-ink/85')}>
                            {shortArabicName(s.name)}
                          </span>
                          <span className="text-[11px] text-muted">{s.numberOfAyahs} ayahs</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}

        {tab === 'juz' && (
          <>
            {meta.status === 'loading' && !meta.data && <SkeletonRows />}
            {meta.status === 'error' && !meta.data && (
              <div className="p-3">
                <ErrorState compact title="Couldn't load Juz list" message={meta.error?.message} onRetry={meta.retry} />
              </div>
            )}
            {meta.data && (
              <ul className="space-y-0.5 p-2" aria-label="Juz">
                {meta.data.juzs.map((ref, i) => {
                  const juz = i + 1;
                  const active = juz === currentJuz;
                  const name = surahs?.[ref.surah - 1]?.englishName ?? `Surah ${ref.surah}`;
                  return (
                    <li key={juz}>
                      <button
                        type="button"
                        onClick={() => onGoTo(ref.surah, ref.ayah)}
                        aria-current={active ? 'true' : undefined}
                        className={cx(
                          'relative flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors',
                          active ? 'bg-soft' : 'hover:bg-surface-2',
                        )}
                      >
                        {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-gold" aria-hidden="true" />}
                        <NumberBadge n={juz} active={active} />
                        <span className="min-w-0 flex-1">
                          <span className={cx('block text-sm font-bold', active ? 'text-accent' : 'text-ink')}>Juz {juz}</span>
                          <span className="block truncate text-xs text-muted">
                            Starts at {name} {ref.surah}:{ref.ayah}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}

        {tab === 'saved' && (
          <>
            {sortedBookmarks.length === 0 ? (
              <div className="flex flex-col items-center gap-2 p-8 text-center">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-gold-soft text-gold-ink">
                  <Bookmark className="h-5 w-5" />
                </span>
                <p className="font-bold text-ink">No saved verses yet</p>
                <p className="text-sm text-muted">Tap the bookmark icon on any verse to keep it here.</p>
              </div>
            ) : (
              <ul className="space-y-0.5 p-2" aria-label="Saved verses">
                {sortedBookmarks.map((b) => {
                  const s = surahs?.[b.surah - 1];
                  return (
                    <li key={`${b.surah}:${b.ayah}`} className="group flex items-center gap-1 rounded-xl hover:bg-surface-2">
                      <button
                        type="button"
                        onClick={() => onGoTo(b.surah, b.ayah)}
                        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2.5 py-2 text-left"
                      >
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold-soft text-gold-ink">
                          <Bookmark className="h-4 w-4" fill="currentColor" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-bold text-ink">{s?.englishName ?? `Surah ${b.surah}`}</span>
                          <span className="block text-xs text-muted">
                            Verse {b.surah}:{b.ayah}
                          </span>
                        </span>
                      </button>
                      <IconButton
                        size="sm"
                        label={`Remove saved verse ${b.surah}:${b.ayah}`}
                        className="mr-1.5"
                        onClick={() => onRemoveBookmark(b.surah, b.ayah)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </IconButton>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
