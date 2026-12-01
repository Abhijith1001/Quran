import { useCallback, useEffect, useState } from 'react';

export function useToast() {
  const [toast, setToast] = useState(null);

  const notify = useCallback((message, tone = 'default') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(null), toast.tone === 'error' ? 4200 : 2400);
    return () => clearTimeout(id);
  }, [toast]);

  return { toast, notify };
}
