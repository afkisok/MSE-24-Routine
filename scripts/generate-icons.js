import fs from 'fs';
import path from 'path';
import { Resvg } from '@resvg/resvg-js';

const publicDir = path.resolve('public');
const svgPath = path.join(publicDir, 'icon.svg');
const svgSource = fs.readFileSync(svgPath, 'utf8');

// Extract the raw MSE '24 vector shapes inside <g ...>...</g> from icon.svg
const groupMatch = svgSource.match(/<g[^>]*>([\s\S]*)<\/g>/);
if (!groupMatch) {
  throw new Error('Could not find MSE 24 glyph group in public/icon.svg');
}
const glyphShapes = groupMatch[1];

const GLYPH_CENTER_X = 299.225;
const GLYPH_CENTER_Y = 290.57;

function buildStandardSvg(circleDiameterPct, textScale) {
  const radius = (512 * (circleDiameterPct / 100)) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#f4f3ef"/>
  <circle cx="256" cy="256" r="${radius}" fill="#1c1917"/>
  <g fill="#f4f3ef" transform="translate(256 256) scale(${textScale}) translate(-${GLYPH_CENTER_X} -${GLYPH_CENTER_Y})">${glyphShapes}</g>
</svg>`;
}

function buildMonochromeSvg(circleDiameterPct, textScale) {
  const radius = (512 * (circleDiameterPct / 100)) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <mask id="mono-cutout">
      <rect width="512" height="512" fill="black"/>
      <circle cx="256" cy="256" r="${radius}" fill="white"/>
      <g fill="black" transform="translate(256 256) scale(${textScale}) translate(-${GLYPH_CENTER_X} -${GLYPH_CENTER_Y})">${glyphShapes}</g>
    </mask>
  </defs>
  <rect width="512" height="512" fill="#FFFFFF" mask="url(#mono-cutout)"/>
</svg>`;
}

function renderPng(svg, size) {
  const resvg = new Resvg(svg, {
    fitTo: {
      mode: 'width',
      value: size,
    },
  });
  return resvg.render().asPng();
}

/**
 * Packages an array of { size, png } PNG buffers into a standard multi-resolution .ico file.
 */
function buildIco(entries) {
  const count = entries.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  let offset = headerSize + count * dirEntrySize;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);

  const dirBuffers = [];
  const dataBuffers = [];

  for (const { size, png } of entries) {
    const dir = Buffer.alloc(dirEntrySize);
    dir[0] = size >= 256 ? 0 : size;
    dir[1] = size >= 256 ? 0 : size;
    dir[2] = 0;
    dir[3] = 0;
    dir.writeUInt16LE(1, 4);
    dir.writeUInt16LE(32, 6);
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);

    dirBuffers.push(dir);
    dataBuffers.push(png);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirBuffers, ...dataBuffers]);
}

// 1. Delete legacy duplicate pwa-*.png files if present
for (const legacyFile of ['pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png']) {
  const legacyPath = path.join(publicDir, legacyFile);
  if (fs.existsSync(legacyPath)) {
    fs.unlinkSync(legacyPath);
    console.log(`Removed legacy ${legacyFile}`);
  }
}

// 2. Standard ("any") / Favicon / Apple Touch icons: 84% circle diameter with larger legible text
const anySvg = buildStandardSvg(84, 0.62);
fs.writeFileSync(svgPath, `${anySvg}\n`);
console.log('Updated icon.svg (84% circle)');

for (const { file, size } of [
  { file: 'favicon-16x16.png', size: 16 },
  { file: 'favicon-32x32.png', size: 32 },
  { file: 'apple-touch-icon.png', size: 180 },
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
]) {
  fs.writeFileSync(path.join(publicDir, file), renderPng(anySvg, size));
  console.log(`Generated ${file} (${size}x${size})`);
}

const icoBuffer = buildIco([16, 32, 48].map((size) => ({ size, png: renderPng(anySvg, size) })));
fs.writeFileSync(path.join(publicDir, 'favicon.ico'), icoBuffer);
console.log('Generated favicon.ico (16x16, 32x32, 48x48)');

// 3. Maskable icons: full-bleed #f4f3ef background, 55% #1c1917 circle (106px @ 192, 282px @ 512)
const maskableSvg = buildStandardSvg(55, 0.40);
for (const { file, size } of [
  { file: 'icon-maskable-192.png', size: 192 },
  { file: 'icon-maskable-512.png', size: 512 },
]) {
  fs.writeFileSync(path.join(publicDir, file), renderPng(maskableSvg, size));
  console.log(`Generated ${file} (${size}x${size})`);
}

// 4. Monochrome themed icons: transparent background, 55% #FFFFFF circle, transparent MSE '24 cutout
const monochromeSvg = buildMonochromeSvg(55, 0.40);
for (const { file, size } of [
  { file: 'icon-monochrome-192.png', size: 192 },
  { file: 'icon-monochrome-512.png', size: 512 },
]) {
  fs.writeFileSync(path.join(publicDir, file), renderPng(monochromeSvg, size));
  console.log(`Generated ${file} (${size}x${size})`);
}
