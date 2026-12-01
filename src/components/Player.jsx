import {
  ChevronsLeft,
  ChevronsRight,
  ChevronUp,
  Infinity as InfinityIcon,
  LocateFixed,
  Mic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PLAYBACK_RATES, RECITERS } from '../lib/constants';
import { formatTime, shortArabicName, stripBom } from '../lib/quran';
import { useAudioTime } from '../hooks/useQuranAudio';
import { GeometricPattern, IconButton, Segmented, Select, Spinner, cx } from './ui';

const REPEAT_OPTIONS = [
  { id: 'none', label: 'Off' },
  { id: 'verse', label: 'Verse', icon: <Repeat1 className="h-3.5 w-3.5" /> },
  { id: 'surah', label: 'Surah', icon: <Repeat className="h-3.5 w-3.5" /> },
];

const trackLabel = (track, count) =>
  track.ayah === 0 ? 'Bismillah' : count ? `Ayah ${track.ayah} of ${count}` : `Ayah ${track.ayah}`;

function SeekBar({ timeStore, onSeek, compact = false }) {
  const { current, duration } = useAudioTime(timeStore);
  const pct = duration ? Math.min(100, (current / duration) * 100) : 0;
  if (compact) {
    return (
      <div className="absolute inset-x-0 top-0 h-[3px] bg-line" aria-hidden="true">
        <div className="h-full bg-gold" style={{ width: `${pct}%` }} />
      </div>
    );
  }
  return (
    <div>
      <input
        type="range"
        className="range"
        min={0}
        max={duration || 1}
        step={0.1}
        value={duration ? current : 0}
        disabled={!duration}
        onChange={(e) => onSeek(Number(e.target.value))}
        style={{ '--fill': `${pct}%` }}
        aria-label="Seek within the current verse"
        aria-valuetext={`${formatTime(current)} of ${formatTime(duration)}`}
      />
      <div className="flex justify-between text-[11px] font-semibold text-muted tabular-nums">
        <span>{formatTime(current)}</span>
        <span>{formatTime(duration)}</span>
      </div>
    </div>
  );
}

function PlayButton({ playing, buffering, onClick, size = 'lg' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={playing ? 'Pause' : 'Play'}
      title={playing ? 'Pause (Space)' : 'Play (Space)'}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-primary text-on-primary shadow-sm transition-colors hover:bg-primary-hover',
        size === 'lg' ? 'h-14 w-14' : 'h-11 w-11',
      )}
    >
      {playing && buffering ? (
        <Spinner className={size === 'lg' ? 'h-6 w-6' : 'h-5 w-5'} />
      ) : playing ? (
        <Pause className={size === 'lg' ? 'h-6 w-6' : 'h-5 w-5'} fill="currentColor" />
      ) : (
        <Play className={cx(size === 'lg' ? 'h-6 w-6' : 'h-5 w-5', 'translate-x-px')} fill="currentColor" />
      )}
    </button>
  );
}

