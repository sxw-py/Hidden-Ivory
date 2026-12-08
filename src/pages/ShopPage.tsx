import { useState } from 'react';
import ProductCard from '../components/ProductCard';
import { useProducts } from '../lib/useProducts';
import { groupProducts } from '../lib/productGrouping';

export default function ShopPage() {
  const { products, loading } = useProducts();
  const [sortBy, setSortBy] = useState('default');

  const productGroups = groupProducts(products);

  const sortedGroups = [...productGroups].sort((a, b) => {
    if (sortBy === 'price-asc') return a.primaryProduct.price - b.primaryProduct.price;
    if (sortBy === 'price-desc') return b.primaryProduct.price - a.primaryProduct.price;
    const orderA = a.primaryProduct.sortOrder ?? 0;
    const orderB = b.primaryProduct.sortOrder ?? 0;
    return orderA - orderB;
  });

  return (
    <div style={{ minHeight: '100vh', background: '#000000', paddingTop: 130 }}>

      {/* Header banner */}
      <div style={{ background:'#e5b876', padding:'clamp(3rem,6vw,5rem) clamp(1rem,4vw,2rem) clamp(2.5rem,5vw,4rem)', textAlign:'center', borderBottom:'1px solid #000000' }}>
        <p style={{ fontFamily:'"Cormorant SC",serif', fontSize:'0.7rem', letterSpacing:'0.35em', textTransform:'uppercase', color:'#000000', marginBottom:'1rem' }}>Season 1</p>
        <h1 className="font-blackletter" style={{ fontSize:'clamp(2rem,6vw,4rem)', color:'#000000', lineHeight:1.1, marginBottom:'1rem' }}>The Signatures Collection</h1>
        <div style={{ width:60, height:1, background:'linear-gradient(90deg,transparent,#000000,transparent)', margin:'0 auto' }} />
      </div>

      {/* Grid */}
      <div style={{ background:'#e5b876', padding:'clamp(2rem,5vw,4rem) clamp(1rem,4vw,2rem)' }}>
        <div style={{ maxWidth:1400, margin:'0 auto' }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'2rem', flexWrap:'wrap', gap:'1rem' }}>
            <p style={{ fontFamily:'"Cormorant Garamond",serif', fontSize:'0.9rem', color:'#000000', letterSpacing:'0.05em' }}>
              {loading ? '…' : `${productGroups.length} styles`}
            </p>
            <div style={{ display:'flex', alignItems:'center', gap:'0.75rem' }}>
              <label style={{ fontFamily:'"Cormorant SC",serif', fontSize:'0.75rem', letterSpacing:'0.15em', color:'#000000', textTransform:'uppercase' }}>Sort by</label>
              <select value={sortBy} onChange={e => setSortBy(e.target.value)} style={{ fontFamily:'"Cormorant Garamond",serif', fontSize:'0.9rem', color:'#000000', background:'transparent', border:'1px solid #000000', padding:'0.4rem 0.75rem', cursor:'pointer' }}>
                <option value="default">Default</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="product-grid">
              {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div style={{ aspectRatio: '3/4', borderRadius: 24, background: 'rgba(0,0,0,0.08)' }} />
                  <div style={{ height: 48 }} />
                </div>
              ))}
            </div>
          ) : (
            <div className="product-grid">
              {sortedGroups.map((g, i) => (
                <ProductCard key={g.groupKey} product={g.primaryProduct} group={g} priority={i === 0} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
