import { useEffect, useState } from 'react';

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode or quota: keep working in memory */
  }
}

/** useState that is mirrored to localStorage. Objects are merged over `initial` so new keys get defaults. */
export function usePersistentState(key, initial) {
  const [value, setValue] = useState(() => {
    const fallback = typeof initial === 'function' ? initial() : initial;
    const stored = readStorage(key, undefined);
    if (stored === undefined) return fallback;
    if (isPlainObject(fallback) && isPlainObject(stored)) return { ...fallback, ...stored };
    return stored;
  });

  useEffect(() => {
    writeStorage(key, value);
  }, [key, value]);

  return [value, setValue];
}
