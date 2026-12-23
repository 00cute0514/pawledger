const clamp = (v: number) => Math.round(Math.max(0, Math.min(v, 100)));

export function validatePhotoPixels(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
): { ok: true } | { ok: false; message: string } {
  const size = w * h;
  if (size <= 0 || rgba.length < size * 4) {
    return {
      ok: false,
      message: "Cannot read image pixels. Choose another photo.",
    };
  }
  let visible = 0;
  let sum = 0;
  let sumSq = 0;
  let minR = 255,
    maxR = 0,
    minG = 255,
    maxG = 0,
    minB = 255,
    maxB = 0;
  for (let i = 0; i < size; i++) {
    const off = i * 4;
    const a = rgba[off + 3];
    if (a < 16) continue;
    const r = rgba[off];
    const g = rgba[off + 1];
    const b = rgba[off + 2];
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    visible++;
    sum += luma;
    sumSq += luma * luma;
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
    if (g < minG) minG = g;
    if (g > maxG) maxG = g;
    if (b < minB) minB = b;
    if (b > maxB) maxB = b;
  }
  if (visible / size < 0.05) {
    return {
      ok: false,
      message:
        "This image is blank or mostly transparent. Choose a clear photo of the animal.",
    };
  }
  const mean = sum / visible;
  const lumaSd = Math.sqrt(Math.max(0, sumSq / visible - mean * mean));
  const channelSpread = Math.max(maxR - minR, maxG - minG, maxB - minB);
  if (lumaSd < 1.5 && channelSpread < 8) {
    return {
      ok: false,
      message:
        "This image appears blank or solid-coloured. Choose an actual photo of the animal.",
    };
  }
  return { ok: true };
}

export function analyze(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  original: number,
) {
  const size = w * h;
  const gray = new Float64Array(size);
  let sum = 0,
    square = 0,
    color = 0,
    colorSq = 0;
  for (let i = 0; i < size; i++) {
    const r = data[i * 4],
      g = data[i * 4 + 1],
      b = data[i * 4 + 2];
    const v = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    gray[i] = v;
    sum += v;
    square += v * v;
    color += chroma;
    colorSq += chroma * chroma;
  }
  let lap = 0,
    lapSq = 0,
    center = 0,
    total = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const edge =
        gray[i - 1] + gray[i + 1] + gray[i - w] + gray[i + w] - 4 * gray[i];
      lap += edge;
      lapSq += edge * edge;
      if (Math.abs(x / w - 0.5) < 0.25 && Math.abs(y / h - 0.5) < 0.25)
        center += Math.abs(edge);
      total += Math.abs(edge);
    }
  const count = (w - 2) * (h - 2);
  const variance = Math.max(0, lapSq / count - (lap / count) ** 2);
  const mean = sum / size;
  const contrast = Math.sqrt(Math.max(0, square / size - mean ** 2));
  const chroma = Math.sqrt(Math.max(0, colorSq / size - (color / size) ** 2));
  const focus = total ? center / total : 0;
  return [
    {
      label: "Focus",
      raw: "Sharpness (Lap. var " + variance.toFixed(1) + ")",
      value: clamp(variance / 2),
      tip: "Tap the nearer eye to focus. Brace both elbows.",
    },
    {
      label: "Exposure",
      raw: "Brightness (mean " + mean.toFixed(1) + "/255)",
      value: clamp(100 - Math.abs(mean - 128) * 0.95),
      tip:
        mean < 128
          ? "Face a bright window with the light behind you."
          : "Move out of direct sun to keep detail in pale fur.",
    },
    {
      label: "Contrast",
      raw: "Tone range (SD " + contrast.toFixed(1) + ")",
      value: clamp(contrast * 1.8),
      tip: "Use gentle side light to reveal fur texture.",
    },
    {
      label: "Framing",
      raw: (focus * 100).toFixed(1) + "% center edges",
      value: clamp(focus * 250),
      tip: "Move closer and place the eyes near the middle.",
    },
    {
      label: "Colour",
      raw: "Colour richness (Chroma SD " + chroma.toFixed(1) + ")",
      value: clamp(chroma * 3),
      tip: "Try a plain backdrop that separates from the coat.",
    },
    {
      label: "Resolution",
      raw: original + " px short side",
      value: clamp(original / 10),
      tip: "Use the original file instead of a screenshot.",
    },
  ];
}

export async function readPhoto(file: File) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw Error("Choose a PNG, JPEG or WebP up to 10 MB.");
  const bmp = await createImageBitmap(file).catch(() => {
    throw Error("Cannot decode this image. Try another photo.");
  });
  try {
    const { width, height } = bmp;
    const ratio = Math.min(1, 512 / Math.max(width, height));
    const w = Math.round(width * ratio),
      h = Math.round(height * ratio);
    if (width * height > 24000000 || Math.min(w, h) < 16)
      throw Error(
        "Choose a photo under 24 MP, at least 16 pixels on both sides, without extreme cropping.",
      );
    const probe = document.createElement("canvas");
    probe.width = w;
    probe.height = h;
    const probeCtx = probe.getContext("2d", { willReadFrequently: true })!;
    probeCtx.clearRect(0, 0, w, h);
    probeCtx.drawImage(bmp, 0, 0, w, h);
    const check = validatePhotoPixels(
      probeCtx.getImageData(0, 0, w, h).data,
      w,
      h,
    );
    if (!check.ok) throw Error(check.message);

    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    return {
      src: c.toDataURL("image/jpeg", 0.91),
      width,
      height,
      metrics: analyze(
        ctx.getImageData(0, 0, w, h).data,
        w,
        h,
        Math.min(width, height),
      ),
    };
  } finally {
    bmp.close();
  }
}
