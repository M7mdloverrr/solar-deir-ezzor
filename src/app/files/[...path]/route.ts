import fs from "node:fs/promises";
import { contentType, resolveStored } from "@/lib/storage";

export async function GET(_req: Request, ctx: RouteContext<"/files/[...path]">) {
  const { path } = await ctx.params;
  const rel = ["public", ...path].join("/");
  try {
    const abs = resolveStored(rel);
    const buf = await fs.readFile(abs);
    return new Response(new Uint8Array(buf), {
      headers: { "Content-Type": contentType(rel), "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
