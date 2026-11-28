import type { APIRoute } from 'astro';
import {
  DEFAULT_OFFLINE_STATUS,
  getStatusStore,
  normalizeStatus,
} from '../../../lib/status-store';

export const prerender = false;

export const GET: APIRoute = async () => {
  try {
    const store = getStatusStore();
    const status = await store.get();
    const data = normalizeStatus(status);

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.warn('[status/get] Failed to read status store, falling back to offline status:', error);
    return new Response(JSON.stringify(DEFAULT_OFFLINE_STATUS), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  }
};
