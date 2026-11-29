import { test, expect, type Page, type Browser } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import sharp from "sharp";

const db = new PrismaClient();
const ADMIN = { u: "admin", p: process.env.E2E_ADMIN_PASSWORD || "admin1234" };
const REP = { u: "rep1", p: process.env.E2E_REP_PASSWORD || "rep12345" };

async function ctx(browser: Browser) {
  const c = await browser.newContext();
  await c.addCookies([{ name: "lang", value: "en", url: process.env.BASE_URL || "http://localhost:3000" }]);
  const p = await c.newPage();
  p.on("dialog", (d) => d.accept());
  return p;
}
async function login(p: Page, who: { u: string; p: string }, next: string) {
  await p.goto(`/login?next=${next}`);
  await p.fill("input[name=identifier]", who.u);
  await p.fill("input[name=password]", who.p);
  await p.press("input[name=password]", "Enter");
  await p.waitForURL((u) => !u.pathname.startsWith("/login"));
}
// Unique image per run: receipts are de-duplicated by content hash.
const receiptPng = async () => sharp({ create: { width: 64, height: 64, channels: 3, background: { r: Math.floor(Math.random() * 255), g: Date.now() % 255, b: 90 } } }).png().toBuffer();

test.afterAll(() => db.$disconnect());

test("guest Sham Cash order → receipt → admin approval → rep delivery → invoice", async ({ browser }) => {
  const phone = "0944" + String(Date.now()).slice(-6);
  const name = "E2E Customer " + phone.slice(-4);

  // 1. Guest checkout (double-click must not create two orders).
  const g = await ctx(browser);
  await g.goto("/products?stock=1");
  await g.getByRole("button", { name: /^\+/ }).first().click();
  await g.goto("/checkout");
  await g.fill("input[name=name]", name);
  await g.fill("input[name=phone]", phone);
  await g.selectOption("form select", { index: 1 });
  await g.fill("textarea[name=address]", "Street 1, building 2");
  await g.locator("label:has(input[name=pay])", { hasText: "Sham Cash" }).click();
  await g.getByRole("button", { name: "Place order" }).dblclick();
  await g.waitForURL(/\/order\/SDZ-/);
  const number = g.url().match(/order\/(SDZ-[\d-]+)/)![1];

  // 2. Customer record persisted and order linked; only one order per idempotency key.
  const normalized = "963" + phone.slice(1);
  const customer = await db.customer.findUnique({ where: { phone: normalized }, include: { orders: true } });
  expect(customer?.name).toBe(name);
  expect(customer?.orders.map((o) => o.number)).toEqual([number]);

  // 3. Receipt upload.
  await g.setInputFiles("input[name=receipt]", { name: "receipt.png", mimeType: "image/png", buffer: await receiptPng() });
  await g.fill("input[name=transferNumber]", String(Date.now()));
  await g.getByRole("button", { name: "Upload transfer receipt" }).click();
  await expect.poll(async () => (await db.order.findUnique({ where: { number } }))?.paymentStatus).toBe("awaiting_review");

  // Guest must not reach the invoice before approval.
  const tok = new URL(g.url()).searchParams.get("t");
  expect((await g.request.get(`/api/invoice/${number}?t=${tok}`)).status()).toBe(409);

  // 4. Rep cannot open admin pages / approve.
  const r = await ctx(browser);
  await login(r, REP, "/rep");
  await r.goto("/admin/payments");
  await expect(r).not.toHaveURL(/\/admin\/payments/);

  // 5. Admin approves, assigns rep, moves to ready_to_ship.
  const a = await ctx(browser);
  await login(a, ADMIN, "/admin");
  await a.goto("/admin/payments");
  const card = a.locator(".card", { hasText: number });
  await card.getByRole("button", { name: /Approve payment/ }).click();
  await expect.poll(async () => (await db.order.findUnique({ where: { number } }))?.paymentStatus).toBe("approved");
  const order = await db.order.findUniqueOrThrow({ where: { number } });
  expect(order.paymentApprovedById).toBeTruthy();
  await a.goto(`/admin/orders/${order.id}`);
  const rep = await db.user.findUniqueOrThrow({ where: { username: "rep1" } });
  await a.locator("select").filter({ has: a.locator(`option[value="${rep.id}"]`) }).selectOption(rep.id);
  await expect.poll(async () => (await db.order.findUnique({ where: { number } }))?.assignedRepId).toBe(rep.id);
  await a.getByRole("button", { name: "→ Preparing" }).click();
  await expect(a.getByRole("button", { name: "→ Ready to ship" })).toBeVisible();
  await a.getByRole("button", { name: "→ Ready to ship" }).click();
  await expect.poll(async () => (await db.order.findUnique({ where: { number } }))?.status).toBe("ready_to_ship");

  // 6. Order appears for the rep, who delivers it.
  await r.goto("/rep");
  await r.getByText(number).click();
  await r.getByRole("button", { name: "→ Out for delivery" }).click();
  await expect(r.getByRole("button", { name: "→ Delivered" })).toBeVisible();
  await r.getByRole("button", { name: "→ Delivered" }).click();
  await expect.poll(async () => (await db.order.findUnique({ where: { number } }))?.status).toBe("delivered");

  // 7. Invoice PDF is available to the guest after approval.
  const inv = await g.request.get(`/api/invoice/${number}?t=${tok}&lang=ar`);
  expect(inv.status()).toBe(200);
  expect(inv.headers()["content-type"]).toContain("application/pdf");
  expect((await inv.body()).subarray(0, 4).toString()).toBe("%PDF");
});

