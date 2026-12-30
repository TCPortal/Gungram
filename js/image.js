// Shrinks a photo in the browser until it fits in one database record.
// Redrawing it also strips hidden data such as the GPS location.
const MAX_SIDE = 1600;
const TARGET = 300 * 1024;
const LIMIT = 400 * 1024;

export async function shrink(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("That file couldn't be opened as a photo. Try a JPG or PNG.");
  }
  let side = MAX_SIDE;
  let best;
  while (side >= 500) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    for (const quality of [0.85, 0.75, 0.62, 0.5]) {
      const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", quality));
      if (!blob) continue;
      if (blob.size <= LIMIT) best = { blob, w, h };
      if (blob.size <= TARGET) return best;
    }
    if (best) return best;
    side = Math.round(side * 0.75);
  }
  throw new Error("That photo is too detailed to shrink. Try a smaller one.");
}
