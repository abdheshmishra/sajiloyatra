import { useCallback, useEffect, useState } from 'react';

/**
 * Loads data from the API and tracks loading/error state.
 *
 *   const { data, loading, error, reload } = useApi(() => api.trip(id), [id]);
 *
 * `deps` works like useEffect: when a value in it changes, the data is fetched again.
 * If the component disappears before the request finishes, the result is ignored.
 */
export function useApi(fetcher, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    fetcher()
      .then((data) => active && setState({ data, loading: false, error: null }))
      .catch((error) => active && setState({ data: null, loading: false, error }));
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback((data) => setState((s) => ({ ...s, data })), []);

  return { ...state, reload, setData };
}
