'use client';

import createCache, { type EmotionCache } from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import { useServerInsertedHTML } from 'next/navigation';
import { useState } from 'react';
import type { TEmotionRegistryProps } from './types';

type TRegistryState = { cache: EmotionCache; flush: () => string[] };

const createRegistry = (key: string): TRegistryState => {
  const cache = createCache({ key });
  cache.compat = true;
  const originalInsert = cache.insert.bind(cache);
  let inserted: string[] = [];
  cache.insert = (...args) => {
    const serialized = args[1];
    if (cache.inserted[serialized.name] === undefined) inserted.push(serialized.name);
    return originalInsert(...args);
  };
  const flush = () => {
    const names = inserted;
    inserted = [];
    return names;
  };
  return { cache, flush };
};

/**
 * Collects Emotion styles rendered during App Router streaming SSR and injects them into
 * the HTML stream, so server-rendered markup is styled before hydration.
 * See docs/adr/001-emotion-with-next-app-router.md.
 */
export const EmotionRegistry = ({ children, cacheKey = 'fp' }: TEmotionRegistryProps) => {
  const [{ cache, flush }] = useState(() => createRegistry(cacheKey));

  useServerInsertedHTML(() => {
    const names = flush();
    if (names.length === 0) return null;
    let styles = '';
    for (const name of names) {
      const style = cache.inserted[name];
      if (typeof style === 'string') styles += style;
    }
    return (
      <style
        key={cache.key}
        data-emotion={`${cache.key} ${names.join(' ')}`}
        dangerouslySetInnerHTML={{ __html: styles }}
      />
    );
  });

  return <CacheProvider value={cache}>{children}</CacheProvider>;
};
