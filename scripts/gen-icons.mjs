// Generates PWA / Android / PDF icons from the brand mark. Run: node scripts/gen-icons.mjs
import sharp from "sharp";
import fs from "node:fs";
const rays = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6;
  return `<line x1="${32 + Math.cos(a) * 18}" y1="${32 + Math.sin(a) * 18}" x2="${32 + Math.cos(a) * 25}" y2="${32 + Math.sin(a) * 25}"/>`;
}).join("");
const mark = (bg = true) => `<g>${bg ? '<circle cx="32" cy="32" r="30" fill="#0b2d5b"/>' : ""}<g stroke="#f5b800" stroke-width="3" stroke-linecap="round">${rays}</g><circle cx="32" cy="32" r="14" fill="#f5b800"/><path d="M35 19 L25 35 H31 L28 46 L39 29 H33 Z" fill="#1f8fe0" stroke="#0b2d5b" stroke-width="1.2" stroke-linejoin="round"/></g>`;
const svg = (size, { pad = 0, square = false } = {}) => {
  const inner = 64 + pad * 2;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-pad} ${-pad} ${inner} ${inner}">${square ? `<rect x="${-pad}" y="${-pad}" width="${inner}" height="${inner}" fill="#0b2d5b"/>` : ""}${mark(!square)}</svg>`);
};
fs.writeFileSync("public/icons/logo.svg", svg(64));
const out = [
  ["public/icons/icon-192.png", 192, { pad: 2 }],
  ["public/icons/icon-512.png", 512, { pad: 2 }],
  ["public/icons/maskable-512.png", 512, { pad: 16, square: true }],
  ["public/icons/apple-touch-icon.png", 180, { pad: 6, square: true }],
  ["public/favicon-32.png", 32, {}],
  ["assets/logo.png", 256, {}],
];
for (const [file, size, o] of out) await sharp(svg(size, o)).png().toFile(file);
// iOS splash screens (portrait) – brand blue with centered mark.
const splashes = [[1170, 2532], [1179, 2556], [1284, 2778], [1290, 2796], [750, 1334], [828, 1792], [1125, 2436], [1242, 2688], [1536, 2048], [1668, 2388], [2048, 2732]];
for (const [w, h] of splashes) {
  const logo = await sharp(svg(Math.round(w * 0.4))).png().toBuffer();
  await sharp({ create: { width: w, height: h, channels: 4, background: "#0b2d5b" } }).composite([{ input: logo, gravity: "center" }]).png({ compressionLevel: 9 }).toFile(`public/icons/splash-${w}x${h}.png`);
}
// Android splash/icon sources for @capacitor/assets
fs.mkdirSync("resources", { recursive: true });
await sharp(svg(1024, { pad: 2 })).png().toFile("resources/icon-only.png");
await sharp(svg(1024, { pad: 16, square: true })).png().toFile("resources/icon-foreground.png");
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: "#0b2d5b" } }).png().toFile("resources/icon-background.png");
const sl = await sharp(svg(900)).png().toBuffer();
await sharp({ create: { width: 2732, height: 2732, channels: 4, background: "#0b2d5b" } }).composite([{ input: sl, gravity: "center" }]).png().toFile("resources/splash.png");
await sharp({ create: { width: 2732, height: 2732, channels: 4, background: "#0b2d5b" } }).composite([{ input: sl, gravity: "center" }]).png().toFile("resources/splash-dark.png");
console.log("icons ok");
