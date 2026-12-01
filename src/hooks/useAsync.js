import { useCallback, useEffect, useState } from 'react';

/**
 * Runs an async factory whenever `deps` change.
 * While a new request is in flight the previous data is kept (status 'loading'),
 * so callers must check that `data` belongs to the request they expect.
 */
export function useAsync(factory, deps, { enabled = true } = {}) {
  const [state, setState] = useState({ status: enabled ? 'loading' : 'idle', data: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setState((s) => ({ ...s, status: 'idle', error: null }));
      return undefined;
    }
    let active = true;
    setState((s) => ({ status: 'loading', data: s.data, error: null }));
    factory().then(
      (data) => active && setState({ status: 'success', data, error: null }),
      (error) => active && setState((s) => ({ status: 'error', data: s.data, error })),
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}
