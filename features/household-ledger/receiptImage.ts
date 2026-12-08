// The original stays in memory; the uploaded JPEG removes metadata and caps size.
export async function prepareReceiptImage(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("請選擇 JPG、PNG 或 WebP；HEIC 請先轉為 JPG");
  if (!file.size || file.size > 10 * 1024 * 1024)
    throw new Error("原圖需在 10 MB 以內");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(
        () => reject(new Error("圖片讀取逾時，請重新選圖")),
        10000,
      );
      img.onload = () => {
        window.clearTimeout(timer);
        resolve();
      };
      img.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error("無法讀取圖片，請重新拍攝或選圖"));
      };
      img.src = url;
    });
    if (
      !img.naturalWidth ||
      !img.naturalHeight ||
      img.naturalWidth * img.naturalHeight > 50_000_000
    )
      throw new Error("圖片尺寸過大，請裁切單據後再選圖");
    const ratio = Math.min(
      1,
      2048 / Math.max(img.naturalWidth, img.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("此裝置無法處理圖片");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    let result = canvas.toDataURL("image/jpeg", 0.88);
    if (result.length > 4_194_330) result = canvas.toDataURL("image/jpeg", 0.7);
    if (result.length > 4_194_330)
      throw new Error("圖片壓縮後仍過大，請裁切單據再試");
    return result;
  } finally {
    URL.revokeObjectURL(url);
  }
}
