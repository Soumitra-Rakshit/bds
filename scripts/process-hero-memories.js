const sharp = require("sharp");
const fs = require("fs");
const path = require("path");

const SRC_DIR =
  "C:/Users/Soumitra Rakshit/.gemini/antigravity/brain/8c48ffc9-cad3-4224-90ee-943c29efddaf/.user_uploaded";
const OUT_DIR = path.join(__dirname, "..", "public", "images", "memories");

const TARGET_W = 900;
const TARGET_H = 1200;

fs.mkdirSync(OUT_DIR, { recursive: true });

function createVerticalFeatherMask(w, h, topFeatherPx, bottomFeatherPx) {
  const buf = Buffer.alloc(w * h);
  for (let y = 0; y < h; y++) {
    let alpha = 255;
    if (topFeatherPx > 0 && y < topFeatherPx) {
      alpha = Math.round((y / topFeatherPx) * 255);
    } else if (bottomFeatherPx > 0 && y >= h - bottomFeatherPx) {
      alpha = Math.round(((h - 1 - y) / bottomFeatherPx) * 255);
    }
    buf.fill(alpha, y * w, (y + 1) * w);
  }
  return sharp(buf, { raw: { width: w, height: h, channels: 1 } }).png().toBuffer();
}

async function processPortrait4x5(srcFile, outFile) {
  const srcPath = path.join(SRC_DIR, srcFile);
  const outPath = path.join(OUT_DIR, outFile);
  await sharp(srcPath)
    .extract({ left: 25, top: 0, width: 768, height: 1024 })
    .resize(TARGET_W, TARGET_H, { fit: "cover" })
    .webp({ quality: 88 })
    .toFile(outPath);
}

async function processTallerPortrait(srcFile, outFile) {
  const srcPath = path.join(SRC_DIR, srcFile);
  const outPath = path.join(OUT_DIR, outFile);
  await sharp(srcPath)
    .extract({ left: 0, top: 29, width: 724, height: 965 })
    .resize(TARGET_W, TARGET_H, { fit: "cover" })
    .webp({ quality: 88 })
    .toFile(outPath);
}

async function processSquareWithBackdrop(srcFile, outFile) {
  const srcPath = path.join(SRC_DIR, srcFile);
  const outPath = path.join(OUT_DIR, outFile);

  const backdrop = await sharp(srcPath)
    .resize(TARGET_W, TARGET_H, { fit: "cover", position: "centre" })
    .blur(28)
    .modulate({ brightness: 0.78, saturation: 1.15 })
    .toBuffer();

  const fgW = 900;
  const fgH = 900;
  const fgRaw = await sharp(srcPath)
    .resize(fgW, fgH, { fit: "cover" })
    .ensureAlpha()
    .toBuffer();

  const mask = await createVerticalFeatherMask(fgW, fgH, 44, 44);
  const fgFeathered = await sharp(fgRaw)
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();

  await sharp(backdrop)
    .composite([{ input: fgFeathered, top: Math.round((TARGET_H - fgH) / 2), left: 0 }])
    .webp({ quality: 88 })
    .toFile(outPath);
}

async function processDarkVignetteSquare(srcFile, outFile) {
  const srcPath = path.join(SRC_DIR, srcFile);
  const outPath = path.join(OUT_DIR, outFile);

  const topExt = await sharp(srcPath)
    .extract({ left: 0, top: 0, width: 1024, height: 160 })
    .resize(TARGET_W, 140, { fit: "cover" })
    .blur(20)
    .modulate({ brightness: 0.55 })
    .toBuffer();

  const fgW = 900;
  const fgH = 900;
  const fgRaw = await sharp(srcPath)
    .resize(fgW, fgH, { fit: "cover" })
    .ensureAlpha()
    .toBuffer();

  const mask = await createVerticalFeatherMask(fgW, fgH, 42, 0);
  const fgFeathered = await sharp(fgRaw)
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: TARGET_W,
      height: TARGET_H,
      channels: 3,
      background: { r: 0, g: 0, b: 0 },
    },
  })
    .composite([
      { input: topExt, top: 0, left: 0 },
      { input: fgFeathered, top: 110, left: 0 },
    ])
    .webp({ quality: 88 })
    .toFile(outPath);
}

async function main() {
  await Promise.all([
    processPortrait4x5("media_1795596582641_67dbdc7c.jpg", "memory-01-swadhin-bangla-champion.webp"),
    processPortrait4x5("media_1795596618359_313afa2a.jpg", "memory-03-invitationals-champion.webp"),
    processPortrait4x5("media_1795596623593_e6ed219a.jpg", "memory-04-invitationals-best-final.webp"),
    processPortrait4x5("media_1795596628576_82ca0319.jpg", "memory-05-invitationals-dot.webp"),
    processPortrait4x5("media_1795596634082_edada4e3.jpg", "memory-06-invitationals-runners-up.webp"),
    processTallerPortrait("media_1795596651941_18e14d8f.jpg", "memory-08-northern-discourse-dot.webp"),
    processPortrait4x5("media_1795598307889_53c8bc15.jpg", "memory-09-50-50-soumitra-rakshit.webp"),
    processDarkVignetteSquare("media_1795598331388_71124a67.jpg", "memory-10-ec-faiyaz-ahnaf.webp"),
    processSquareWithBackdrop("media_1795598343377_ec3544f4.jpg", "memory-11-munjara-e-salimullah-runners-up.webp"),
    processDarkVignetteSquare("media_1795598356081_28c89ec2.jpg", "memory-12-ec-zaman-apple.webp"),
    processDarkVignetteSquare("media_1795598362632_083b1bf6.jpg", "memory-13-ec-soumitra-rakshit.webp"),
    processDarkVignetteSquare("media_1795598369471_ab44545c.jpg", "memory-14-ec-hasibur-rahman.webp"),
    processDarkVignetteSquare("media_1795598373580_d8136718.jpg", "memory-15-ec-manjurul-hasan.webp"),
    processDarkVignetteSquare("media_1795598390434_1f84dd52.jpg", "memory-16-rc-munim-mushfirat.webp"),
    processPortrait4x5("media_1795598405006_994c2a84.jpg", "memory-17-50-50-zobayed-hossain.webp"),
  ]);

  const files = fs.readdirSync(OUT_DIR).sort();
  for (const f of files) {
    const m = await sharp(path.join(OUT_DIR, f)).metadata();
    console.log(f, `${m.width}x${m.height}`, m.format, `${(fs.statSync(path.join(OUT_DIR, f)).size / 1024).toFixed(1)}KB`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
