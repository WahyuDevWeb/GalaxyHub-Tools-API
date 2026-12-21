/**
 * Compresses a user-selected image file client-side into a compact JPEG data URL
 * so transfer proofs and Live Chat screenshots upload quickly and store safely.
 */
export async function compressImageFileToDataUrl(
  file: File,
  options: { maxDim?: number; quality?: number; maxBytes?: number } = {}
): Promise<string> {
  const maxDim = options.maxDim ?? 1200;
  const quality = options.quality ?? 0.78;
  const maxBytes = options.maxBytes ?? 650 * 1024;

  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type.toLowerCase())) {
    throw new Error('Format file harus berupa gambar JPG, PNG, atau WebP.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran gambar terlalu besar (maksimal 10 MB).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('File gambar tidak valid atau rusak.'));
    el.src = rawDataUrl;
  });

  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung kompresi gambar.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let q = quality;
  let result = canvas.toDataURL('image/jpeg', q);
  while (result.length > maxBytes * 1.37 && q > 0.42) {
    q -= 0.1;
    result = canvas.toDataURL('image/jpeg', q);
  }
  if (result.length > maxBytes * 1.65) {
    throw new Error('Ukuran gambar masih terlalu besar setelah dikompres. Coba screenshot lain.');
  }
  return result;
}