test("COD order: rep must collect cash before delivery; custody tracks it", async ({ browser }) => {
  const g = await ctx(browser);
  await g.goto("/products?stock=1");
  await g.getByRole("button", { name: /^\+/ }).first().click();
  await g.goto("/checkout");
  await g.fill("input[name=name]", "E2E COD");
  await g.fill("input[name=phone]", "0955" + String(Date.now()).slice(-6));
  await g.selectOption("form select", { index: 1 });
  await g.fill("textarea[name=address]", "COD street");
  await g.locator("label:has(input[name=pay])", { hasText: "Cash on delivery" }).click();
  await g.getByRole("button", { name: "Place order" }).click();
  await g.waitForURL(/\/order\/SDZ-/);
  const number = g.url().match(/order\/(SDZ-[\d-]+)/)![1];
  const rep = await db.user.findUniqueOrThrow({ where: { username: "rep1" } });
  const o = await db.order.findUniqueOrThrow({ where: { number } });
  expect(o.paymentStatus).toBe("cod_pending");

  const a = await ctx(browser);
  await login(a, ADMIN, "/admin");
  await a.goto(`/admin/orders/${o.id}`);
  await a.locator("select").filter({ has: a.locator(`option[value="${rep.id}"]`) }).selectOption(rep.id);
  await expect.poll(async () => (await db.order.findUnique({ where: { number } }))?.assignedRepId).toBe(rep.id);
  if (await a.getByRole("button", { name: "→ Preparing" }).count()) await a.getByRole("button", { name: "→ Preparing" }).click();
  await a.getByRole("button", { name: "→ Ready to ship" }).click();
  await expect.poll(async () => (await db.order.findUnique({ where: { number } }))?.status).toBe("ready_to_ship");

  const r = await ctx(browser);
  await login(r, REP, "/rep");
  await r.goto(`/rep/orders/${o.id}`);
  await r.getByRole("button", { name: "→ Out for delivery" }).click();
  await r.getByRole("button", { name: "→ Delivered" }).click();
  await expect(r.getByText("Record the collected cash before confirming delivery")).toBeVisible();
  await r.fill("input[name=amount]", String(o.total));
  await r.getByRole("button", { name: "Record collected cash" }).click();
  await expect.poll(async () => (await db.order.findUnique({ where: { number } }))?.paymentStatus).toBe("cod_collected");
  await r.reload();
  await r.getByRole("button", { name: "→ Delivered" }).click();
  await expect.poll(async () => (await db.order.findUnique({ where: { number } }))?.status).toBe("delivered");
  const col = await db.cashCollection.findFirst({ where: { orderId: o.id } });
  expect(col?.amount).toBe(o.total);
});

test("admin product management: create, edit stock, appears in store", async ({ browser }) => {
  const a = await ctx(browser);
  await login(a, ADMIN, "/admin");
  const sku = "E2E-" + Date.now();
  await a.goto("/admin/products/new");
  await a.fill("input[name=nameAr]", "منتج اختبار " + sku);
  await a.fill("input[name=nameEn]", "E2E product " + sku);
  await a.fill("input[name=sku]", sku);
  await a.fill("input[name=price]", "123");
  await a.fill("input[name=stock]", "4");
  await a.setInputFiles("input[name=images]", { name: "p.png", mimeType: "image/png", buffer: await receiptPng() });
  await a.getByRole("button", { name: "Save" }).click();
  await a.waitForURL(/saved=1/);
  await a.fill("input[name=stock]", "9");
  await a.getByRole("button", { name: "Save" }).click();
  await expect.poll(async () => (await db.product.findUnique({ where: { sku } }))?.stock).toBe(9);
  const p = await db.product.findUniqueOrThrow({ where: { sku }, include: { images: true } });
  expect(p.images.length).toBe(1);
  const g = await ctx(browser);
  await g.goto(`/p/${p.slug}`);
  await expect(g.getByText("E2E product " + sku).first()).toBeVisible();
});

