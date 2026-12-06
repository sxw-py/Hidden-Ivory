import { useState, useEffect } from 'react';
import { supabase } from './supabase';
import type { Product } from './products';

export function mapRow(row: Record<string, unknown>): Product {
  return {
    id:          row.id as string,
    name:        row.name as string,
    price:       row.price as number,
    images:      (row.images as string[]) || [],
    description: row.description as string,
    details:     (row.details as string[]) || [],
    category:    row.category as string,
    sizes:       (row.sizes as string[] | null) ?? undefined,
    colors:      (row.colors as string[] | null) ?? undefined,
    inStock:     row.in_stock as boolean,
    isFeatured:  (row.is_featured as boolean) ?? false,
    sortOrder:   (row.sort_order as number) ?? 0,
  };
}

declare global {
  interface Window {
    __HI_PRODUCTS_PROMISE__?: Promise<Record<string, unknown>[] | null>;
  }
}

let globalProductsCache: Product[] | null = null;
let globalProductsPromise: Promise<Product[]> | null = null;

export function prefetchProducts(force = false): Promise<Product[]> {
  if (globalProductsCache && !force) {
    return Promise.resolve(globalProductsCache);
  }
  if (!globalProductsPromise || force) {
    globalProductsPromise = (async () => {
      if (!force && typeof window !== 'undefined' && window.__HI_PRODUCTS_PROMISE__) {
        const prefetched = await window.__HI_PRODUCTS_PROMISE__;
        if (Array.isArray(prefetched) && prefetched.length > 0) {
          const mapped = prefetched.map(mapRow);
          globalProductsCache = mapped;
          return mapped;
        }
      }

      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('sort_order', { ascending: true, nullsFirst: false });
      if (error || !data || data.length === 0) {
        throw new Error(error?.message ?? 'No products found');
      }
      const mapped = data.map(mapRow);
      globalProductsCache = mapped;
      return mapped;
    })();
  }
  return globalProductsPromise;
}

export function useProducts() {
  const [products, setProducts] = useState<Product[]>(globalProductsCache || []);
  const [loading,  setLoading]  = useState(!globalProductsCache);
  const [error,    setError]    = useState<string | null>(null);

  const fetchProducts = (force = false) => {
    if (globalProductsCache && !force) {
      setProducts(globalProductsCache);
      setLoading(false);
      return;
    }

    setLoading(true);
    prefetchProducts(force)
      .then((mapped) => {
        setProducts(mapped);
        setError(null);
        setLoading(false);
      })
      .catch(async (err) => {
        setError(err.message);
        if (!globalProductsCache) {
          const { products: fallback } = await import('./products');
          setProducts(fallback);
        }
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  return { products, loading, error, refresh: () => fetchProducts(true) };
}

export function useProduct(id: string) {
  const cachedMatch = globalProductsCache?.find(p => p.id === id) || null;
  const [product, setProduct] = useState<Product | null>(cachedMatch);
  const [loading, setLoading] = useState(!cachedMatch);
  const [error,   setError]   = useState<string | null>(null);

  useEffect(() => {
    if (cachedMatch) {
      setProduct(cachedMatch);
      setLoading(false);
      return;
    }

    supabase.from('products').select('*').eq('id', id).single()
      .then(
        async ({ data, error }) => {
          if (error || !data) {
            setError(error?.message ?? null);
            const { products: fallback } = await import('./products');
            setProduct(fallback.find(p => p.id === id) || null);
          } else {
            setProduct(mapRow(data as Record<string, unknown>));
          }
          setLoading(false);
        },
        async () => {
          const { products: fallback } = await import('./products');
          setProduct(fallback.find(p => p.id === id) || null);
          setLoading(false);
        }
      );
  }, [id, cachedMatch]);

  return { product, loading, error };
}
