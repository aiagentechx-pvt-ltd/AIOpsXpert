import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';

export type ListState = 'loading' | 'ready' | 'loadFailed';

interface LoadedList<Row> {
  state: ListState;
  /** Empty while loading and after a failure. */
  rows: Row[];
}

interface ApiList<Row> extends LoadedList<Row> {
  reload: () => void;
}

/**
 * Loads a list for a page. `load` must stay the same function between renders (outside the component, or `useCallback`),
 * because the list is loaded again for each new one.
 */
export function useApiList<Row>(load: () => Promise<Row[]>): ApiList<Row> {
  const { user, loading: isSignInLoading } = useAuth();
  const token = user?.token;
  const [list, setList] = useState<LoadedList<Row>>({ state: 'loading', rows: [] });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    setList({ state: 'loading', rows: [] });
    // The API client has no token until the sign-in is read, so an earlier request would be refused.
    if (isSignInLoading) return;
    // A later load replaces this one, so its answer no longer counts.
    let isReplaced = false;
    load().then(
      (rows) => {
        if (!isReplaced) setList({ state: 'ready', rows });
      },
      () => {
        if (!isReplaced) setList({ state: 'loadFailed', rows: [] });
      },
    );
    return () => {
      isReplaced = true;
    };
    // The effect does not read the token or the count: a change of either loads the list again.
  }, [load, isSignInLoading, token, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);
  return { ...list, reload };
}
