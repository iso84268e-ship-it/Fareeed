import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const root = process.cwd();
const outImagesDir = path.join(root, 'public/assets/images');
const resourcesDir = path.join(root, 'resources');
const tauriIconsDir = path.join(root, 'src-tauri/icons');

fs.mkdirSync(outImagesDir, { recursive: true });
fs.mkdirSync(resourcesDir, { recursive: true });
fs.mkdirSync(tauriIconsDir, { recursive: true });

function run(cmd, args) {
  execFileSync(cmd, args, { stdio: 'inherit' });
}

function resolveChromiumExecutable() {
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

function buildBackgroundSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 512 512" fill="none">
    <defs>
      <linearGradient id="bg" x1="48" y1="24" x2="464" y2="488" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#147360" />
        <stop offset="50%" stop-color="#0E5A4A" />
        <stop offset="100%" stop-color="#07342A" />
      </linearGradient>
      <radialGradient id="halo" cx="50%" cy="46%" r="48%">
        <stop offset="0%" stop-color="#D9B45B" stop-opacity="0.16" />
        <stop offset="100%" stop-color="#D9B45B" stop-opacity="0" />
      </radialGradient>
    </defs>
    <rect width="512" height="512" fill="url(#bg)" />
    <circle cx="256" cy="240" r="220" fill="url(#halo)" />
  </svg>`;
}

function buildForegroundSvg(scale = 0.66) {
  const offset = ((1 - scale) * 512) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 512 512" fill="none">
    <defs>
      <linearGradient id="fg-gold" x1="160" y1="96" x2="352" y2="416" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#F5DF9F" />
        <stop offset="50%" stop-color="#D9B45B" />
        <stop offset="100%" stop-color="#B58927" />
      </linearGradient>
    </defs>
    <g transform="translate(${offset}, ${offset}) scale(${scale})">
      <path
        d="M128 408 V224 C128 148 184 102 256 76 C328 102 384 148 384 224 V408 Z"
        stroke="url(#fg-gold)"
        stroke-width="22"
        stroke-linecap="round"
        stroke-linejoin="round"
        fill="rgba(9, 65, 53, 0.35)"
      />
      <path d="M256 136 L267 154 L256 172 L245 154 Z" fill="url(#fg-gold)" />
      <rect x="198" y="244" width="26" height="86" rx="13" fill="url(#fg-gold)" />
      <rect x="243" y="206" width="26" height="132" rx="13" fill="url(#fg-gold)" />
      <rect x="288" y="244" width="26" height="86" rx="13" fill="url(#fg-gold)" />
    </g>
  </svg>`;
}

async function renderSvgToPng(browser, svgMarkup, outPath, size = 1024, omitBackground = false) {
  const page = await browser.newPage({
    viewport: { width: size, height: size },
    deviceScaleFactor: 1,
  });
  await page.setContent(
    `<!doctype html><html><body style="margin:0;padding:0;overflow:hidden;background:transparent;">${svgMarkup}</body></html>`
  );
  await page.screenshot({ path: outPath, omitBackground });
  await page.close();
}

async function main() {
  const iconSvg = fs.readFileSync(path.join(root, 'public/icon.svg'), 'utf8')
    .replace('<svg ', '<svg width="1024" height="1024" ');

  const browser = await chromium.launch({
    headless: true,
    ...(resolveChromiumExecutable() ? { executablePath: resolveChromiumExecutable() } : {}),
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const masterIconPath = path.join(resourcesDir, 'icon-master.png');
    await renderSvgToPng(browser, iconSvg, masterIconPath, 1024, true);
    await renderSvgToPng(browser, buildBackgroundSvg(), path.join(resourcesDir, 'icon-background.png'), 1024, false);
    await renderSvgToPng(browser, buildForegroundSvg(0.64), path.join(resourcesDir, 'icon-foreground.png'), 1024, true);
    await renderSvgToPng(browser, buildForegroundSvg(0.84), path.join(resourcesDir, 'icon-only.png'), 1024, true);
  } finally {
    await browser.close();
  }

  const masterIconPath = path.join(resourcesDir, 'icon-master.png');

  // Web & PWA icons
  run('convert', [masterIconPath, '-strip', '-resize', '192x192', path.join(root, 'public/pwa-192x192.png')]);
  run('convert', [masterIconPath, '-strip', '-resize', '512x512', path.join(root, 'public/app-icon-512.png')]);
  run('convert', [
    path.join(resourcesDir, 'icon-background.png'),
    path.join(resourcesDir, 'icon-foreground.png'),
    '-composite',
    '-strip',
    '-resize',
    '512x512',
    path.join(root, 'public/pwa-maskable-512x512.png'),
  ]);
  run('convert', [masterIconPath, '-strip', '-resize', '180x180', '-background', '#0E5A4A', '-alpha', 'remove', path.join(root, 'public/apple-touch-icon.png')]);
  run('convert', [masterIconPath, '-strip', '-resize', '1024x1024', '-background', '#0E5A4A', '-alpha', 'remove', path.join(resourcesDir, 'icon.png')]);
  run('convert', [masterIconPath, '-strip', '-define', 'icon:auto-resize=48,32,16', path.join(root, 'public/favicon.ico')]);

  // Capacitor splash screens (light + dark)
  run('convert', [
    '-size', '2732x2732', 'xc:#F8F5EE',
    '(', masterIconPath, '-resize', '560x560', ')',
    '-gravity', 'center', '-composite',
    path.join(resourcesDir, 'splash.png'),
  ]);
  run('convert', [
    '-size', '2732x2732', 'xc:#111412',
    '(', masterIconPath, '-resize', '560x560', ')',
    '-gravity', 'center', '-composite',
    path.join(resourcesDir, 'splash-dark.png'),
  ]);

  // Tauri desktop icons
  run('convert', [masterIconPath, '-strip', '-resize', '32x32', path.join(tauriIconsDir, '32x32.png')]);
  run('convert', [masterIconPath, '-strip', '-resize', '128x128', path.join(tauriIconsDir, '128x128.png')]);
  run('convert', [masterIconPath, '-strip', '-resize', '256x256', path.join(tauriIconsDir, '128x128@2x.png')]);
  run('convert', [masterIconPath, '-strip', '-resize', '512x512', path.join(tauriIconsDir, 'icon.png')]);
  run('convert', [masterIconPath, '-strip', '-define', 'icon:auto-resize=256,128,64,48,32,16', path.join(tauriIconsDir, 'icon.ico')]);

  // Reciter portraits (WebP / AVIF / JPG)
  const portraitSource = path.join(root, 'public/reciter_avatar.jpg');
  if (fs.existsSync(portraitSource)) {
    for (const size of [256, 512, 1024]) {
      const base = path.join(outImagesDir, `reciter-portrait-${size}`);
      run('convert', [portraitSource, '-auto-orient', '-strip', '-resize', `${size}x${size}^`, '-gravity', 'north', '-extent', `${size}x${size}`, '-quality', '84', `${base}.webp`]);
      run('convert', [portraitSource, '-auto-orient', '-strip', '-resize', `${size}x${size}^`, '-gravity', 'north', '-extent', `${size}x${size}`, '-quality', '66', `${base}.avif`]);
      if (size === 512) {
        run('convert', [portraitSource, '-auto-orient', '-strip', '-resize', `${size}x${size}^`, '-gravity', 'north', '-extent', `${size}x${size}`, '-quality', '84', `${base}.jpg`]);
      }
    }
  }

  console.log('Generated distinct Sakina brand icons, splashes, Tauri icons, and reciter portraits.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
