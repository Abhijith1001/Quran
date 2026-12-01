import { memo } from 'react';
import { Bookmark, Copy, Eye, EyeOff, Pause, Play, Share2 } from 'lucide-react';
import { toArabicDigits, verseDomId } from '../lib/quran';
import { Spinner, StarOutline, cx } from './ui';

const AyahMark = memo(function AyahMark({ n }) {
  return (
    <span className="ayah-mark" aria-hidden="true">
      <StarOutline />
      <span>{toArabicDigits(n)}</span>
    </span>
  );
});

function ActionButton({ label, onClick, pressed, active, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cx(
        'inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors',
        active ? 'text-accent hover:bg-soft' : 'text-muted hover:bg-surface-2 hover:text-ink',
      )}
    >
      {children}
    </button>
  );
}

/** Arabic text with the final word and rosette kept together so the marker never wraps alone. */
function ArabicLine({ text, ayah, showNumber }) {
  if (!showNumber) return text;
  const cut = text.lastIndexOf(' ');
  if (cut === -1) {
    return (
      <span className="whitespace-nowrap">
        {text}
        <AyahMark n={ayah} />
      </span>
    );
  }
  return (
    <>
      {text.slice(0, cut + 1)}
      <span className="whitespace-nowrap">
        {text.slice(cut + 1)}
        <AyahMark n={ayah} />
      </span>
    </>
  );
}

function VerseCard({
  verse,
  translation,
  translationStatus,
  translationLang,
  translationDir,
  viewMode,
  showNumbers,
  isActive,
  isPlaying,
  isBuffering,
  isBookmarked,
  translationHidden,
  flash,
  juzStart,
  onAction,
}) {
  const showArabic = viewMode !== 'translation';
  const wantsTranslation = viewMode !== 'arabic';
  const showTranslation = wantsTranslation && !translationHidden;
  const playingThis = isActive && isPlaying;

  return (
    <>
      {juzStart && (
        <div className="flex items-center gap-3 py-2 text-xs font-bold tracking-[0.18em] text-gold-ink uppercase" role="separator">
          <span className="h-px flex-1 bg-gold/35" />
          Juz {verse.juz}
          <span className="h-px flex-1 bg-gold/35" />
        </div>
      )}
      <article
        id={verseDomId(verse.surah, verse.ayah)}
        data-ayah={verse.ayah}
        aria-label={`Verse ${verse.surah}:${verse.ayah}`}
        aria-current={isActive ? 'true' : undefined}
        className={cx(
          'verse-card relative rounded-2xl border px-4 pt-3 pb-5 transition-colors sm:px-6',
          isActive ? 'border-primary/35 bg-active' : 'border-line bg-surface',
          flash && 'verse-flash',
        )}
      >
        {isActive && <span className="absolute inset-y-5 left-0 w-1 rounded-r-full bg-gold" aria-hidden="true" />}

        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {showNumbers && (
              <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-xs font-bold tabular-nums text-gold-ink">
                {verse.surah}:{verse.ayah}
              </span>
            )}
            {verse.sajda && (
              <span className="rounded-full border border-gold/50 px-2 py-0.5 text-[11px] font-semibold text-gold-ink">
                {verse.sajda.obligatory ? 'Sajdah (obligatory)' : 'Sajdah'}
              </span>
            )}
          </div>
          <div className="-mr-2 flex items-center" role="group" aria-label={`Actions for verse ${verse.surah}:${verse.ayah}`}>
            <ActionButton
              label={playingThis ? `Pause verse ${verse.ayah}` : `Play verse ${verse.ayah}`}
              active={isActive}
              onClick={() => onAction('play', verse)}
            >
              {playingThis && isBuffering ? (
                <Spinner className="h-4 w-4" />
              ) : playingThis ? (
                <Pause className="h-4 w-4" fill="currentColor" />
              ) : (
                <Play className="h-4 w-4" />
              )}
            </ActionButton>
            <ActionButton
              label={isBookmarked ? 'Remove bookmark' : 'Bookmark verse'}
              pressed={isBookmarked}
              active={isBookmarked}
              onClick={() => onAction('bookmark', verse)}
            >
              <Bookmark className={cx('h-4 w-4', isBookmarked && 'text-gold')} fill={isBookmarked ? 'currentColor' : 'none'} />
            </ActionButton>
            <ActionButton label="Copy verse" onClick={() => onAction('copy', verse)}>
              <Copy className="h-4 w-4" />
            </ActionButton>
            <ActionButton label="Share verse" onClick={() => onAction('share', verse)}>
              <Share2 className="h-4 w-4" />
            </ActionButton>
            {wantsTranslation && (
              <ActionButton
                label={translationHidden ? 'Show translation' : 'Hide translation'}
                pressed={!translationHidden}
                onClick={() => onAction('toggle-translation', verse)}
              >
                {translationHidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </ActionButton>
            )}
          </div>
        </div>

        {showArabic && (
          <p lang="ar" dir="rtl" className="arabic-text mt-3 text-ink">
            <ArabicLine text={verse.text} ayah={verse.ayah} showNumber={showNumbers} />
          </p>
        )}

        {showTranslation && (
          <div className={cx(showArabic ? 'mt-3 border-t border-line/70 pt-3' : 'mt-2')}>
            {translation ? (
              <p
                lang={translationLang}
                dir={translationDir}
                className={cx('translation-text', showArabic ? 'text-ink/80' : 'text-ink')}
              >
                {viewMode === 'translation' && showNumbers && (
                  <span className="mr-1.5 font-bold text-gold-ink tabular-nums">{verse.ayah}.</span>
                )}
                {translation}
              </p>
            ) : translationStatus === 'error' ? (
              <p className="text-sm text-muted italic">Translation unavailable for this verse.</p>
            ) : (
              <div className="space-y-2 py-1" aria-hidden="true">
                <span className="block h-3 w-full animate-pulse rounded bg-surface-2" />
                <span className="block h-3 w-2/3 animate-pulse rounded bg-surface-2" />
              </div>
            )}
          </div>
        )}
      </article>
    </>
  );
}

export default memo(VerseCard);
