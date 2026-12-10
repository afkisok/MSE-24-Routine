import fs from 'fs';
import path from 'path';
import { Resvg } from '@resvg/resvg-js';

const publicDir = path.resolve('public');
const svgPath = path.join(publicDir, 'icon.svg');
const svgSource = fs.readFileSync(svgPath, 'utf8');

function renderPng(size) {
  const resvg = new Resvg(svgSource, {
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
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type: 1 = ICO
  header.writeUInt16LE(count, 4);

  const dirBuffers = [];
  const dataBuffers = [];

  for (const { size, png } of entries) {
    const dir = Buffer.alloc(dirEntrySize);
    dir[0] = size >= 256 ? 0 : size;
    dir[1] = size >= 256 ? 0 : size;
    dir[2] = 0; // Color palette count
    dir[3] = 0; // Reserved
    dir.writeUInt16LE(1, 4); // Color planes
    dir.writeUInt16LE(32, 6); // Bits per pixel
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);

    dirBuffers.push(dir);
    dataBuffers.push(png);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirBuffers, ...dataBuffers]);
}

const targets = [
  { file: 'favicon-16x16.png', size: 16 },
  { file: 'favicon-32x32.png', size: 32 },
  { file: 'apple-touch-icon.png', size: 180 },
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
];

for (const { file, size } of targets) {
  const png = renderPng(size);
  fs.writeFileSync(path.join(publicDir, file), png);
  console.log(`Generated ${file} (${size}x${size})`);
}

const icoSizes = [16, 32, 48];
const icoBuffer = buildIco(icoSizes.map((size) => ({ size, png: renderPng(size) })));
fs.writeFileSync(path.join(publicDir, 'favicon.ico'), icoBuffer);
console.log('Generated favicon.ico (16x16, 32x32, 48x48)');
