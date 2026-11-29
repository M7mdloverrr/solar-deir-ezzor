import fs from "node:fs/promises";
import { getUser } from "@/lib/auth";
import { hasPerm } from "@/lib/permissions";
import { audit } from "@/lib/audit";
import { backupFile, createBackup, stageRestore } from "@/lib/backup";

async function allowed() {
  const u = await getUser();
  return u && ["admin", "staff"].includes(u.role) && hasPerm(u, "backup") ? u : null;
}

/** ?file=name downloads a stored backup; ?new=1 creates one and downloads it. */
export async function GET(req: Request) {
  const u = await allowed();
  if (!u) return new Response("Forbidden", { status: 403 });
  const sp = new URL(req.url).searchParams;
  const name = sp.get("new") ? await createBackup("manual") : sp.get("file") ?? "";
  const p = backupFile(name);
  const buf = p && (await fs.readFile(p).catch(() => null));
  if (!buf) return new Response("Not found", { status: 404 });
  await audit(u.id, "backup_download", "backup", name);
  return new Response(new Uint8Array(buf), { headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store" } });
}

/** Restore upload (multipart field "file"). Route handler so large backups are not limited by the server-action body limit. */
export async function POST(req: Request) {
  const u = await allowed();
  if (!u || u.role !== "admin") return new Response("Forbidden", { status: 403 });
  const back = new URL("/admin/backup", req.url);
  try {
    const f = (await req.formData()).get("file");
    if (!(f instanceof File) || !f.size) throw new Error("no file");
    const safety = await stageRestore(Buffer.from(await f.arrayBuffer()));
    await audit(u.id, "backup_restore_staged", "backup", f.name, { safety }, true);
    back.searchParams.set("restored", "1");
  } catch {
    back.searchParams.set("error", "1");
  }
  return Response.redirect(back, 303);
}
