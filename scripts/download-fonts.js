const https = require('https');
const fs = require('fs');
const path = require('path');

const fontsDir = path.join(__dirname, '..', 'src', 'fonts');
const publicFontsDir = path.join(__dirname, '..', 'public', 'fonts');

if (!fs.existsSync(fontsDir)) fs.mkdirSync(fontsDir, { recursive: true });
if (!fs.existsSync(publicFontsDir)) fs.mkdirSync(publicFontsDir, { recursive: true });

function download(url, filename) {
  return new Promise((resolve, reject) => {
    const dest = path.join(fontsDir, filename);
    const file = fs.createWriteStream(dest);
    const req = https.get(url, (res) => {
      if (res.statusCode === 302 || res.statusCode === 301) {
        return download(res.headers.location, filename).then(resolve).catch(reject);
      }
      res.pipe(file);
      file.on('finish', () => {
        file.close(() => {
          // Also copy to public/fonts for direct static access if needed
          fs.copyFileSync(dest, path.join(publicFontsDir, filename));
          const size = fs.statSync(dest).size;
          console.log(`Downloaded ${filename} (${(size / 1024).toFixed(1)} KB)`);
          resolve();
        });
      });
    });
    req.on('error', reject);
  });
}

function fetchText(url, headers = {}) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
      res.on('error', reject);
    });
  });
}

async function main() {
  console.log('Downloading offline fonts for Bangladesh Debaters Society...');

  // 1. Kalpurush (Standard Bengali editorial linotype font)
  try {
    await download('https://raw.githubusercontent.com/hmoazzem/bangla-fonts/master/kalpurush.ttf', 'kalpurush.ttf');
  } catch (err) {
    console.error('Error downloading Kalpurush:', err);
  }

  const chromeUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

  // 2. Inter font (latin subset: regular 400, medium 500, semibold 600, bold 700, or variable)
  try {
    const interCss = await fetchText('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap', { 'User-Agent': chromeUA });
    // Look for the /* latin */ section
    const latinMatch = interCss.match(/\/\* latin \*\/[\s\S]*?@font-face\s*\{([\s\S]*?)\}/);
    if (latinMatch) {
      const urlMatch = latinMatch[1].match(/url\((https:[^)]+\.woff2)\)/);
      if (urlMatch) {
        await download(urlMatch[1], 'Inter-Variable.woff2');
      }
    }
    // Also let's fetch specific individual weights if needed
    for (const w of ['400', '500', '600', '700']) {
      const specificCss = await fetchText(`https://fonts.googleapis.com/css2?family=Inter:wght@${w}&display=swap`, { 'User-Agent': chromeUA });
      const match = specificCss.match(/\/\* latin \*\/[\s\S]*?@font-face\s*\{([\s\S]*?)\}/);
      if (match) {
        const u = match[1].match(/url\((https:[^)]+\.woff2)\)/);
        if (u) await download(u[1], `Inter-${w}.woff2`);
      }
    }
  } catch (err) {
    console.error('Error downloading Inter fonts:', err);
  }

  // 3. Lora font (editorial serif: regular 400, semibold 600, bold 700, italic 400)
  try {
    for (const w of ['400', '600', '700']) {
      const normalCss = await fetchText(`https://fonts.googleapis.com/css2?family=Lora:wght@${w}&display=swap`, { 'User-Agent': chromeUA });
      const normalMatch = normalCss.match(/\/\* latin \*\/[\s\S]*?@font-face\s*\{([\s\S]*?)\}/);
      if (normalMatch) {
        const u = normalMatch[1].match(/url\((https:[^)]+\.woff2)\)/);
        if (u) await download(u[1], `Lora-${w}.woff2`);
      }
    }
    const italicCss = await fetchText('https://fonts.googleapis.com/css2?family=Lora:ital,wght@1,400&display=swap', { 'User-Agent': chromeUA });
    const italicMatch = italicCss.match(/\/\* latin \*\/[\s\S]*?@font-face\s*\{([\s\S]*?)\}/);
    if (italicMatch) {
      const u = italicMatch[1].match(/url\((https:[^)]+\.woff2)\)/);
      if (u) await download(u[1], 'Lora-400-Italic.woff2');
    }
  } catch (err) {
    console.error('Error downloading Lora fonts:', err);
  }

  // 4. Noto Serif Bengali (bengali subset: regular 400, semibold 600, bold 700)
  try {
    for (const w of ['400', '600', '700']) {
      const notoBengaliCss = await fetchText(`https://fonts.googleapis.com/css2?family=Noto+Serif+Bengali:wght@${w}&display=swap`, { 'User-Agent': chromeUA });
      const match = notoBengaliCss.match(/\/\* bengali \*\/[\s\S]*?@font-face\s*\{([\s\S]*?)\}/);
      if (match) {
        const u = match[1].match(/url\((https:[^)]+\.woff2)\)/);
        if (u) await download(u[1], `NotoSerifBengali-${w}.woff2`);
      }
    }
  } catch (err) {
    console.error('Error downloading Noto Serif Bengali fonts:', err);
  }

  console.log('Finished downloading all local font packages!');
}

main().catch(console.error);
