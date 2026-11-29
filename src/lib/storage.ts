import "server-only";
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import sharp from "sharp";

export const STORAGE_ROOT = path.resolve(process.env.STORAGE_DIR || "./storage");
const MAX_UPLOAD = 15 * 1024 * 1024;

export class UploadError extends Error {}

/** Resolves a stored relative path ("public/x/y.webp") safely inside STORAGE_ROOT. */
export function resolveStored(rel: string) {
  const p = path.resolve(STORAGE_ROOT, rel);
  if (!p.startsWith(STORAGE_ROOT + path.sep)) throw new UploadError("bad path");
  return p;
}

export function publicUrl(rel: string | null | undefined) {
  if (!rel) return "";
  if (rel.startsWith("http") || rel.startsWith("/")) return rel;
  if (rel.startsWith("public/")) return "/files/" + rel.slice(7);
  return "/api/secure/" + rel;
}

function isFile(v: unknown): v is File {
  return typeof v === "object" && v !== null && "arrayBuffer" in v && "size" in v && (v as File).size > 0;
}

export function fileOrNull(v: FormDataEntryValue | null): File | null {
  return isFile(v) ? v : null;
}

/** Compresses and stores an image as WebP. Returns relative path and SHA-256 of the original bytes. */
export async function saveImage(file: File, opts: { dir: string; private?: boolean; max?: number; quality?: number }) {
  if (file.size > MAX_UPLOAD) throw new UploadError("too_large");
  const buf = Buffer.from(await file.arrayBuffer());
  const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
  let out: Buffer;
  try {
    out = await sharp(buf, { failOn: "error" })
      .rotate()
      .resize({ width: opts.max ?? 1600, height: opts.max ?? 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: opts.quality ?? 78 })
      .toBuffer();
  } catch {
    throw new UploadError("not_image");
  }
  const rel = path.posix.join(opts.private ? "private" : "public", opts.dir, crypto.randomBytes(12).toString("hex") + ".webp");
  const abs = resolveStored(rel);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, out);
  return { path: rel, sha256 };
}

export async function savePdf(file: File, dir: string) {
  if (file.size > MAX_UPLOAD) throw new UploadError("too_large");
  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.subarray(0, 4).toString() !== "%PDF") throw new UploadError("not_pdf");
  const rel = path.posix.join("public", dir, crypto.randomBytes(12).toString("hex") + ".pdf");
  const abs = resolveStored(rel);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, buf);
  return rel;
}

export async function removeStored(rel: string | null | undefined) {
  if (!rel || rel.startsWith("/") || rel.startsWith("http")) return;
  try {
    await fs.unlink(resolveStored(rel));
  } catch {}
}

export function contentType(p: string) {
  const ext = path.extname(p).toLowerCase();
  return (
    { ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".pdf": "application/pdf", ".svg": "image/svg+xml" } as Record<string, string>
  )[ext] || "application/octet-stream";
}
