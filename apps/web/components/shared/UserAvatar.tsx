'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * Apple-style contact avatar: a soft two-tone gradient picked
 * deterministically from the person's name, glossy top light, hairline
 * inner ring and crisp white initials. Falls back gracefully when a photo
 * fails to load.
 */

const PALETTES: Array<[string, string]> = [
  ['#5AC8FA', '#007AFF'], // sky → blue
  ['#64D2FF', '#0A84FF'], // cyan
  ['#34C759', '#0E9F4E'], // green
  ['#30D5C8', '#0A9396'], // teal
  ['#BF5AF2', '#7D3BE0'], // purple
  ['#7D7AFF', '#4B44D6'], // indigo
  ['#FF6482', '#E0245E'], // pink
  ['#FF9F0A', '#F2600C'], // orange
  ['#FFD60A', '#F59E0B'], // yellow
  ['#FF453A', '#C81E3A'], // red
  ['#AC8E68', '#7A5C3E'], // cocoa
  ['#8E8E93', '#48484A'], // graphite
];

function hash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function initialsOf(name: string): string {
  const parts = name
    .normalize('NFC')
    .trim()
    .split(/\s+/)
    .filter((p) => /\p{L}/u.test(p));
  if (parts.length === 0) return '?';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : (parts[0][1] ?? '');
  return (first + last).toUpperCase();
}

const SIZES = {
  xs: 'size-6 text-[10px]',
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-12 text-base',
  xl: 'size-16 text-xl',
  '2xl': 'size-24 text-3xl',
} as const;

export interface UserAvatarProps {
  /** Full name used for initials and colour. */
  name: string;
  /** Optional stable key for colour (e.g. user id) so renames keep the colour. */
  seed?: string;
  src?: string | null;
  initials?: string;
  size?: keyof typeof SIZES;
  className?: string;
  /** Small presence/status dot. */
  status?: 'online' | 'away' | 'offline';
}

export function UserAvatar({
  name,
  seed,
  src,
  initials,
  size = 'md',
  className,
  status,
}: UserAvatarProps) {
  const [failed, setFailed] = useState(false);
  const [from, to] = PALETTES[hash((seed ?? name).toLowerCase()) % PALETTES.length];
  const showImage = src && !failed;

  return (
    <span
      className={cn(
        'group/avatar relative inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold tracking-[-0.02em] text-white',
        'shadow-[0_1px_2px_rgba(15,23,42,0.18),0_4px_10px_-4px_rgba(15,23,42,0.35)]',
        'transition-transform duration-300 ease-[cubic-bezier(.34,1.56,.64,1)] hover:scale-[1.06] motion-reduce:transition-none motion-reduce:hover:scale-100',
        SIZES[size],
        className,
      )}
      style={{ backgroundImage: `linear-gradient(160deg, ${from} 0%, ${to} 100%)` }}
      aria-hidden={!name}
      title={name}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className="size-full rounded-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="relative z-10 leading-none [text-shadow:0_1px_1px_rgba(0,0,0,0.18)]">
          {initials ?? initialsOf(name)}
        </span>
      )}
      {/* glossy top light */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(120%_80%_at_50%_0%,rgba(255,255,255,0.45),rgba(255,255,255,0)_60%)]"
      />
      {/* hairline ring */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/25"
      />
      {status && (
        <span
          aria-hidden
          className={cn(
            'absolute bottom-0 right-0 size-[28%] min-h-2 min-w-2 rounded-full ring-2 ring-background-primary-default',
            status === 'online' && 'bg-[#34C759]',
            status === 'away' && 'bg-[#FF9F0A]',
            status === 'offline' && 'bg-[#8E8E93]',
          )}
        />
      )}
    </span>
  );
}
