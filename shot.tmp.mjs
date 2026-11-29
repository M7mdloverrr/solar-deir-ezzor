import { chromium } from "playwright";
const [,, url, out, w = "390", h = "844"] = process.argv;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: +w, height: +h } });
await p.goto(url, { waitUntil: "networkidle" });
await p.screenshot({ path: out, fullPage: false });
await b.close();
