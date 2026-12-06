import { supabase } from './supabase';

const FALLBACK_HERO = '/brand_story.webp';

let cachedHeroImg: string | null = null;
let cachedHeroPromise: Promise<string> | null = null;

export function getCachedHeroImage(): string | null {
  return cachedHeroImg;
}

export function prefetchHeroImage(): Promise<string> {
  if (cachedHeroImg) return Promise.resolve(cachedHeroImg);
  if (!cachedHeroPromise) {
    cachedHeroPromise = supabase.storage
      .from('product-images')
      .list('hero', { limit: 1, sortBy: { column: 'created_at', order: 'desc' } })
      .then(({ data }) => {
        if (data && data.length > 0) {
          const { data: { publicUrl } } = supabase.storage
            .from('product-images')
            .getPublicUrl(`hero/${data[0].name}`);
          cachedHeroImg = publicUrl;
          return publicUrl;
        }
        cachedHeroImg = FALLBACK_HERO;
        return FALLBACK_HERO;
      })
      .catch(() => {
        cachedHeroImg = FALLBACK_HERO;
        return FALLBACK_HERO;
      });
  }
  return cachedHeroPromise;
}
