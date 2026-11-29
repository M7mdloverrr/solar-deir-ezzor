import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPerm } from "@/lib/permissions";
import { loadOrderForViewer } from "@/lib/orders";
import { invoicePdf } from "@/lib/invoice";
import { getPrefs } from "@/i18n/server";
import { LOCALES, type Locale } from "@/i18n/dict";

export async function GET(req: Request, ctx: RouteContext<"/api/invoice/[number]">) {
  const { number } = await ctx.params;
  const url = new URL(req.url);
  const user = await getUser();
  const prefs = await getPrefs();
  const lang = url.searchParams.get("lang") as Locale | null;
  const locale = lang && LOCALES.includes(lang) ? lang : prefs.locale;
  const cur = url.searchParams.get("cur") === "SYP" ? "SYP" : url.searchParams.get("cur") === "USD" ? "USD" : prefs.currency;
  const num = decodeURIComponent(number);
  let order: { id: string; paymentMethod: string; paymentStatus: string } | null = null;
  let staffView = false;
  if (user && (user.role === "admin" || user.role === "staff") && hasPerm(user, "orders")) {
    order = await db.order.findUnique({ where: { number: num }, select: { id: true, paymentMethod: true, paymentStatus: true } });
    staffView = true;
  } else if (user?.role === "rep") {
    order = await db.order.findFirst({ where: { number: num, assignedRepId: user.id }, select: { id: true, paymentMethod: true, paymentStatus: true } });
    staffView = !!order;
  }
  if (!order) order = await loadOrderForViewer(num, url.searchParams.get("t") ?? undefined, user?.customer?.id);
  if (!order) return new Response("Not found", { status: 404 });
  const ready = order.paymentMethod === "cod" || order.paymentStatus === "approved";
  if (!ready && !staffView) return new Response("Invoice not available yet", { status: 409 });
  const { pdf, number: invNo } = await invoicePdf(order.id, locale, cur);
  const disp = url.searchParams.get("download") ? "attachment" : "inline";
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `${disp}; filename="${invNo}.pdf"`, "Cache-Control": "private, no-store" } });
}
