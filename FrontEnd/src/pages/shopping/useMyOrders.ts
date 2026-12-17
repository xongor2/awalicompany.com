import { useEffect, useState } from 'react';
import type { ShoppingOrder } from '../../../../DataBase/models.ts';
import { api } from '../../services/api';

export function useMyOrders() {
  const [orders, setOrders] = useState<ShoppingOrder[]>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api.getMyShoppingOrders(controller.signal).then(result => {
      if (!controller.signal.aborted) setOrders(result);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [attempt]);

  const retry = () => {
    setError(false);
    setAttempt(previous => previous + 1);
  };

  return { orders, error, retry };
}
