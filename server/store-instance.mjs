import path from 'node:path';
import { JsonStore } from './storage.mjs';

/**
 * Returns the singleton JsonStore instance for Next.js Route Handlers.
 * Supports overriding via globalThis.__appleShopTestStore in unit tests.
 */
export async function getStore() {
  if (globalThis.__appleShopTestStore) {
    return globalThis.__appleShopTestStore;
  }

  if (!globalThis.__appleShopStorePromise) {
    globalThis.__appleShopStorePromise = (async () => {
      const isVercel = Boolean(process.env.VERCEL);
      const dataDir = isVercel
        ? path.join('/tmp', 'apple-shop-osuk-data')
        : path.resolve('data');
      const store = new JsonStore(dataDir, { inlineUploads: isVercel });
      await store.init();
      return store;
    })();
  }

  return globalThis.__appleShopStorePromise;
}
