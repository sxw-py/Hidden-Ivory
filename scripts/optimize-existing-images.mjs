import { createClient } from '@supabase/supabase-js';

const BUCKET = 'product-images';
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const DRY_RUN = process.argv.includes('--dry-run');
const DELETE_ORIGINALS = process.argv.includes('--delete-originals');

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Missing SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY env vars.');
  process.exit(1);
}

let sharp;
try {
  ({ default: sharp } = await import('sharp'));
} catch {
  console.error('Please install sharp temporarily first: npm install --no-save sharp');
  process.exit(1);
}

if (typeof globalThis.WebSocket === 'undefined') {
  globalThis.WebSocket = class { };
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

async function listAllObjects(prefix = '') {
  const results = [];
  const { data, error } = await supabase.storage.from(BUCKET).list(prefix, { limit: 1000 });
  if (error) throw error;
  for (const entry of data || []) {
    const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.id === null) {
      if (fullPath !== 'thumbs') {
        results.push(...(await listAllObjects(fullPath)));
      }
    } else {
      results.push({ path: fullPath, name: entry.name });
    }
  }
  return results;
}

const objects = await listAllObjects();
const urlMap = new Map();

for (const obj of objects) {
  if (obj.path.startsWith('thumbs/') || /_opt\.webp$/i.test(obj.name)) {
    continue;
  }
  if (!/\.(png|jpe?g|webp|avif)$/i.test(obj.name)) {
    continue;
  }

  const base = obj.path.replace(/\.[^/.]+$/, '');
  const optPath = `${base}_opt.webp`;
  const isHero = obj.path.startsWith('hero/');
  const thumbPath = `thumbs/${optPath}`;

  console.log(`Processing ${obj.path} -> ${optPath}`);
  if (DRY_RUN) continue;

  const { data: blob, error: dlErr } = await supabase.storage.from(BUCKET).download(obj.path);
  if (dlErr || !blob) {
    console.warn(`  Skipped (download failed): ${dlErr?.message}`);
    continue;
  }

  const inputBuf = Buffer.from(await blob.arrayBuffer());
  const displayBuf = await sharp(inputBuf)
    .rotate()
    .resize({ width: 1200, height: 1600, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

  const { error: upErr } = await supabase.storage.from(BUCKET).upload(optPath, displayBuf, {
    upsert: true,
    cacheControl: '31536000',
    contentType: 'image/webp',
  });
  if (upErr) {
    console.warn(`  Upload failed: ${upErr.message}`);
    continue;
  }

  if (!isHero) {
    const thumbBuf = await sharp(inputBuf)
      .rotate()
      .resize({ width: 420, height: 560, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 75 })
      .toBuffer();

    const { error: thumbErr } = await supabase.storage.from(BUCKET).upload(thumbPath, thumbBuf, {
      upsert: true,
      cacheControl: '31536000',
      contentType: 'image/webp',
    });
    if (thumbErr) {
      console.warn(`  Thumb upload failed: ${thumbErr.message}`);
    }
  }

  const { data: oldUrlData } = supabase.storage.from(BUCKET).getPublicUrl(obj.path);
  const { data: newUrlData } = supabase.storage.from(BUCKET).getPublicUrl(optPath);
  urlMap.set(oldUrlData.publicUrl, newUrlData.publicUrl);

  const saved = Math.round((1 - displayBuf.length / inputBuf.length) * 100);
  console.log(`  Saved ${saved}% (${Math.round(inputBuf.length / 1024)} KB -> ${Math.round(displayBuf.length / 1024)} KB)`);

  if (DELETE_ORIGINALS) {
    await supabase.storage.from(BUCKET).remove([obj.path]);
  }
}

if (!DRY_RUN && urlMap.size > 0) {
  const { data: rows, error: rowsErr } = await supabase.from('products').select('id, images');
  if (rowsErr) throw rowsErr;

  for (const row of rows || []) {
    const images = Array.isArray(row.images) ? row.images : [];
    let changed = false;
    const updated = images.map(url => {
      if (urlMap.has(url)) {
        changed = true;
        return urlMap.get(url);
      }
      return url;
    });

    if (changed) {
      const { error: updErr } = await supabase.from('products').update({ images: updated }).eq('id', row.id);
      if (updErr) {
        console.warn(`Failed updating product ${row.id}: ${updErr.message}`);
      } else {
        console.log(`Updated product ${row.id} image URLs`);
      }
    }
  }
}

console.log('Done.');
