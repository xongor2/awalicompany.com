import { useEffect, useState } from 'react';
import type { PublicShopCatalog } from '../../../../DataBase/models.ts';
import { api } from '../../services/api';

type CatalogState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; catalog: PublicShopCatalog };

export function useShopCatalog(enabled = true) {
  const [state, setState] = useState<CatalogState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const request = new AbortController();
    api.getPublicShopCatalog(request.signal)
      .then(catalog => {
        if (!request.signal.aborted) setState({ status: 'ready', catalog });
      })
      .catch(() => {
        if (!request.signal.aborted) setState({ status: 'error' });
      });
    return () => request.abort();
  }, [attempt, enabled]);

  function retry() {
    setState({ status: 'loading' });
    setAttempt(previous => previous + 1);
  }

  return { state, retry };
}
