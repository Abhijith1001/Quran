import { Coffee, Menu, Moon, Search, Settings2, Sun } from 'lucide-react';
import { Logo, cx } from './ui';

const THEME_META = {
  light: { icon: Sun, next: 'sepia', label: 'Light theme' },
  sepia: { icon: Coffee, next: 'dark', label: 'Sepia theme' },
  dark: { icon: Moon, next: 'light', label: 'Dark theme' },
};

function HeaderButton({ label, onClick, children, pressed, className = '' }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cx(
        'inline-flex h-10 w-10 items-center justify-center rounded-full text-header-ink/85 transition-colors hover:bg-white/10 hover:text-header-ink',
        pressed && 'bg-white/12 text-header-ink',
        className,
      )}
    >
      {children}
    </button>
  );
}

export default function Header({ theme, onThemeChange, onOpenMenu, onOpenSearch, onOpenSettings, settingsOpen }) {
  const meta = THEME_META[theme] ?? THEME_META.light;
  const ThemeIcon = meta.icon;

  return (
    <header className="relative z-30 flex h-16 shrink-0 items-center gap-2 bg-header px-2 text-header-ink sm:px-4">
      <HeaderButton label="Open surah list" onClick={onOpenMenu} className="lg:hidden">
        <Menu className="h-5 w-5" />
      </HeaderButton>

      <a href="#/1" className="flex items-center gap-2.5 rounded-xl pr-2" aria-label="Al-Quran home">
        <Logo className="h-9 w-9" />
        <span className="flex flex-col leading-none">
          <span className="text-[17px] font-extrabold tracking-tight">Al-Quran</span>
          <span lang="ar" dir="rtl" className="font-amiri mt-0.5 text-[13px] text-[#E9D9A6]">
            القرآن الكريم
          </span>
        </span>
      </a>

      <button
        type="button"
        onClick={onOpenSearch}
        className="mx-auto hidden h-10 w-full max-w-md items-center gap-3 rounded-full border border-white/12 bg-white/8 px-4 text-left text-sm text-header-ink/70 transition-colors hover:bg-white/12 md:flex"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="flex-1 truncate">Search surah, verse (2:255) or words…</span>
        <kbd className="rounded-md border border-white/15 px-1.5 py-0.5 font-sans text-[11px] text-header-ink/70">Ctrl K</kbd>
      </button>

      <div className="ml-auto flex items-center gap-0.5 md:ml-0">
        <HeaderButton label="Search" onClick={onOpenSearch} className="md:hidden">
          <Search className="h-5 w-5" />
        </HeaderButton>
        <HeaderButton label={`${meta.label} (switch theme)`} onClick={() => onThemeChange(meta.next)}>
          <ThemeIcon className="h-5 w-5" />
        </HeaderButton>
        <HeaderButton label="Reading settings" onClick={onOpenSettings} pressed={settingsOpen}>
          <Settings2 className="h-5 w-5" />
        </HeaderButton>
      </div>
    </header>
  );
}
