
export const compressImage = (base64Str: string, maxWidth = 500, maxHeight = 500, quality = 0.6): Promise<string> => {
  return new Promise((resolve) => {
    if (!base64Str) {
      resolve('');
      return;
    }
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round(height * (maxWidth / width));
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round(width * (maxHeight / height));
            height = maxHeight;
          }
        }

        canvas.width = width || 300;
        canvas.height = height || 300;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(base64Str.length < 500000 ? base64Str : '');
          return;
        }

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let result = canvas.toDataURL('image/jpeg', quality);
        if (result.length > 350000) {
          result = canvas.toDataURL('image/jpeg', 0.4);
        }
        resolve(result);
      } catch (err) {
        console.error('Compression error:', err);
        resolve(base64Str.length < 500000 ? base64Str : '');
      }
    };
    img.onerror = () => {
      resolve(base64Str.length < 500000 ? base64Str : '');
    };
  });
};