test("service request: customer submits, admin assigns technician, technician starts job", async ({ browser }) => {
  const g = await ctx(browser);
  const phone = "0933" + String(Date.now()).slice(-6);
  await g.goto("/services");
  await g.selectOption("select[name=serviceTypeId]", { index: 1 });
  await g.fill("input[name=name]", "E2E Service");
  await g.fill("input[name=phone]", phone);
  await g.fill("input[name=governorate]", "Deir Ezzor");
  await g.fill("input[name=address]", "Al-Joura");
  await g.fill("textarea[name=description]", "Inverter shows error E05");
  await g.setInputFiles("input[name=photos]", { name: "fault.png", mimeType: "image/png", buffer: await receiptPng() });
  await g.getByRole("button", { name: "Submit request" }).click();
  await g.waitForURL(/\/services\/request\/SRV-/);
  const number = g.url().match(/request\/(SRV-[\d-]+)/)![1];
  const sr = await db.serviceRequest.findUniqueOrThrow({ where: { number } });
  expect(JSON.parse(sr.photos).length).toBe(1);

  const tech = await db.user.findUniqueOrThrow({ where: { username: "tech1" } });
  const a = await ctx(browser);
  await login(a, ADMIN, "/admin");
  await a.goto(`/admin/services/${sr.id}`);
  await a.selectOption("select[name=status]", "scheduled");
  await a.selectOption("select[name=technicianId]", tech.id);
  await a.fill("input[name=cost]", "25");
  await a.getByRole("button", { name: "Save" }).click();
  await expect.poll(async () => (await db.serviceRequest.findUnique({ where: { number } }))?.technicianId).toBe(tech.id);

  const tp = await ctx(browser);
  await login(tp, { u: "tech1", p: REP.p }, "/rep");
  await tp.goto("/rep/jobs");
  const card = tp.locator("section", { hasText: number });
  await card.getByRole("button", { name: "→ In progress" }).click();
  await expect.poll(async () => (await db.serviceRequest.findUnique({ where: { number } }))?.status).toBe("in_progress");
});

test("quotation: create, PDF, convert to order with frozen quoted prices", async ({ browser }) => {
  const a = await ctx(browser);
  await login(a, ADMIN, "/admin");
  await a.goto("/admin/quotes/new");
  await a.fill("input[name=name]", "E2E Quote");
  await a.fill("input[name=phone]", "0966" + String(Date.now()).slice(-6));
  const prod = await db.product.findFirstOrThrow({ where: { active: true, availability: "in_stock", stock: { gte: 5 } } });
  await a.selectOption("select[aria-label=product]", prod.id);
  await a.fill("input[aria-label=qty]", "2");
  await a.fill("input[aria-label=price]", "77.5");
  await a.getByRole("button", { name: "Save" }).click();
  await a.waitForURL(/\/admin\/quotes\/(?!new)/);
  const q = await db.quote.findFirstOrThrow({ where: { name: "E2E Quote" }, orderBy: { createdAt: "desc" } });
  expect(q.total).toBe(155);
  const pdf = await a.request.get(`/api/quote/${q.number}?lang=ar`);
  expect(pdf.status()).toBe(200);
  expect((await pdf.body()).subarray(0, 4).toString()).toBe("%PDF");
  await a.getByRole("button", { name: "Convert to order" }).click();
  await a.waitForURL(/\/admin\/orders\//);
  const conv = await db.quote.findUniqueOrThrow({ where: { id: q.id }, include: { convertedOrder: { include: { items: true } } } });
  expect(conv.status).toBe("converted");
  expect(conv.convertedOrder?.items[0].unitPrice).toBe(77.5);
  expect(conv.convertedOrder?.total).toBe(155);
});

test("return: record, approve with restock, mark refunded", async ({ browser }) => {
  const o = await db.order.findFirstOrThrow({ where: { status: "delivered", returns: { none: {} } }, include: { items: true }, orderBy: { createdAt: "desc" } });
  const pid = o.items[0].productId!;
  const before = (await db.product.findUniqueOrThrow({ where: { id: pid } })).stock;
  const a = await ctx(browser);
  await login(a, ADMIN, "/admin");
  await a.goto("/admin/returns");
  await a.fill("input[name=orderNumber]", o.number);
  await a.fill("input[name=refundAmount]", "10");
  await a.fill("textarea[name=reason]", "Damaged on arrival");
  await a.getByRole("button", { name: "Save" }).click();
  const row = a.locator("tr", { hasText: o.number });
  await row.getByRole("button", { name: "Approve return" }).click();
  await expect.poll(async () => (await db.order.findUnique({ where: { id: o.id } }))?.status).toBe("returned");
  expect((await db.product.findUniqueOrThrow({ where: { id: pid } })).stock).toBe(before + o.items[0].quantity);
  await row.getByRole("button", { name: "Mark refunded" }).click();
  await expect.poll(async () => (await db.order.findUnique({ where: { id: o.id } }))?.paymentStatus).toBe("refunded");
});
