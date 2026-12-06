const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB

/**
 * Validates and converts an uploaded image File into base64 + preview URL.
 * @param {File} file
 * @returns {Promise<{ mimeType: string, data: string, previewUrl: string, name: string, size: number }>}
 */
export function readImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No file selected.'));
      return;
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      reject(new Error('Unsupported image format. Use JPEG, PNG, WebP, or GIF.'));
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      reject(new Error('Image exceeds the 4 MB size limit. Please choose a smaller image.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      if (commaIndex === -1) {
        reject(new Error('Unable to read image contents.'));
        return;
      }

      resolve({
        mimeType: file.type,
        data: result.slice(commaIndex + 1),
        previewUrl: result,
        name: file.name,
        size: file.size
      });
    };

    reader.onerror = () => {
      reject(new Error('Failed to read the selected image file.'));
    };

    reader.readAsDataURL(file);
  });
}

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
