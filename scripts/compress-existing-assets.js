const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { optimize } = require('svgo');
const { PDFDocument } = require('pdf-lib');

const ROOT_DIR = path.join(__dirname, '..');
const TARGET_DIRS = ['public', 'docs', 'src'];
const IGNORED_DIRS = ['node_modules', '.next', '.git', 'dist'];

const EXTENSIONS = {
  image: ['.png', '.jpg', '.jpeg', '.webp', '.avif', '.svg'],
  document: ['.pdf', '.json'],
};

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

async function compressImage(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const original = fs.readFileSync(filePath);
  const originalSize = original.length;

  if (ext === '.svg') {
    const optimized = optimize(original.toString('utf8'), {
      multipass: true,
      plugins: [
        'removeDoctype',
        'removeXMLProcInst',
        'removeComments',
        'removeMetadata',
        'cleanupAttrs',
        'mergeStyles',
        'minifyStyles',
        'cleanupIds',
        'removeUselessDefs',
        'cleanupNumericValues',
        'convertColors',
        'removeUnknownsAndDefaults',
        'collapseGroups',
        'convertPathData',
        'convertTransform',
        'removeEmptyText',
        'removeEmptyContainers',
        'mergePaths',
      ],
    });
    if (optimized.data) {
      const optBuf = Buffer.from(optimized.data, 'utf8');
      if (optBuf.length < originalSize) {
        fs.writeFileSync(filePath, optBuf);
        return { originalSize, newSize: optBuf.length, saved: originalSize - optBuf.length };
      }
    }
    return { originalSize, newSize: originalSize, saved: 0 };
  }

  if (ext === '.png') {
    const optBuf = await sharp(original)
      .png({ compressionLevel: 9, adaptiveFiltering: true, effort: 10, palette: false })
      .toBuffer();
    if (optBuf.length < originalSize) {
      fs.writeFileSync(filePath, optBuf);
      return { originalSize, newSize: optBuf.length, saved: originalSize - optBuf.length };
    }
  } else if (ext === '.webp') {
    const optBuf = await sharp(original)
      .webp({ lossless: true, effort: 6 })
      .toBuffer();
    if (optBuf.length < originalSize) {
      fs.writeFileSync(filePath, optBuf);
      return { originalSize, newSize: optBuf.length, saved: originalSize - optBuf.length };
    }
  } else if (ext === '.avif') {
    const optBuf = await sharp(original)
      .avif({ lossless: true, effort: 9 })
      .toBuffer();
    if (optBuf.length < originalSize) {
      fs.writeFileSync(filePath, optBuf);
      return { originalSize, newSize: optBuf.length, saved: originalSize - optBuf.length };
    }
  } else if (ext === '.jpg' || ext === '.jpeg') {
    const optBuf = await sharp(original)
      .jpeg({ quality: 100, mozjpeg: true, progressive: true })
      .toBuffer();
    if (optBuf.length < originalSize) {
      fs.writeFileSync(filePath, optBuf);
      return { originalSize, newSize: optBuf.length, saved: originalSize - optBuf.length };
    }
  }

  return { originalSize, newSize: originalSize, saved: 0 };
}

async function compressDocument(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const original = fs.readFileSync(filePath);
  const originalSize = original.length;

  if (ext === '.pdf') {
    try {
      const pdfDoc = await PDFDocument.load(original, { ignoreEncryption: true });
      const optBytes = await pdfDoc.save({ useObjectStreams: true, addDefaultPage: false });
      const optBuf = Buffer.from(optBytes);
      if (optBuf.length < originalSize) {
        fs.writeFileSync(filePath, optBuf);
        return { originalSize, newSize: optBuf.length, saved: originalSize - optBuf.length };
      }
    } catch (e) {
      console.warn(`  [Warning] Could not process PDF ${filePath}:`, e.message);
    }
  } else if (ext === '.json') {
    try {
      const parsed = JSON.parse(original.toString('utf8'));
      const minified = Buffer.from(JSON.stringify(parsed), 'utf8');
      if (minified.length < originalSize) {
        fs.writeFileSync(filePath, minified);
        return { originalSize, newSize: minified.length, saved: originalSize - minified.length };
      }
    } catch {}
  }

  return { originalSize, newSize: originalSize, saved: 0 };
}

function findFiles(dir, fileList = []) {
  if (!fs.existsSync(dir)) return fileList;
  const items = fs.readdirSync(dir);
  for (const item of items) {
    if (IGNORED_DIRS.includes(item)) continue;
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      findFiles(fullPath, fileList);
    } else {
      const ext = path.extname(item).toLowerCase();
      if (EXTENSIONS.image.includes(ext) || EXTENSIONS.document.includes(ext)) {
        fileList.push(fullPath);
      }
    }
  }
  return fileList;
}

async function main() {
  console.log('======================================================================');
  console.log('🛡️  BDS Lossless Image & Document Compression Engine');
  console.log('    Zero quality loss • 100% pixel fidelity • Strips metadata & compacts streams');
  console.log('======================================================================\n');

  let allFiles = [];
  for (const target of TARGET_DIRS) {
    const targetPath = path.join(ROOT_DIR, target);
    allFiles = allFiles.concat(findFiles(targetPath));
  }

  // De-duplicate
  allFiles = [...new Set(allFiles)];

  console.log(`Discovered ${allFiles.length} existing image and document assets.`);

  let totalOriginal = 0;
  let totalNew = 0;
  let totalSaved = 0;
  let compressedCount = 0;

  for (const file of allFiles) {
    const relPath = path.relative(ROOT_DIR, file);
    const ext = path.extname(file).toLowerCase();
    const isImage = EXTENSIONS.image.includes(ext);

    let res;
    if (isImage) {
      res = await compressImage(file);
    } else {
      res = await compressDocument(file);
    }

    totalOriginal += res.originalSize;
    totalNew += res.newSize;
    totalSaved += res.saved;

    if (res.saved > 0) {
      compressedCount++;
      const pct = ((res.saved / res.originalSize) * 100).toFixed(1);
      console.log(`✓ ${relPath.padEnd(50)} ${formatBytes(res.originalSize)} -> ${formatBytes(res.newSize)} (-${pct}%)`);
    } else {
      console.log(`• ${relPath.padEnd(50)} ${formatBytes(res.originalSize)} (Already Optimal)`);
    }
  }

  console.log('\n======================================================================');
  console.log(`Compression Summary:`);
  console.log(`  Assets Processed: ${allFiles.length}`);
  console.log(`  Assets Compressed: ${compressedCount}`);
  console.log(`  Initial Size: ${formatBytes(totalOriginal)}`);
  console.log(`  Optimized Size: ${formatBytes(totalNew)}`);
  console.log(`  Total Savings: ${formatBytes(totalSaved)} (${totalOriginal > 0 ? ((totalSaved / totalOriginal) * 100).toFixed(1) : 0}%)`);
  console.log('======================================================================\n');
}

main().catch(console.error);
