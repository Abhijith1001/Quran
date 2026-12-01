import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, CornerDownLeft, Hash, Layers, Search, X } from 'lucide-react';
import { searchText } from '../lib/api';
import { ARABIC_SCRIPT_RE, matchSurahs, shortArabicName, stripBom } from '../lib/quran';
import { IconButton, Spinner, cx } from './ui';

const SCRIPT_EDITIONS = [
  { re: /[ഀ-ൿ]/, lang: 'ml', fallback: 'ml.abdulhameed' },
  { re: /[஀-௿]/, lang: 'ta', fallback: 'ta.tamil' },
  { re: /[ऀ-ॿ]/, lang: 'hi', fallback: 'hi.hindi' },
];

/** Picks the edition to search based on the script the user typed in. */
function searchEditionFor(term, translation) {
  const lang = translation.split('.')[0];
  if (ARABIC_SCRIPT_RE.test(term)) return lang === 'ur' ? translation : 'quran-simple-clean';
  for (const s of SCRIPT_EDITIONS) if (s.re.test(term)) return lang === s.lang ? translation : s.fallback;
  return lang === 'en' ? translation : 'en.sahih';
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function Highlight({ text, term }) {
  if (!term) return text;
  const parts = text.split(new RegExp(`(${escapeRegExp(term)})`, 'gi'));
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <mark key={i} className="rounded bg-gold-soft px-0.5 text-gold-ink">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

export default function SearchDialog({ onClose, surahs, juzRefs, translation, onGo }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [text, setText] = useState({ status: 'idle' });
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const term = query.trim();

  useEffect(() => {
    const previous = document.activeElement;
    inputRef.current?.focus();
    return () => {
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
    };
  }, []);

  // Instant results: verse references, juz, surah names/numbers.
  const quick = useMemo(() => {
    const items = [];
    if (!term) return items;
    const ref = term.match(/^(\d{1,3})\s*[:.\-\s]\s*(\d{1,3})$/);
    if (ref) {
      const s = Number(ref[1]);
      const a = Number(ref[2]);
      const info = surahs?.[s - 1];
      if (info && a >= 1 && a <= info.numberOfAyahs) {
        items.push({ kind: 'verse', surah: s, ayah: a, title: `Go to verse ${s}:${a}`, sub: `${info.englishName} · Ayah ${a}` });
      }
    }
    const juzMatch = term.match(/^(?:juz|juzz|para|part)\s*'?\s*(\d{1,2})$/i) ?? (/^\d{1,2}$/.test(term) ? [term, term] : null);
    const juzNum = juzMatch ? Number(juzMatch[1]) : null;
    const juzItem =
      juzNum && juzNum >= 1 && juzNum <= 30 && juzRefs?.[juzNum - 1]
        ? {
            kind: 'juz',
            surah: juzRefs[juzNum - 1].surah,
            ayah: juzRefs[juzNum - 1].ayah,
            title: `Juz ${juzNum}`,
            sub: `Starts at ${surahs?.[juzRefs[juzNum - 1].surah - 1]?.englishName ?? 'Surah'} ${juzRefs[juzNum - 1].surah}:${juzRefs[juzNum - 1].ayah}`,
          }
        : null;
    if (juzItem && /^\D/.test(term)) items.push(juzItem);
    if (!ref) {
      for (const s of matchSurahs(surahs, term, 8)) {
        items.push({ kind: 'surah', surah: s.number, ayah: null, title: `${s.number}. ${s.englishName}`, sub: `${s.englishNameTranslation} · ${s.numberOfAyahs} ayahs`, arabic: shortArabicName(stripBom(s.name)) });
      }
    }
    if (juzItem && /^\d/.test(term)) items.push(juzItem);
    return items;
  }, [term, surahs, juzRefs]);

  // Full-text search through the API (debounced).
  const wantsText = term.length >= 3 && !/^[\d\s:.\-]+$/.test(term) && !/^(juz|para|part)\s*\d/i.test(term);
  useEffect(() => {
    if (!wantsText) {
      setText({ status: 'idle' });
      return undefined;
    }
    let alive = true;
    const edition = searchEditionFor(term, translation);
    setText({ status: 'loading' });
    const id = setTimeout(() => {
      searchText(term, edition).then(
        (d) => alive && setText({ status: 'success', count: d.count, matches: d.matches.slice(0, 40), rtl: d.matches[0]?.edition?.direction === 'rtl' || ARABIC_SCRIPT_RE.test(term) }),
        (e) => alive && setText({ status: 'error', message: e.message }),
      );
    }, 450);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [term, wantsText, translation]);

  const textItems = useMemo(
    () =>
      text.status === 'success'
        ? text.matches.map((m) => ({
            kind: 'text',
            surah: m.surah.number,
            ayah: m.numberInSurah,
            title: `${m.surah.englishName} ${m.surah.number}:${m.numberInSurah}`,
            text: stripBom(m.text),
          }))
        : [],
    [text],
  );

  const items = useMemo(() => [...quick, ...textItems], [quick, textItems]);

  useEffect(() => setActive(0), [term, textItems.length]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const choose = (item) => {
    if (!item) return;
    onGo(item.surah, item.ayah, { flash: !!item.ayah });
    onClose();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(items[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  const optionId = (i) => `search-option-${i}`;
  const icon = { verse: Hash, juz: Layers, surah: BookOpen };

  const renderItem = (item, index) => {
    const Icon = icon[item.kind];
    const selected = index === active;
    return (
      <li
        key={`${item.kind}-${item.surah}-${item.ayah}-${index}`}
        id={optionId(index)}
        data-index={index}
        role="option"
        aria-selected={selected}
        onMouseMove={() => setActive(index)}
        onClick={() => choose(item)}
        className={cx('flex cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5', selected ? 'bg-soft' : '')}
      >
        {Icon ? (
          <span className={cx('mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg', selected ? 'bg-primary text-on-primary' : 'bg-surface-2 text-muted')}>
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2">
            <span className={cx('truncate text-sm font-bold', selected ? 'text-accent' : 'text-ink')}>{item.title}</span>
            {item.arabic && (
              <span lang="ar" dir="rtl" className="font-amiri shrink-0 text-base text-ink/80">
                {item.arabic}
              </span>
            )}
          </span>
          {item.sub && <span className="block truncate text-xs text-muted">{item.sub}</span>}
          {item.text && (
            <span
              dir={text.rtl ? 'rtl' : 'auto'}
              lang={text.rtl ? 'ar' : undefined}
              className={cx('mt-0.5 line-clamp-2 text-[13px] text-ink/80', text.rtl && 'font-amiri text-base leading-7')}
            >
              <Highlight text={item.text} term={term} />
            </span>
          )}
        </span>
        {selected && <CornerDownLeft className="mt-2 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />}
      </li>
    );
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-3 pt-[8vh] sm:pt-[12vh]">
      <div className="anim-fade absolute inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search the Quran"
        className="anim-pop relative flex max-h-[80dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-line bg-page shadow-2xl"
      >
        <div className="flex items-center gap-2 border-b border-line px-4">
          <Search className="h-5 w-5 shrink-0 text-muted" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={items.length > 0}
            aria-controls="search-results"
            aria-activedescendant={items.length ? optionId(active) : undefined}
            aria-autocomplete="list"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Surah name, number, 2:255, Juz 30 or words…"
            className="h-14 min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-muted/80 focus:outline-none"
          />
          {text.status === 'loading' && <Spinner className="h-4 w-4 text-muted" />}
          <IconButton label="Close search" onClick={onClose}>
            <X className="h-5 w-5" />
          </IconButton>
        </div>

        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto p-2">
          {!term && (
            <div className="space-y-3 p-4 text-sm text-muted">
              <p className="font-semibold text-ink">Try searching for</p>
              <div className="flex flex-wrap gap-2">
                {['Yaseen', '36', '2:255', 'Juz 30', 'mercy', 'patience'].map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => setQuery(example)}
                    className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-ink hover:border-gold/60"
                  >
                    {example}
                  </button>
                ))}
              </div>
              <p className="text-xs">
                Word search looks through the selected translation, or the Arabic text when you type in Arabic.
              </p>
            </div>
          )}

          {term && (
            <ul id="search-results" role="listbox" aria-label="Search results" className="space-y-0.5">
              {quick.map((item, i) => renderItem(item, i))}
              {text.status === 'success' && textItems.length > 0 && (
                <li role="presentation" className="px-3 pt-3 pb-1 text-[11px] font-bold tracking-[0.16em] text-muted uppercase">
                  Verses containing “{term}” · {text.count > textItems.length ? `first ${textItems.length} of ${text.count}` : text.count}
                </li>
              )}
              {textItems.map((item, i) => renderItem(item, quick.length + i))}
            </ul>
          )}

          {term && text.status === 'success' && textItems.length === 0 && quick.length === 0 && (
            <p className="p-6 text-center text-sm text-muted">No results for “{term}”.</p>
          )}
          {term && !wantsText && quick.length === 0 && (
            <p className="p-6 text-center text-sm text-muted">No surah or verse matches “{term}”.</p>
          )}
          {text.status === 'error' && (
            <p role="alert" className="p-4 text-center text-sm text-muted">
              Word search failed: {text.message}
            </p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
