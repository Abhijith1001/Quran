import { ChevronDown, LoaderCircle, Minus, Plus, TriangleAlert } from 'lucide-react';

export const cx = (...parts) => parts.filter(Boolean).join(' ');

export function IconButton({ label, children, className = '', active = false, size = 'md', ...props }) {
  const sizes = { sm: 'h-8 w-8', md: 'h-9 w-9', lg: 'h-10 w-10' };
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-40',
        sizes[size],
        active ? 'bg-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-ink',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Segmented({ value, options, onChange, label, size = 'md', className = '' }) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx('flex rounded-xl border border-line bg-surface-2 p-1', className)}
    >
      {options.map((o) => {
        const selected = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={selected}
            title={o.title}
            onClick={() => onChange(o.id)}
            className={cx(
              'flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-semibold transition-colors',
              size === 'sm' ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-[13px]',
              selected ? 'bg-surface text-accent shadow-card' : 'text-muted hover:text-ink',
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description, id }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-semibold text-ink">
          {label}
        </label>
        {description && <p className="text-xs text-muted">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx(
          'relative h-6 w-11 shrink-0 rounded-full transition-colors',
          checked ? 'bg-primary' : 'bg-line',
        )}
      >
        <span
          className={cx(
            'absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform',
            checked && 'translate-x-5',
          )}
        />
      </button>
    </div>
  );
}

export function Select({ value, onChange, label, children, icon, className = '', selectClassName = '', ...props }) {
  return (
    <div className={cx('relative', className)}>
      {icon && (
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">{icon}</span>
      )}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cx(
          'w-full appearance-none truncate rounded-xl border border-line bg-surface py-2 pr-9 text-sm font-semibold text-ink transition-colors hover:border-gold/60 disabled:opacity-60',
          icon ? 'pl-9' : 'pl-3',
          selectClassName,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-muted" />
    </div>
  );
}

export function Stepper({ label, value, min, max, step = 1, onChange, format = (v) => v }) {
  const clamp = (v) => Math.min(max, Math.max(min, Math.round(v * 100) / 100));
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-1.5 py-1">
      <IconButton size="sm" label={`Decrease ${label}`} disabled={value <= min} onClick={() => onChange(clamp(value - step))}>
        <Minus className="h-4 w-4" />
      </IconButton>
      <span className="min-w-10 text-center text-sm font-bold tabular-nums text-ink" aria-live="polite">
        {format(value)}
      </span>
      <IconButton size="sm" label={`Increase ${label}`} disabled={value >= max} onClick={() => onChange(clamp(value + step))}>
        <Plus className="h-4 w-4" />
      </IconButton>
    </div>
  );
}

/** Number inside a gold eight-pointed star outline (sidebar lists). */
export function NumberBadge({ n, active = false }) {
  return (
    <span className="relative grid h-9 w-9 shrink-0 place-items-center">
      <span
        className={cx(
          'absolute inset-[7px] rotate-45 rounded-[5px] border',
          active ? 'border-gold bg-gold-soft' : 'border-gold/45',
        )}
      />
      <span className={cx('absolute inset-[7px] rounded-[5px] border', active ? 'border-gold' : 'border-gold/45')} />
      <span className={cx('relative text-[11px] font-bold tabular-nums', active ? 'text-gold-ink' : 'text-ink')}>{n}</span>
    </span>
  );
}

const STAR_POINTS = Array.from({ length: 16 }, (_, i) => {
  const r = i % 2 === 0 ? 17 : 13.1;
  const a = (Math.PI / 8) * i - Math.PI / 2;
  return `${(18 + r * Math.cos(a)).toFixed(2)},${(18 + r * Math.sin(a)).toFixed(2)}`;
}).join(' ');

export function StarOutline(props) {
  return (
    <svg viewBox="0 0 36 36" aria-hidden="true" {...props}>
      <polygon points={STAR_POINTS} strokeLinejoin="round" />
    </svg>
  );
}

/** Repeating eight-point star lattice used behind banners. */
export function GeometricPattern({ className = '', id = 'girih' }) {
  return (
    <svg className={cx('pointer-events-none absolute inset-0 h-full w-full', className)} aria-hidden="true">
      <defs>
        <pattern id={id} width="56" height="56" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1">
            <rect x="17" y="17" width="22" height="22" />
            <rect x="17" y="17" width="22" height="22" transform="rotate(45 28 28)" />
            <circle cx="28" cy="28" r="5" />
            <path d="M0 28h9.5M46.5 28H56M28 0v9.5M28 46.5V56" />
            <path d="M0 0l9 9M56 0l-9 9M0 56l9-9M56 56l-9-9" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

export function Ornament({ flip = false, className = '' }) {
  return (
    <svg
      viewBox="0 0 120 12"
      className={cx('h-3 w-16 text-gold sm:w-24', flip && '-scale-x-100', className)}
      aria-hidden="true"
    >
      <path d="M0 6h96" stroke="currentColor" strokeWidth="1" opacity=".55" />
      <path d="M100 6l6-5 6 5-6 5z" fill="currentColor" />
      <circle cx="117" cy="6" r="2" fill="currentColor" />
    </svg>
  );
}

export function Spinner({ className = 'h-5 w-5' }) {
  return <LoaderCircle className={cx('animate-spin', className)} aria-hidden="true" />;
}

export function ErrorState({ title, message, onRetry, compact = false }) {
  return (
    <div
      role="alert"
      className={cx(
        'flex flex-col items-center rounded-2xl border border-line bg-surface text-center',
        compact ? 'gap-2 p-4' : 'gap-3 p-8',
      )}
    >
      <span className="grid h-10 w-10 place-items-center rounded-full bg-gold-soft text-gold-ink">
        <TriangleAlert className="h-5 w-5" />
      </span>
      <div>
        <p className="font-bold text-ink">{title}</p>
        {message && <p className="mt-1 text-sm text-muted">{message}</p>}
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-full bg-primary px-4 py-1.5 text-sm font-semibold text-on-primary hover:bg-primary-hover"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export function Logo({ className = 'h-9 w-9' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <g transform="translate(24 24)">
        <rect x="-16" y="-16" width="32" height="32" rx="3" fill="#C6A45C" />
        <rect x="-16" y="-16" width="32" height="32" rx="3" fill="#C6A45C" transform="rotate(45)" />
        <circle r="13" fill="#0F4A36" />
        <circle r="11.2" fill="none" stroke="#E9D9A6" strokeOpacity=".45" strokeWidth=".8" />
        <path
          d="M-7.5 -4C-5 -5.6 -2.2 -5.6 0 -4C2.2 -5.6 5 -5.6 7.5 -4V5.5C5 4 2.2 4 0 5.5C-2.2 4 -5 4 -7.5 5.5Z"
          fill="none"
          stroke="#F3E7C3"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M0 -4V5.5" stroke="#F3E7C3" strokeWidth="1.2" />
      </g>
    </svg>
  );
}
