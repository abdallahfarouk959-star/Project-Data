import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { demoRevision, subscribeDemo } from './demoEvents';
import { getConnectionState, subscribeConnection } from './api';

type LiveOptions = { enabled?: boolean; resourceKey?: string };

export function useLive<T>(load: () => Promise<T>, deps: unknown[] = [], initial?: T, options: LiveOptions = {}) {
  const { enabled = true, resourceKey = '' } = options;
  const demoVersion = useSyncExternalStore(subscribeDemo, demoRevision, demoRevision);
  const connection = useSyncExternalStore(subscribeConnection, getConnectionState, getConnectionState);
  const key = connection.mode + ':' + resourceKey;
  const [result, setResult] = useState({ key, data: initial, error: '', pending: true });
  const requestId = useRef(0);
  const refresh = useCallback(async () => {
    if (!enabled) return;
    const id = ++requestId.current;
    setResult(previous => {
      if (previous.key !== key) return { key, data: initial, error: '', pending: true };
      return previous.error ? { ...previous, error: '', pending: previous.data === undefined } : previous;
    });
    try {
      const data = await load();
      if (data == null) throw new Error('The request returned no data.');
      if (id === requestId.current) setResult({ key, data, error: '', pending: false });
    } catch (error) {
      if (id === requestId.current) {
        const message = error instanceof Error ? error.message : 'Request failed';
        setResult(previous => ({ ...previous, error: message, pending: false }));
      }
    }
  }, [enabled, key, ...deps]);
  useEffect(() => {
    void refresh();
    return () => { requestId.current++; };
  }, [refresh, demoVersion, connection.probing]);
  const data = result.key === key ? result.data : initial;
  const error = result.key === key ? result.error : '';
  const loading = enabled && (result.key !== key || result.pending);
  return { data, loading, error, refresh };
}
