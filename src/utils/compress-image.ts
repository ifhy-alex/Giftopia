const MAX_SIDE_PX = 920;
const QUALITY = 0.8;

/**
 * Redimensiona y comprime una foto del teléfono en el navegador (WebP con fallback a JPEG)
 * para que pese ~60-140 KB y suba en menos de medio segundo.
 */
export async function compressGiftImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecciona un archivo de imagen válido.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('La foto supera los 15 MB. Elige una imagen más liviana.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('No se pudo leer esta imagen. Usa JPG o PNG.'));
      element.src = bitmapUrl;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      throw new Error('Dimensiones de imagen inválidas.');
    }

    const scale = Math.min(1, MAX_SIDE_PX / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Tu navegador no pudo procesar la imagen.');
    }

    // Fondo blanco suave por si la imagen PNG tiene transparencias
    ctx.fillStyle = '#FFFBF1';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    let dataUrl = canvas.toDataURL('image/webp', QUALITY);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', QUALITY);
    }

    if (dataUrl.length > 850_000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.65);
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
