import { supabase } from './supabase';

declare global {
  interface Window {
    __HI_HERO_PROMISE__?: Promise<string | null>;
  }
}

const FALLBACK_HERO = '/brand_story.webp';

let cachedHeroImg: string | null = null;
let cachedHeroPromise: Promise<string> | null = null;

export function getCachedHeroImage(): string | null {
  return cachedHeroImg;
}

export function prefetchHeroImage(): Promise<string> {
  if (cachedHeroImg) return Promise.resolve(cachedHeroImg);
  if (!cachedHeroPromise) {
    cachedHeroPromise = (async () => {
      if (typeof window !== 'undefined' && window.__HI_HERO_PROMISE__) {
        const prefetchedUrl = await window.__HI_HERO_PROMISE__;
        if (prefetchedUrl) {
          cachedHeroImg = prefetchedUrl;
          return prefetchedUrl;
        }
      }

      const { data } = await supabase.storage
        .from('product-images')
        .list('hero', { limit: 1, sortBy: { column: 'created_at', order: 'desc' } });

      if (data && data.length > 0) {
        const { data: { publicUrl } } = supabase.storage
          .from('product-images')
          .getPublicUrl(`hero/${data[0].name}`);
        cachedHeroImg = publicUrl;
        return publicUrl;
      }

      cachedHeroImg = FALLBACK_HERO;
      return FALLBACK_HERO;
    })().catch(() => {
      cachedHeroImg = FALLBACK_HERO;
      return FALLBACK_HERO;
    });
  }
  return cachedHeroPromise;
}
