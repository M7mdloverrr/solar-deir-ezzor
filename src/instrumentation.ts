// Applies a database restore staged from the admin backup page, before Prisma opens the file.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const fs = await import("node:fs");
  const path = await import("node:path");
  const url = process.env.DATABASE_URL || "file:./dev.db";
  const f = url.replace(/^file:/, "").split("?")[0];
  const dbPath = path.isAbsolute(f) ? f : path.resolve("prisma", f);
  const pending = dbPath + ".restore-pending";
  if (!fs.existsSync(pending)) return;
  for (const ext of ["-journal", "-wal", "-shm"]) fs.rmSync(dbPath + ext, { force: true });
  fs.renameSync(pending, dbPath);
  console.log("[backup] database restored from staged backup");
}
