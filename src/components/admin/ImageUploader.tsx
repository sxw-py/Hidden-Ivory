import { useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formatBytes, prepareUploadImages } from '../../lib/imageOptimization';

interface Props {
  productId: string;
  onUploaded: (url: string) => void;
}

export default function ImageUploader({ productId, onUploaded }: Props) {
  const [status, setStatus] = useState<'idle' | 'optimizing' | 'uploading'>('idle');
  const [lastSummary, setLastSummary] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const uploadFile = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const isHero = productId === 'hero';

    try {
      setStatus('optimizing');
      setLastSummary(null);

      const { displayFile, thumbFile, originalSize, displaySize } = await prepareUploadImages(file, !isHero);

      setStatus('uploading');
      const stamp = Date.now();
      const isWebP = displayFile.type === 'image/webp';
      const fallbackExt = displayFile.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop() || 'bin');
      const filename = isWebP ? `${stamp}_opt.webp` : `${stamp}.${fallbackExt}`;
      const mainPath = `${productId}/${filename}`;

      const { error } = await supabase.storage.from('product-images').upload(mainPath, displayFile, {
        upsert: true,
        cacheControl: '31536000',
        contentType: displayFile.type,
      });

      if (error) {
        console.error('Upload error:', error);
        alert('Upload failed: ' + error.message);
        return;
      }

      if (!isHero && thumbFile && isWebP) {
        const thumbPath = `thumbs/${mainPath}`;
        const { error: thumbError } = await supabase.storage.from('product-images').upload(thumbPath, thumbFile, {
          upsert: true,
          cacheControl: '31536000',
          contentType: thumbFile.type,
        });
        if (thumbError) {
          console.warn('Thumbnail upload skipped:', thumbError.message);
        }
      }

      const { data } = supabase.storage.from('product-images').getPublicUrl(mainPath);
      const savedPct = originalSize > 0 ? Math.max(0, Math.round((1 - displaySize / originalSize) * 100)) : 0;
      setLastSummary(`${formatBytes(originalSize)} → ${formatBytes(displaySize)} (${savedPct}% smaller)`);
      onUploaded(data.publicUrl);
    } catch (err) {
      console.error('Image optimization/upload error:', err);
      alert('Upload failed: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setStatus('idle');
    }
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list = productId === 'hero' ? [files[0]] : Array.from(files);
    for (const file of list) {
      await uploadFile(file);
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  const busy = status !== 'idle';

  return (
    <div
      onClick={() => { if (!busy) inputRef.current?.click(); }}
      onDragOver={e => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={e => { e.preventDefault(); setDragOver(false); if (!busy) void handleFiles(e.dataTransfer.files); }}
      style={{
        border: `1.5px dashed ${dragOver ? '#e5b876' : 'rgba(229,184,118,0.3)'}`,
        borderRadius: 8, padding: '1.5rem', textAlign: 'center', cursor: busy ? 'wait' : 'pointer',
        transition: 'border-color 0.3s ease, background 0.3s ease',
        background: dragOver ? 'rgba(229,184,118,0.05)' : 'transparent',
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={productId !== 'hero'}
        style={{ display: 'none' }}
        onChange={e => void handleFiles(e.target.files)}
      />
      {busy ? (
        <p style={{ fontFamily: '"Cormorant SC",serif', fontSize: '0.75rem', letterSpacing: '0.15em', color: '#e5b876' }}>
          {status === 'optimizing' ? 'Optimizing WebP…' : 'Uploading…'}
        </p>
      ) : (
        <>
          <p style={{ fontFamily: '"Cormorant SC",serif', fontSize: '0.75rem', letterSpacing: '0.15em', color: '#e5b876', marginBottom: '0.25rem' }}>Upload Image</p>
          <p style={{ fontFamily: '"Cormorant Garamond",serif', fontSize: '0.85rem', color: 'rgba(255,255,255,0.5)' }}>
            Click or drag &amp; drop (auto-resized to WebP)
          </p>
          {lastSummary && (
            <p style={{ fontFamily: 'system-ui, -apple-system, sans-serif', fontSize: '0.75rem', color: '#8fd19e', marginTop: '0.4rem' }}>
              {lastSummary}
            </p>
          )}
        </>
      )}
    </div>
  );
}
