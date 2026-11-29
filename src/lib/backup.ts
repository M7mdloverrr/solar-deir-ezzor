import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import { db } from "./db";
import { STORAGE_ROOT } from "./storage";

export const BACKUP_DIR = path.resolve(process.env.BACKUP_DIR || "./backups");

/** SQLite file behind DATABASE_URL ("file:./dev.db" is relative to the prisma/ folder). */
export function dbFilePath() {
  const url = process.env.DATABASE_URL || "file:./dev.db";
  const f = url.replace(/^file:/, "").split("?")[0];
  return path.isAbsolute(f) ? f : path.resolve("prisma", f);
}
export const pendingRestorePath = () => dbFilePath() + ".restore-pending";

async function walk(dir: string, base = dir): Promise<string[]> {
  const out: string[] = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p, base)));
    else out.push(path.relative(base, p));
  }
  return out;
}

/** Consistent DB snapshot (VACUUM INTO) + all uploaded files, zipped into BACKUP_DIR. */
export async function createBackup(label = "manual") {
  await fs.mkdir(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const tmp = path.join(BACKUP_DIR, `.snap-${stamp}.db`);
  await db.$executeRawUnsafe(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
  const zip = new JSZip();
  zip.file("database.db", await fs.readFile(tmp));
  await fs.rm(tmp, { force: true });
  for (const rel of await walk(STORAGE_ROOT)) zip.file(`storage/${rel.split(path.sep).join("/")}`, await fs.readFile(path.join(STORAGE_ROOT, rel)));
  zip.file("backup.json", JSON.stringify({ app: "solar-deir-ezzor", createdAt: new Date().toISOString(), label }));
  const name = `backup-${stamp}-${label.replace(/[^a-z0-9-]/gi, "")}.zip`;
  await fs.writeFile(path.join(BACKUP_DIR, name), await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  return name;
}

export async function listBackups() {
  const files = (await fs.readdir(BACKUP_DIR).catch(() => [] as string[])).filter((f) => /^backup-.*\.zip$/.test(f));
  const rows = await Promise.all(files.map(async (f) => ({ name: f, ...(await fs.stat(path.join(BACKUP_DIR, f))) })));
  return rows.sort((a, b) => b.mtimeMs - a.mtimeMs).map((r) => ({ name: r.name, size: r.size, date: r.mtime }));
}

export function backupFile(name: string) {
  if (!/^backup-[\w-]+\.zip$/.test(name)) return null;
  return path.join(BACKUP_DIR, name);
}

/** Validates a backup zip, takes a safety backup, restores files now and stages the DB for the next server start. */
export async function stageRestore(buf: Buffer) {
  const zip = await JSZip.loadAsync(buf);
  const meta = JSON.parse((await zip.file("backup.json")?.async("string")) || "{}");
  const dbBuf = await zip.file("database.db")?.async("nodebuffer");
  if (meta.app !== "solar-deir-ezzor" || !dbBuf || dbBuf.subarray(0, 15).toString() !== "SQLite format 3") throw new Error("invalid backup");
  const safety = await createBackup("before-restore");
  for (const [name, f] of Object.entries(zip.files)) {
    if (f.dir || !name.startsWith("storage/")) continue;
    const dest = path.resolve(STORAGE_ROOT, name.slice("storage/".length));
    if (!dest.startsWith(STORAGE_ROOT + path.sep)) continue;
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.writeFile(dest, await f.async("nodebuffer"));
  }
  await fs.writeFile(pendingRestorePath(), dbBuf);
  return safety;
}
