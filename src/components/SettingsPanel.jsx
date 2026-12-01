import { Coffee, Keyboard, Languages, Moon, RotateCcw, Sun } from 'lucide-react';
import { ARABIC_FONTS, DEFAULT_SETTINGS, LANGUAGES, LIMITS, SCRIPTS, THEMES, VIEW_MODES } from '../lib/constants';
import { Segmented, Select, Stepper, Toggle, cx } from './ui';

const THEME_ICONS = {
  light: <Sun className="h-3.5 w-3.5" />,
  sepia: <Coffee className="h-3.5 w-3.5" />,
  dark: <Moon className="h-3.5 w-3.5" />,
};

function Section({ title, children }) {
  return (
    <div className="space-y-2.5 border-t border-line pt-4 first:border-t-0 first:pt-0">
      <h3 className="text-[11px] font-bold tracking-[0.18em] text-muted uppercase">{title}</h3>
      {children}
    </div>
  );
}

const SHORTCUTS = [
  ['Space', 'Play / pause'],
  ['← →', 'Previous / next verse'],
  ['Shift + ← →', 'Previous / next surah'],
  ['Ctrl K or /', 'Search'],
  ['Esc', 'Close panels'],
];

export default function SettingsPanel({ settings, onChange, editions, editionsStatus }) {
  const currentEdition = editions.find((e) => e.identifier === settings.translation);
  const currentLang = currentEdition?.language ?? settings.translation.split('.')[0];
  const langEditions = editions.filter((e) => e.language === currentLang);
  const showTranslation = settings.viewMode !== 'arabic';

  const pickLanguage = (code) => {
    const lang = LANGUAGES.find((l) => l.code === code);
    const available = editions.filter((e) => e.language === code);
    const edition = available.find((e) => e.identifier === lang.defaultEdition) ?? available[0];
    if (edition) onChange({ translation: edition.identifier, viewMode: settings.viewMode === 'arabic' ? 'both' : settings.viewMode });
  };

  return (
    <section aria-labelledby="settings-heading" className="rounded-2xl border border-line bg-surface p-4 shadow-card">
      <div className="mb-4 flex items-center justify-between">
        <h2 id="settings-heading" className="text-[11px] font-bold tracking-[0.18em] text-muted uppercase">
          Reading settings
        </h2>
        <button
          type="button"
          onClick={() =>
            onChange({
              ...DEFAULT_SETTINGS,
              // keep listening preferences
              reciter: settings.reciter,
              volume: settings.volume,
              muted: settings.muted,
              playbackRate: settings.playbackRate,
              repeat: settings.repeat,
              continuous: settings.continuous,
            })
          }
          className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-muted hover:bg-surface-2 hover:text-ink"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </button>
      </div>

      <div className="space-y-4">
        <Section title="Translation">
          <div className="grid grid-cols-5 gap-1" role="radiogroup" aria-label="Translation language">
            {LANGUAGES.map((l) => {
              const selected = l.code === currentLang;
              return (
                <button
                  key={l.code}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  title={l.label}
                  onClick={() => pickLanguage(l.code)}
                  className={cx(
                    'rounded-lg border px-1 py-1.5 text-center transition-colors',
                    selected ? 'border-primary/50 bg-soft text-accent' : 'border-line text-muted hover:text-ink',
                  )}
                >
                  <span className="block text-[11px] font-bold uppercase">{l.code}</span>
                  <span className="block truncate text-[10px]">{l.label}</span>
                </button>
              );
            })}
          </div>
          <Select
            label="Translator"
            icon={<Languages className="h-4 w-4" />}
            value={settings.translation}
            onChange={(v) => onChange({ translation: v })}
            disabled={!langEditions.length}
            selectClassName="text-[13px]"
          >
            {langEditions.map((e) => (
              <option key={e.identifier} value={e.identifier}>
                {e.englishName}
              </option>
            ))}
          </Select>
          {editionsStatus === 'error' && (
            <p className="text-xs text-muted">Showing a built-in list of translators (couldn't fetch the full list).</p>
          )}
          <Toggle
            id="toggle-translation"
            label="Show translation"
            checked={showTranslation}
            onChange={(on) => onChange({ viewMode: on ? 'both' : 'arabic' })}
          />
        </Section>

        <Section title="Display">
          <Segmented label="Reading mode" value={settings.viewMode} options={VIEW_MODES} onChange={(v) => onChange({ viewMode: v })} size="sm" />
          <Segmented
            label="Theme"
            value={settings.theme}
            options={THEMES.map((t) => ({ ...t, icon: THEME_ICONS[t.id] }))}
            onChange={(v) => onChange({ theme: v })}
            size="sm"
          />
          <Toggle
            id="toggle-numbers"
            label="Show verse numbers"
            checked={settings.showVerseNumbers}
            onChange={(v) => onChange({ showVerseNumbers: v })}
          />
          <Toggle
            id="toggle-autoscroll"
            label="Follow recitation"
            description="Scroll to the verse being recited"
            checked={settings.autoScroll}
            onChange={(v) => onChange({ autoScroll: v })}
          />
        </Section>

        <Section title="Arabic text">
          <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Arabic font">
            {ARABIC_FONTS.map((f) => {
              const selected = f.id === settings.arabicFont;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onChange({ arabicFont: f.id })}
                  className={cx(
                    'flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors',
                    selected ? 'border-primary/50 bg-soft' : 'border-line hover:bg-surface-2',
                  )}
                >
                  <span className={cx('truncate text-xs font-semibold', selected ? 'text-accent' : 'text-ink')}>{f.label}</span>
                  <span lang="ar" dir="rtl" className="text-xl leading-9 text-ink" style={{ fontFamily: f.family }}>
                    عربي
                  </span>
                </button>
              );
            })}
          </div>
          <Segmented
            label="Script"
            value={settings.script}
            options={SCRIPTS.map((s) => ({ id: s.id, label: `${s.label} script` }))}
            onChange={(v) => onChange({ script: v })}
            size="sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <div>
              <p className="mb-1 text-xs font-semibold text-muted">Arabic size</p>
              <Stepper
                label="Arabic font size"
                value={settings.arabicSize}
                min={LIMITS.arabicSize[0]}
                max={LIMITS.arabicSize[1]}
                step={2}
                onChange={(v) => onChange({ arabicSize: v })}
              />
            </div>
            <div>
              <p className="mb-1 text-xs font-semibold text-muted">Translation size</p>
              <Stepper
                label="Translation font size"
                value={settings.translationSize}
                min={LIMITS.translationSize[0]}
                max={LIMITS.translationSize[1]}
                onChange={(v) => onChange({ translationSize: v })}
              />
            </div>
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="line-spacing" className="text-xs font-semibold text-muted">
                Line spacing
              </label>
              <span className="text-xs font-bold text-ink tabular-nums">{settings.lineHeight.toFixed(1)}</span>
            </div>
            <input
              id="line-spacing"
              type="range"
              className="range"
              min={LIMITS.lineHeight[0]}
              max={LIMITS.lineHeight[1]}
              step={0.1}
              value={settings.lineHeight}
              onChange={(e) => onChange({ lineHeight: Number(e.target.value) })}
              style={{
                '--fill': `${((settings.lineHeight - LIMITS.lineHeight[0]) / (LIMITS.lineHeight[1] - LIMITS.lineHeight[0])) * 100}%`,
              }}
            />
            <div className="flex justify-between text-[11px] text-muted">
              <span>Compact</span>
              <span>Relaxed</span>
            </div>
          </div>
        </Section>

        <Section title="Listening">
          <Toggle
            id="toggle-bismillah"
            label="Recite Bismillah"
            description="Play it before each surah (except At-Tawbah)"
            checked={settings.playBismillah}
            onChange={(v) => onChange({ playBismillah: v })}
          />
        </Section>

        <Section title="Keyboard">
          <ul className="space-y-1.5 text-xs">
            {SHORTCUTS.map(([keys, action]) => (
              <li key={keys} className="flex items-center justify-between gap-2">
                <span className="text-muted">{action}</span>
                <kbd className="inline-flex items-center gap-1 rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-sans text-[11px] font-semibold text-ink">
                  {keys === 'Space' && <Keyboard className="h-3 w-3" />}
                  {keys}
                </kbd>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </section>
  );
}