/** Full player: right sidebar on desktop, bottom sheet on smaller screens. */
export function PlayerCard({ audio, surahs, viewSurah, settings, onSettingsChange, onTogglePlay, onLocate }) {
  const track = audio.track;
  const info = track ? surahs?.[track.surah - 1] : surahs?.[viewSurah - 1];
  const count = info?.numberOfAyahs;
  const surahProgress = track && count ? Math.round((Math.max(track.ayah, 0) / count) * 100) : 0;
  const VolumeIcon = settings.muted || settings.volume === 0 ? VolumeX : settings.volume < 0.5 ? Volume1 : Volume2;

  return (
    <section aria-labelledby="player-heading" className="rounded-2xl border border-line bg-surface p-4 shadow-card">
      <div className="flex items-center justify-between">
        <h2 id="player-heading" className="text-[11px] font-bold tracking-[0.18em] text-muted uppercase">
          Recitation
        </h2>
        {track && (
          <button
            type="button"
            onClick={onLocate}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-accent hover:bg-soft"
          >
            <LocateFixed className="h-3.5 w-3.5" /> Go to verse
          </button>
        )}
      </div>

      <div
        className="relative mt-3 overflow-hidden rounded-xl p-4 text-[#F8F6EF]"
        style={{ background: 'linear-gradient(135deg, var(--c-banner-from), var(--c-banner-to))' }}
      >
        <GeometricPattern id="player-girih" className="text-[#E9D9A6] opacity-[0.08]" />
        <div className="relative flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wider text-[#E9D9A6]/85 uppercase">
              {track ? (audio.playing ? 'Now playing' : 'Paused') : 'Ready to play'}
            </p>
            <p className="truncate text-lg font-extrabold">{info ? `${info.number}. ${info.englishName}` : `Surah ${viewSurah}`}</p>
            <p className="text-sm text-white/75">{track ? trackLabel(track, count) : `${count ?? '–'} ayahs`}</p>
          </div>
          {info && (
            <p lang="ar" dir="rtl" className="font-amiri shrink-0 text-2xl leading-10 text-[#F1DFA8]">
              {shortArabicName(stripBom(info.name))}
            </p>
          )}
        </div>
        {track && (
          <div className="relative mt-3 h-1 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
            <div className="h-full rounded-full bg-[#C6A45C]" style={{ width: `${surahProgress}%` }} />
          </div>
        )}
      </div>

      <div className="mt-4">
        <SeekBar timeStore={audio.timeStore} onSeek={audio.seek} />
      </div>

      <div className="mt-2 flex items-center justify-center gap-1.5">
        <IconButton label="Previous surah" disabled={!track || track.surah <= 1} onClick={audio.prevSurah}>
          <ChevronsLeft className="h-5 w-5" />
        </IconButton>
        <IconButton size="lg" label="Previous verse (←)" disabled={!track} onClick={audio.prev}>
          <SkipBack className="h-5 w-5" fill="currentColor" />
        </IconButton>
        <PlayButton playing={audio.playing} buffering={audio.buffering} onClick={onTogglePlay} />
        <IconButton size="lg" label="Next verse (→)" disabled={!track} onClick={audio.next}>
          <SkipForward className="h-5 w-5" fill="currentColor" />
        </IconButton>
        <IconButton label="Next surah" disabled={!track || track.surah >= 114} onClick={audio.nextSurah}>
          <ChevronsRight className="h-5 w-5" />
        </IconButton>
      </div>

      {audio.error && (
        <p role="alert" className="mt-3 rounded-xl bg-gold-soft px-3 py-2 text-xs font-semibold text-gold-ink">
          {audio.error} Press play to retry.
        </p>
      )}

      <div className="mt-4 space-y-3">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-muted" htmlFor="reciter-select">
            Reciter
          </label>
          <Select
            id="reciter-select"
            icon={<Mic className="h-4 w-4" />}
            value={settings.reciter}
            onChange={(v) => onSettingsChange({ reciter: v })}
          >
            {RECITERS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted">Playback speed</p>
          <Segmented
            size="sm"
            label="Playback speed"
            value={settings.playbackRate}
            options={PLAYBACK_RATES.map((r) => ({ id: r, label: `${r}×` }))}
            onChange={(v) => onSettingsChange({ playbackRate: v })}
          />
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted">Repeat</p>
          <Segmented
            size="sm"
            label="Repeat"
            value={settings.repeat}
            options={REPEAT_OPTIONS}
            onChange={(v) => onSettingsChange({ repeat: v })}
          />
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={settings.continuous}
          onClick={() => onSettingsChange({ continuous: !settings.continuous })}
          className="flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2 text-left hover:bg-surface-2"
        >
          <InfinityIcon className={cx('h-4 w-4 shrink-0', settings.continuous ? 'text-accent' : 'text-muted')} />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-ink">Continuous playback</span>
            <span className="block text-xs text-muted">Carry on into the next surah</span>
          </span>
          <span className={cx('relative h-5 w-9 shrink-0 rounded-full transition-colors', settings.continuous ? 'bg-primary' : 'bg-line')}>
            <span
              className={cx(
                'absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform',
                settings.continuous && 'translate-x-4',
              )}
            />
          </span>
        </button>

        <div className="flex items-center gap-2">
          <IconButton
            label={settings.muted ? 'Unmute' : 'Mute'}
            aria-pressed={settings.muted}
            onClick={() => onSettingsChange({ muted: !settings.muted })}
          >
            <VolumeIcon className="h-5 w-5" />
          </IconButton>
          <input
            type="range"
            className="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.muted ? 0 : settings.volume}
            onChange={(e) => onSettingsChange({ volume: Number(e.target.value), muted: false })}
            style={{ '--fill': `${(settings.muted ? 0 : settings.volume) * 100}%` }}
            aria-label="Volume"
            aria-valuetext={`${Math.round((settings.muted ? 0 : settings.volume) * 100)}%`}
          />
          <span className="w-9 text-right text-xs font-semibold text-muted tabular-nums">
            {Math.round((settings.muted ? 0 : settings.volume) * 100)}%
          </span>
        </div>
      </div>
    </section>
  );
}

/** Persistent bar at the bottom of the reading column. */
export function MiniPlayer({ audio, surahs, viewSurah, reciterName, onTogglePlay, onExpand, onLocate }) {
  const track = audio.track;
  const info = track ? surahs?.[track.surah - 1] : surahs?.[viewSurah - 1];
  const title = info ? info.englishName : `Surah ${track?.surah ?? viewSurah}`;

  return (
    <div className="relative shrink-0 border-t border-line bg-surface/95 px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur sm:px-5">
      <SeekBar timeStore={audio.timeStore} compact />
      <div className="mx-auto flex max-w-3xl items-center gap-2 sm:gap-3">
        <PlayButton playing={audio.playing} buffering={audio.buffering} onClick={onTogglePlay} size="md" />
        <button
          type="button"
          onClick={onExpand}
          className="min-w-0 flex-1 rounded-xl px-1 py-0.5 text-left"
          aria-label="Open player controls"
        >
          <span className="block truncate text-sm font-bold text-ink">
            {track ? `${title} · ${track.ayah === 0 ? 'Bismillah' : `Ayah ${track.ayah}`}` : `Listen to ${title}`}
          </span>
          <span className="block truncate text-xs text-muted">{reciterName}</span>
        </button>
        <IconButton label="Previous verse" disabled={!track} onClick={audio.prev} className="max-[399px]:hidden">
          <SkipBack className="h-4 w-4" fill="currentColor" />
        </IconButton>
        <IconButton label="Next verse" disabled={!track} onClick={audio.next} className="max-[399px]:hidden">
          <SkipForward className="h-4 w-4" fill="currentColor" />
        </IconButton>
        {track && (
          <IconButton label="Go to playing verse" onClick={onLocate} className="max-sm:hidden">
            <LocateFixed className="h-4 w-4" />
          </IconButton>
        )}
        <IconButton label="Open player controls" onClick={onExpand}>
          <ChevronUp className="h-5 w-5" />
        </IconButton>
      </div>
    </div>
  );
}
