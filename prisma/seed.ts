/* Seed data: categories, brands, products, zones, services, content, demo staff. Run: npm run db:seed */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";

const db = new PrismaClient();
const STORAGE = path.resolve(process.env.STORAGE_DIR || "./storage");
const ASSETS = path.join(__dirname, "seed-assets");

function asset(name: string) {
  const rel = `public/seed/${name}.webp`;
  const dst = path.join(STORAGE, rel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(path.join(ASSETS, `${name}.webp`), dst);
  return rel;
}

type Cat = { slug: string; ar: string; en: string; de: string; icon: string; image?: string; children?: Omit<Cat, "icon" | "children">[] };
const CATS: Cat[] = [
  { slug: "solar-panels", ar: "الألواح الشمسية", en: "Solar panels", de: "Solarmodule", icon: "☀️", image: "crop-panels", children: [
    { slug: "ja-solar", ar: "JA Solar", en: "JA Solar", de: "JA Solar" },
    { slug: "trina", ar: "Trina", en: "Trina", de: "Trina" },
    { slug: "jinko", ar: "Jinko", en: "Jinko", de: "Jinko" },
    { slug: "longi", ar: "LONGi", en: "LONGi", de: "LONGi" },
    { slug: "canadian-solar", ar: "Canadian Solar", en: "Canadian Solar", de: "Canadian Solar" },
    { slug: "panels-other", ar: "أخرى", en: "Other", de: "Andere" },
  ] },
  { slug: "batteries", ar: "البطاريات", en: "Batteries", de: "Batterien", icon: "🔋", image: "lifepo4", children: [
    { slug: "lithium", ar: "ليثيوم Lithium", en: "Lithium", de: "Lithium" },
    { slug: "lifepo4", ar: "LiFePO4", en: "LiFePO4", de: "LiFePO4" },
    { slug: "gel", ar: "جل Gel", en: "Gel", de: "Gel" },
    { slug: "agm", ar: "AGM", en: "AGM", de: "AGM" },
  ] },
  { slug: "inverters", ar: "الإنفرترات", en: "Inverters", de: "Wechselrichter", icon: "⚡", image: "sunark-inverter", children: [
    { slug: "hybrid", ar: "هايبرد Hybrid", en: "Hybrid", de: "Hybrid" },
    { slug: "on-grid", ar: "On-grid", en: "On-grid", de: "Netzgekoppelt" },
    { slug: "off-grid", ar: "Off-grid", en: "Off-grid", de: "Inselbetrieb" },
    { slug: "microinverters", ar: "مايكرو إنفرتر", en: "Microinverters", de: "Mikrowechselrichter" },
  ] },
  { slug: "cables", ar: "الكابلات والتوصيلات", en: "Cables & connectors", de: "Kabel & Verbinder", icon: "🔌", image: "crop-cables", children: [
    { slug: "dc-cables", ar: "كابلات DC", en: "DC cables", de: "DC-Kabel" },
    { slug: "ac-cables", ar: "كابلات AC", en: "AC cables", de: "AC-Kabel" },
    { slug: "mc4", ar: "وصلات MC4", en: "MC4 connectors", de: "MC4-Stecker" },
    { slug: "accessories", ar: "مستلزمات", en: "Accessories", de: "Zubehör" },
  ] },
  { slug: "protection", ar: "الكهرباء والحماية", en: "Electrical & protection", de: "Elektro & Schutz", icon: "🛡️", image: "crop-mcb", children: [
    { slug: "breakers", ar: "قواطع", en: "Circuit breakers", de: "Leitungsschutzschalter" },
    { slug: "distribution-boards", ar: "لوحات توزيع", en: "Distribution boards", de: "Verteilerkästen" },
    { slug: "rcd", ar: "قواطع تفاضلية FI/RCD", en: "FI/RCD", de: "FI-Schutzschalter" },
    { slug: "spd", ar: "حماية من الصواعق SPD", en: "Surge protection SPD", de: "Überspannungsschutz SPD" },
    { slug: "fuses", ar: "فيوزات", en: "Fuses", de: "Sicherungen" },
    { slug: "ac-dc-breakers", ar: "قواطع AC/DC", en: "AC/DC breakers", de: "AC/DC-Schalter" },
  ] },
  { slug: "charge-controllers", ar: "منظمات الشحن", en: "Charge controllers", de: "Laderegler", icon: "🎛️", image: "charge-controllers", children: [
    { slug: "mppt", ar: "MPPT", en: "MPPT", de: "MPPT" },
    { slug: "pwm", ar: "PWM", en: "PWM", de: "PWM" },
  ] },
  { slug: "mounting", ar: "الهياكل والتركيب", en: "Mounting structures", de: "Montagesysteme", icon: "🏗️", image: "roof-mounting" },
  { slug: "lighting", ar: "الإنارة", en: "Lighting", de: "Beleuchtung", icon: "💡", image: "floodlights", children: [
    { slug: "led", ar: "LED", en: "LED", de: "LED" },
    { slug: "floodlights", ar: "كشافات", en: "Floodlights", de: "Fluter" },
    { slug: "solar-street", ar: "إنارة شوارع شمسية", en: "Solar street lights", de: "Solar-Straßenleuchten" },
  ] },
];

const BRANDS = ["JA Solar", "Trina", "Jinko", "LONGi", "Canadian Solar", "SUNARK", "BSA", "Growatt", "Deye", "Victron", "Schneider", "Chint"];
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

type P = {
  sku: string; cat: string; brand?: string; model?: string; ar: string; en: string; de: string; price: number; cost: number; discount?: number;
  stock: number; av?: string; img?: string[]; specs: [string, string][]; wAr?: string; wEn?: string; wDe?: string; dAr?: string; dEn?: string; dDe?: string; sold?: number; featured?: boolean;
};
const PRODUCTS: P[] = [
  { sku: "JA-550-MB", cat: "ja-solar", brand: "JA Solar", model: "JAM72S30-550/MR", ar: "لوح شمسي JA Solar مونو 550 واط", en: "JA Solar Mono 550W panel", de: "JA Solar Mono 550W Modul", price: 105, cost: 88, stock: 120, img: ["crop-panels"], specs: [["wattage", "550 W"], ["voltage", "41.9 V (Vmp)"], ["current", "13.1 A (Imp)"], ["efficiency", "21.3%"], ["cells", "144 Half-cell Mono PERC"], ["dimensions", "2279×1134×35 mm"], ["weight", "28.6 kg"]], wAr: "12 سنة على المنتج – 25 سنة على الأداء", wEn: "12 yrs product – 25 yrs performance", wDe: "12 J. Produkt – 25 J. Leistung", sold: 85, featured: true,
    dAr: "لوح أحادي البلورة عالي الكفاءة بتقنية الخلايا النصفية، مناسب للمنازل والمشاريع الزراعية.", dEn: "High-efficiency half-cell monocrystalline panel for homes and agricultural projects.", dDe: "Hocheffizientes Halbzellen-Monomodul für Häuser und Landwirtschaft." },
  { sku: "TRINA-600", cat: "trina", brand: "Trina", model: "Vertex TSM-600", ar: "لوح شمسي ترينا 600 واط", en: "Trina Vertex 600W panel", de: "Trina Vertex 600W Modul", price: 118, cost: 99, discount: 109, stock: 60, img: ["crop-panels"], specs: [["wattage", "600 W"], ["efficiency", "21.2%"], ["voltage", "34.6 V (Vmp)"], ["current", "17.3 A"]], wAr: "12 سنة", wEn: "12 years", wDe: "12 Jahre", sold: 40 },
  { sku: "JINKO-575-N", cat: "jinko", brand: "Jinko", model: "Tiger Neo 575", ar: "لوح جينكو تايغر نيو 575 واط N-Type", en: "Jinko Tiger Neo 575W N-type", de: "Jinko Tiger Neo 575W N-Typ", price: 112, cost: 95, stock: 80, img: ["crop-panels"], specs: [["wattage", "575 W"], ["efficiency", "22.3%"], ["cells", "N-type TOPCon"]], wAr: "12 سنة", wEn: "12 years", wDe: "12 Jahre", sold: 55, featured: true },
  { sku: "LONGI-450", cat: "longi", brand: "LONGi", model: "Hi-MO 5m 450", ar: "لوح لونجي 450 واط", en: "LONGi Hi-MO 450W panel", de: "LONGi Hi-MO 450W Modul", price: 88, cost: 74, stock: 0, av: "preorder", img: ["crop-panels"], specs: [["wattage", "450 W"], ["efficiency", "20.9%"]], wAr: "12 سنة", wEn: "12 years", wDe: "12 Jahre", sold: 12 },
  { sku: "CS-700-BI", cat: "canadian-solar", brand: "Canadian Solar", model: "TOPBiHiKu7 700", ar: "لوح كنديان سولار 700 واط ثنائي الوجه", en: "Canadian Solar 700W bifacial", de: "Canadian Solar 700W bifazial", price: 140, cost: 118, stock: 0, av: "coming_soon", img: ["crop-panels"], specs: [["wattage", "700 W"], ["type", "Bifacial"]] },
  { sku: "BSA-LFP-200", cat: "lifepo4", brand: "BSA", model: "B200L", ar: "بطارية ليثيوم LiFePO4 بقدرة 200 أمبير 12.8 فولت", en: "LiFePO4 battery 200Ah 12.8V", de: "LiFePO4 Batterie 200Ah 12,8V", price: 420, cost: 350, discount: 395, stock: 25, img: ["lifepo4"], specs: [["capacity", "200 Ah"], ["voltage", "12.8 V"], ["cycles", "6000+ @80% DoD"], ["type", "LiFePO4 Deep cycle"], ["weight", "22 kg"]], wAr: "5 سنوات", wEn: "5 years", wDe: "5 Jahre", sold: 70, featured: true,
    dAr: "بطارية ليثيوم حديد فوسفات بعمر طويل وأمان عالٍ مع نظام BMS مدمج.", dEn: "Long-life, safe lithium iron phosphate battery with built-in BMS.", dDe: "Langlebige, sichere LiFePO4-Batterie mit integriertem BMS." },
  { sku: "LFP-48-100", cat: "lithium", brand: "Deye", model: "SE-G5.1 Pro", ar: "بطارية ليثيوم جدارية 48 فولت 100 أمبير (5.1 كيلوواط ساعي)", en: "Wall lithium battery 48V 100Ah (5.1 kWh)", de: "Lithium-Wandbatterie 48V 100Ah (5,1 kWh)", price: 980, cost: 840, stock: 10, specs: [["capacity", "100 Ah / 5.12 kWh"], ["voltage", "51.2 V"], ["cycles", "6000"]], wAr: "10 سنوات", wEn: "10 years", wDe: "10 Jahre", sold: 30 },
  { sku: "GEL-12-200", cat: "gel", ar: "بطارية جل 12 فولت 200 أمبير", en: "Gel battery 12V 200Ah", de: "Gel-Batterie 12V 200Ah", price: 210, cost: 175, stock: 18, specs: [["capacity", "200 Ah"], ["voltage", "12 V"], ["type", "Gel Deep cycle"]], wAr: "سنة واحدة", wEn: "1 year", wDe: "1 Jahr", sold: 22 },
  { sku: "AGM-12-100", cat: "agm", ar: "بطارية AGM 12 فولت 100 أمبير", en: "AGM battery 12V 100Ah", de: "AGM-Batterie 12V 100Ah", price: 115, cost: 92, stock: 2, specs: [["capacity", "100 Ah"], ["voltage", "12 V"]], wAr: "سنة واحدة", wEn: "1 year", wDe: "1 Jahr" },
  { sku: "SUNARK-HY-6K", cat: "hybrid", brand: "SUNARK", model: "SHI-6K", ar: "إنفرتر هايبرد SUNARK بقدرة 6 كيلوواط", en: "SUNARK 6kW hybrid inverter", de: "SUNARK 6kW Hybrid-Wechselrichter", price: 690, cost: 580, stock: 14, img: ["sunark-inverter"], specs: [["wattage", "6000 W"], ["voltage", "48 V battery / 230 V AC"], ["mppt", "2"], ["phase", "Single phase"], ["efficiency", "97.6%"]], wAr: "5 سنوات", wEn: "5 years", wDe: "5 Jahre", sold: 48, featured: true,
    dAr: "إنفرتر هجين يعمل مع الشبكة والبطاريات والألواح، بشاشة ومراقبة عبر الواي فاي.", dEn: "Hybrid inverter for grid, batteries and panels, with display and Wi-Fi monitoring.", dDe: "Hybrid-Wechselrichter für Netz, Batterie und Module mit Display und WLAN-Überwachung." },
  { sku: "GRW-ONG-5K", cat: "on-grid", brand: "Growatt", model: "MIN 5000TL-X", ar: "إنفرتر أون غريد Growatt 5 كيلوواط", en: "Growatt 5kW on-grid inverter", de: "Growatt 5kW Netzwechselrichter", price: 520, cost: 440, stock: 6, specs: [["wattage", "5000 W"], ["mppt", "2"], ["phase", "Single phase"]], wAr: "5 سنوات", wEn: "5 years", wDe: "5 Jahre", sold: 9 },
  { sku: "VIC-OFF-3K", cat: "off-grid", brand: "Victron", model: "MultiPlus 3000", ar: "إنفرتر أوف غريد Victron بقدرة 3 كيلوواط", en: "Victron 3kW off-grid inverter", de: "Victron 3kW Insel-Wechselrichter", price: 1150, cost: 990, stock: 3, specs: [["wattage", "3000 VA"], ["voltage", "24 V"]], wAr: "5 سنوات", wEn: "5 years", wDe: "5 Jahre" },
  { sku: "MICRO-800", cat: "microinverters", ar: "مايكرو إنفرتر 800 واط", en: "Microinverter 800W", de: "Mikrowechselrichter 800W", price: 145, cost: 120, stock: 0, av: "out_of_stock", specs: [["wattage", "800 W"]] },
  { sku: "DC-6MM-100", cat: "dc-cables", ar: "كابل سولار DC مقطع 6 ملم (لفة 100 متر)", en: "Solar DC cable 6mm² (100 m roll)", de: "Solar-DC-Kabel 6mm² (100-m-Rolle)", price: 95, cost: 76, stock: 40, img: ["crop-cables", "mc4-cable"], specs: [["crossSection", "6 mm²"], ["length", "100 m"], ["voltage", "1500 V DC"]], sold: 60 },
  { sku: "MC4-PAIR", cat: "mc4", ar: "وصلة MC4 (زوج ذكر وأنثى)", en: "MC4 connector pair", de: "MC4-Steckerpaar", price: 1.5, cost: 0.8, stock: 1000, img: ["mc4-cable"], specs: [["current", "30 A"], ["voltage", "1000 V DC"], ["ip", "IP67"]], sold: 300 },
  { sku: "AC-4MM-100", cat: "ac-cables", ar: "كابل كهرباء AC نحاس 4 ملم (100 متر)", en: "AC copper cable 4mm² (100 m)", de: "AC-Kupferkabel 4mm² (100 m)", price: 70, cost: 55, stock: 30, img: ["crop-cables"], specs: [["crossSection", "4 mm²"], ["length", "100 m"]] },
  { sku: "MCB-C32-1P", cat: "breakers", brand: "Chint", model: "NXB-63 C32", ar: "قاطع كهربائي 32 أمبير أحادي القطب", en: "Circuit breaker 32A 1P", de: "Leitungsschutzschalter 32A 1P", price: 4, cost: 2.5, stock: 200, img: ["crop-mcb"], specs: [["current", "32 A"], ["poles", "1P"], ["type", "C curve"]], sold: 150 },
  { sku: "RCD-40-30", cat: "rcd", brand: "Schneider", ar: "قاطع حماية تفاضلي 40 أمبير 30 مللي أمبير", en: "RCD 40A 30mA", de: "FI-Schutzschalter 40A 30mA", price: 18, cost: 12, discount: 15, stock: 50, img: ["crop-rcd"], specs: [["current", "40 A"], ["poles", "2P"], ["type", "30 mA Type AC"]], sold: 35 },
  { sku: "DB-12WAY", cat: "distribution-boards", ar: "صندوق توزيع 12 خط", en: "Distribution board 12-way", de: "Verteilerkasten 12-fach", price: 22, cost: 15, stock: 25, img: ["distribution-board"], specs: [["type", "12 modules, IP40"]] },
  { sku: "SPD-DC-1000", cat: "spd", ar: "حماية صواعق DC 1000 فولت", en: "DC surge protector 1000V", de: "DC-Überspannungsschutz 1000V", price: 16, cost: 10, stock: 2, specs: [["voltage", "1000 V DC"], ["poles", "2P"]] },
  { sku: "FUSE-DC-15", cat: "fuses", ar: "فيوز DC 15 أمبير مع حامل", en: "DC fuse 15A with holder", de: "DC-Sicherung 15A mit Halter", price: 3, cost: 1.6, stock: 300, specs: [["current", "15 A"], ["voltage", "1000 V DC"]] },
  { sku: "DC-BRK-63", cat: "ac-dc-breakers", ar: "قاطع DC بقدرة 63 أمبير", en: "DC breaker 63A", de: "DC-Schalter 63A", price: 12, cost: 7, stock: 45, specs: [["current", "63 A"], ["voltage", "550 V DC"], ["poles", "2P"]] },
  { sku: "MPPT-60A", cat: "mppt", ar: "منظم شحن MPPT بقدرة 60 أمبير", en: "MPPT charge controller 60A", de: "MPPT-Laderegler 60A", price: 135, cost: 105, stock: 15, img: ["charge-controllers"], specs: [["current", "60 A"], ["voltage", "12/24/48 V"], ["type", "MPPT"]], sold: 26 },
  { sku: "PWM-30A", cat: "pwm", ar: "منظم شحن PWM بقدرة 30 أمبير", en: "PWM charge controller 30A", de: "PWM-Laderegler 30A", price: 18, cost: 11, stock: 40, img: ["charge-controllers"], specs: [["current", "30 A"], ["voltage", "12/24 V"]] },
  { sku: "MOUNT-ROOF-4", cat: "mounting", ar: "هيكل تركيب سطح حديد مجلفن لـ 4 ألواح", en: "Galvanized roof mount for 4 panels", de: "Verzinktes Dachgestell für 4 Module", price: 85, cost: 60, stock: 20, img: ["roof-mounting", "rooftop-install"], specs: [["type", "Galvanized steel, adjustable tilt"]], sold: 18 },
  { sku: "FLOOD-200", cat: "floodlights", ar: "كشاف LED شمسي 200 واط مع لوح وريموت", en: "Solar LED floodlight 200W with panel & remote", de: "Solar-LED-Fluter 200W mit Panel & Fernbedienung", price: 38, cost: 24, discount: 32, stock: 35, img: ["floodlights"], specs: [["wattage", "200 W"], ["ip", "IP66"]], sold: 64 },
  { sku: "LED-BULB-15", cat: "led", ar: "لمبة LED بقدرة 15 واط", en: "LED bulb 15W", de: "LED-Lampe 15W", price: 1.2, cost: 0.6, stock: 500, specs: [["wattage", "15 W"], ["voltage", "220 V"]] },
  { sku: "STREET-SOL-300", cat: "solar-street", ar: "إنارة شارع شمسية متكاملة 300 واط", en: "All-in-one solar street light 300W", de: "Solar-Straßenleuchte 300W", price: 75, cost: 52, stock: 0, av: "coming_soon", img: ["floodlights"], specs: [["wattage", "300 W"]] },
];

const GOVS: [string, string, string, number | null, number | null][] = [
  ["دير الزور", "Deir Ezzor", "Deir ez-Zor", 3, null],
  ["الرقة", "Raqqa", "Rakka", null, 10],
  ["الحسكة", "Al-Hasakah", "Al-Hasaka", null, 12],
  ["حلب", "Aleppo", "Aleppo", null, 15],
  ["حمص", "Homs", "Homs", null, 15],
  ["حماة", "Hama", "Hama", null, 15],
  ["دمشق", "Damascus", "Damaskus", null, 18],
  ["ريف دمشق", "Rif Dimashq", "Umland Damaskus", null, 18],
  ["إدلب", "Idlib", "Idlib", null, 18],
  ["اللاذقية", "Latakia", "Latakia", null, 20],
  ["طرطوس", "Tartus", "Tartus", null, 20],
  ["درعا", "Daraa", "Daraa", null, 20],
  ["السويداء", "As-Suwayda", "As-Suwaida", null, 20],
  ["القنيطرة", "Quneitra", "Quneitra", null, 20],
];

const SERVICES = [
  ["install", "☀️", "تركيب منظومات طاقة شمسية", "Solar system installation", "Installation von Solaranlagen"],
  ["battery_inverter", "🔋", "صيانة البطاريات والإنفرترات", "Battery & inverter maintenance", "Wartung von Batterien & Wechselrichtern"],
  ["solar_maintenance", "🧰", "صيانة منظومات الطاقة الشمسية", "Solar system maintenance", "Wartung von Solaranlagen"],
  ["electrical_faults", "⚡", "إصلاح الأعطال الكهربائية", "Electrical fault repair", "Behebung elektrischer Störungen"],
  ["cabling", "🔌", "تمديد الكابلات", "Cabling", "Verkabelung"],
  ["protection_panels", "🛡️", "تركيب لوحات الحماية", "Protection panel installation", "Installation von Schutzverteilern"],
  ["consulting", "💬", "استشارات فنية", "Technical consulting", "Technische Beratung"],
] as const;

const FAQ = [
  ["كيف أطلب؟", "How do I order?", "Wie bestelle ich?", "أضف المنتجات إلى السلة ثم اضغط إتمام الطلب، أدخل بياناتك واختر طريقة الدفع. يمكنك أيضاً الطلب عبر واتساب.", "Add products to the cart, tap Checkout, enter your details and choose a payment method. You can also order via WhatsApp.", "Produkte in den Warenkorb legen, zur Kasse gehen, Daten eingeben und Zahlungsart wählen. Bestellung per WhatsApp ist ebenfalls möglich."],
  ["ما طرق الدفع المتاحة؟", "Which payment methods are available?", "Welche Zahlungsarten gibt es?", "شام كاش (تحويل ورفع صورة الإيصال) أو الدفع نقداً عند الاستلام.", "Sham Cash (transfer and upload the receipt) or cash on delivery.", "Sham Cash (Überweisung und Beleg hochladen) oder Barzahlung bei Lieferung."],
  ["متى يتم تأكيد الدفع بشام كاش؟", "When is a Sham Cash payment confirmed?", "Wann wird eine Sham-Cash-Zahlung bestätigt?", "بعد مراجعة الإيصال يدوياً من الإدارة، وعادة خلال ساعات العمل نفسها.", "After our team reviews your receipt manually, usually within the same business day.", "Nach manueller Prüfung des Belegs durch unser Team, meist am selben Werktag."],
  ["هل يجب إنشاء حساب؟", "Do I need an account?", "Brauche ich ein Konto?", "لا، يمكنك الطلب كزائر. سنحفظ بياناتك لتسهيل الطلبات القادمة.", "No, you can order as a guest. We keep your details to make future orders easier.", "Nein, Sie können als Gast bestellen. Wir speichern Ihre Daten für künftige Bestellungen."],
  ["هل المنتجات أصلية ومكفولة؟", "Are products genuine and under warranty?", "Sind die Produkte original mit Garantie?", "نعم، جميع المنتجات أصلية وتشملها كفالة الشركة المصنعة المذكورة في صفحة كل منتج.", "Yes, all products are genuine and covered by the manufacturer warranty shown on each product page.", "Ja, alle Produkte sind Originalware mit der auf der Produktseite angegebenen Herstellergarantie."],
];

const PAGES: [string, string, string, string, string, string, string][] = [
  ["about", "من نحن", "About us", "Über uns",
    "الطاقة والكهرباء - دير الزور (SOLAR DEIR EZZOR) متجر متخصص بمنتجات الطاقة الشمسية والمواد الكهربائية.\n\nنوفر الألواح الشمسية والبطاريات والإنفرترات ومنظمات الشحن والكابلات ومستلزمات الحماية والإنارة، إلى جانب خدمات التركيب والصيانة والاستشارات الفنية.\n\nرسالتنا: طاقة لمستقبل أفضل.",
    "SOLAR DEIR EZZOR is a specialist store for solar energy products and electrical materials.\n\nWe supply solar panels, batteries, inverters, charge controllers, cables, protection gear and lighting, plus installation, maintenance and technical consulting.\n\nOur mission: energy for a better future.",
    "SOLAR DEIR EZZOR ist ein Fachgeschäft für Solarprodukte und Elektromaterial.\n\nWir liefern Module, Batterien, Wechselrichter, Laderegler, Kabel, Schutztechnik und Beleuchtung sowie Installation, Wartung und Fachberatung.\n\nUnser Leitbild: Energie für eine bessere Zukunft."],
  ["privacy", "سياسة الخصوصية", "Privacy policy", "Datenschutz",
    "نجمع فقط البيانات اللازمة لتنفيذ طلبك: الاسم، رقم الهاتف، العنوان، وصور إيصالات الدفع.\n\nتُحفظ إيصالات الدفع بشكل خاص ولا يطّلع عليها إلا الإدارة والمندوب المخوّل.\n\nلا نبيع بياناتك ولا نشاركها مع أي طرف ثالث إلا لغرض التوصيل.\n\nيمكنك طلب حذف بياناتك بالتواصل معنا.",
    "We only collect data needed to fulfil your order: name, phone, address and payment receipt images.\n\nReceipts are stored privately and only visible to management and authorised delivery staff.\n\nWe never sell your data or share it with third parties except for delivery.\n\nYou may request deletion of your data by contacting us.",
    "Wir erheben nur Daten, die zur Abwicklung nötig sind: Name, Telefon, Adresse und Zahlungsbelege.\n\nBelege werden privat gespeichert und sind nur für die Verwaltung und berechtigte Fahrer sichtbar.\n\nWir verkaufen keine Daten und geben sie nur zur Lieferung weiter.\n\nSie können die Löschung Ihrer Daten jederzeit anfordern."],
  ["terms", "الشروط والأحكام", "Terms & conditions", "AGB",
    "الأسعار المعروضة قابلة للتغيير، ويُعتمد السعر المسجل في الطلب لحظة إنشائه.\n\nلا يعتبر الطلب مؤكداً حتى يتم قبول الدفع (شام كاش) أو تأكيده هاتفياً (الدفع عند الاستلام).\n\nالطلب عبر واتساب لا يعتبر تأكيداً للطلب حتى يتم تأكيده من قبلنا.\n\nالمنتجات بالطلب المسبق تحتاج مدة توريد يتم إبلاغك بها.",
    "Displayed prices may change; the price recorded at order time applies.\n\nAn order is confirmed only after payment approval (Sham Cash) or phone confirmation (cash on delivery).\n\nWhatsApp messages do not confirm an order until we confirm it.\n\nPre-order products need a lead time that we will tell you.",
    "Preise können sich ändern; maßgeblich ist der Preis zum Bestellzeitpunkt.\n\nEine Bestellung gilt erst nach Zahlungsfreigabe (Sham Cash) bzw. telefonischer Bestätigung (Nachnahme) als bestätigt.\n\nWhatsApp-Nachrichten sind keine Bestellbestätigung.\n\nVorbestellungen haben eine Lieferzeit, die wir Ihnen mitteilen."],
  ["shipping", "سياسة الشحن والتوصيل", "Shipping & delivery policy", "Versand & Lieferung",
    "التوصيل داخل مدينة دير الزور خلال 24-48 ساعة عمل.\n\nالشحن إلى المحافظات المتاحة عبر شركات الشحن، وتظهر الرسوم عند اختيار المحافظة.\n\nيمكن الاستلام مباشرة من مستودع الشركة.\n\nيرجى فحص البضاعة عند الاستلام.",
    "Delivery inside Deir Ezzor within 24–48 business hours.\n\nShipping to available governorates via couriers; fees appear when you choose the governorate.\n\nPickup from our warehouse is available.\n\nPlease inspect goods on delivery.",
    "Lieferung in Deir Ezzor innerhalb von 24–48 Werkstunden.\n\nVersand in verfügbare Gouvernements per Kurier; die Gebühr erscheint bei der Auswahl.\n\nAbholung im Lager ist möglich.\n\nBitte prüfen Sie die Ware bei Erhalt."],
  ["returns", "سياسة الإرجاع", "Return policy", "Rückgabe",
    "يمكن إرجاع المنتجات غير المستخدمة وبحالتها الأصلية خلال 3 أيام من الاستلام.\n\nلا تقبل إعادة المنتجات المركبة أو المقطوعة (مثل الكابلات المقصوصة).\n\nيتم الاسترداد بنفس طريقة الدفع بعد فحص المنتج.",
    "Unused products in original condition can be returned within 3 days of delivery.\n\nInstalled or cut products (e.g. cut cables) cannot be returned.\n\nRefunds use the original payment method after inspection.",
    "Unbenutzte Ware im Originalzustand kann innerhalb von 3 Tagen zurückgegeben werden.\n\nInstallierte oder zugeschnittene Ware (z. B. Kabel) ist ausgeschlossen.\n\nErstattung nach Prüfung über die ursprüngliche Zahlungsart."],
  ["warranty", "سياسة الكفالة", "Warranty policy", "Garantie",
    "تشمل الكفالة عيوب التصنيع حسب مدة الكفالة المذكورة لكل منتج.\n\nلا تشمل الكفالة سوء الاستخدام أو التركيب الخاطئ من قبل جهة غير معتمدة أو الكوارث الطبيعية.\n\nيرجى الاحتفاظ بالفاتورة لتفعيل الكفالة.",
    "Warranty covers manufacturing defects for the period stated on each product.\n\nIt does not cover misuse, installation by unauthorised parties, or natural disasters.\n\nPlease keep your invoice to claim warranty.",
    "Die Garantie deckt Herstellungsfehler für die angegebene Dauer.\n\nNicht abgedeckt: Fehlgebrauch, Installation durch Unbefugte, Naturereignisse.\n\nBitte bewahren Sie die Rechnung auf."],
];

async function main() {
  const force = process.argv.includes("--force");
  if (!force && (await db.user.count()) > 0) {
    console.log("Database already seeded – skipping (use --force on an empty DB).");
    return;
  }
  const adminPw = process.env.SEED_ADMIN_PASSWORD || "admin1234";
  await db.user.create({ data: { name: "المدير", username: "admin", passwordHash: await bcrypt.hash(adminPw, 10), role: "admin", mustChangePassword: !process.env.SEED_ADMIN_PASSWORD } });
  await db.user.create({ data: { name: "مندوب التوصيل 1", username: "rep1", phone: "963933000001", passwordHash: await bcrypt.hash(process.env.SEED_REP_PASSWORD || "rep12345", 10), role: "rep", permissions: JSON.stringify(["rep_view_receipts", "rep_collect_cash"]) } });
  await db.user.create({ data: { name: "فني الصيانة", username: "tech1", phone: "963933000002", passwordHash: await bcrypt.hash(process.env.SEED_REP_PASSWORD || "rep12345", 10), role: "rep", permissions: JSON.stringify(["rep_services", "rep_collect_cash"]) } });

  await db.exchangeRate.create({ data: { sypPerUsd: 13000, note: "initial – edit in admin panel" } });

  const catIds: Record<string, string> = {};
  for (const [i, c] of CATS.entries()) {
    const parent = await db.category.create({ data: { slug: c.slug, nameAr: c.ar, nameEn: c.en, nameDe: c.de, icon: c.icon, image: c.image ? asset(c.image) : null, sortOrder: i } });
    catIds[c.slug] = parent.id;
    for (const [j, s] of (c.children ?? []).entries()) {
      const ch = await db.category.create({ data: { slug: s.slug, nameAr: s.ar, nameEn: s.en, nameDe: s.de, parentId: parent.id, sortOrder: j } });
      catIds[s.slug] = ch.id;
    }
  }
  const brandIds: Record<string, string> = {};
  for (const [i, b] of BRANDS.entries()) brandIds[b] = (await db.brand.create({ data: { name: b, slug: slugify(b), sortOrder: i } })).id;

  for (const [i, p] of PRODUCTS.entries()) {
    await db.product.create({
      data: {
        slug: slugify(p.sku), sku: p.sku, model: p.model, nameAr: p.ar, nameEn: p.en, nameDe: p.de,
        descAr: p.dAr ?? "", descEn: p.dEn ?? "", descDe: p.dDe ?? "",
        categoryId: catIds[p.cat], brandId: p.brand ? brandIds[p.brand] : null,
        purchasePrice: p.cost, price: p.price, discountPrice: p.discount ?? null, stock: p.stock, availability: p.av ?? "in_stock",
        warrantyAr: p.wAr, warrantyEn: p.wEn, warrantyDe: p.wDe, specs: JSON.stringify(p.specs.map(([key, value]) => ({ key, value }))),
        featured: !!p.featured, soldCount: p.sold ?? 0, createdAt: new Date(Date.now() - (PRODUCTS.length - i) * 3600_000),
        images: { create: (p.img ?? []).map((n, k) => ({ path: asset(n), sortOrder: k })) },
      },
    });
  }

  for (const [i, g] of GOVS.entries())
    await db.shippingZone.create({ data: { governorateAr: g[0], governorateEn: g[1], governorateDe: g[2], homeDeliveryPrice: g[3], shippingPrice: g[4], sortOrder: i, etaAr: i === 0 ? "24-48 ساعة" : "3-5 أيام", etaEn: i === 0 ? "24–48 h" : "3–5 days", etaDe: i === 0 ? "24–48 Std." : "3–5 Tage" } });

  await db.paymentAccount.create({
    data: {
      holderName: "SOLAR DEIR EZZOR (عدّل هذا الحساب)", accountNumber: "0000000000", currency: "USD",
      instructionsAr: "حوّل المبلغ المطلوب عبر تطبيق شام كاش إلى الحساب أعلاه واكتب رقم الطلب في الملاحظة، ثم ارفع صورة الإيصال.",
      instructionsEn: "Transfer the amount via the Sham Cash app to the account above, put the order number in the note, then upload the receipt.",
      instructionsDe: "Überweisen Sie den Betrag per Sham-Cash-App auf das obige Konto, Bestellnummer als Notiz, dann Beleg hochladen.",
    },
  });

  for (const [i, s] of SERVICES.entries()) await db.serviceType.create({ data: { key: s[0], icon: s[1], nameAr: s[2], nameEn: s[3], nameDe: s[4], sortOrder: i } });

  await db.banner.create({ data: { image: asset("banner-brand"), sortOrder: 0, link: "/categories" } });
  await db.banner.create({ data: { image: asset("rooftop-install"), sortOrder: 1, link: "/services", titleAr: "تركيب منظومات الطاقة الشمسية", titleEn: "Solar system installation", titleDe: "Installation von Solaranlagen", subtitleAr: "فريق فني محترف في دير الزور", subtitleEn: "Professional technicians in Deir Ezzor", subtitleDe: "Professionelle Techniker in Deir Ezzor" } });
  await db.banner.create({ data: { image: asset("roof-mounting"), sortOrder: 2, link: "/calculator", titleAr: "احسب نظامك الشمسي", titleEn: "Size your solar system", titleDe: "Solaranlage berechnen", subtitleAr: "أداة تقدير مجانية", subtitleEn: "Free estimation tool", subtitleDe: "Kostenloses Schätz-Tool" } });

  const keys = ["banners", "categories", "latest", "discounted", "best", "services", "calculator", "soon", "brands", "info"];
  for (const [i, k] of keys.entries()) await db.homeSection.create({ data: { key: k, sortOrder: i } });
  for (const [i, f] of FAQ.entries()) await db.faq.create({ data: { qAr: f[0], qEn: f[1], qDe: f[2], aAr: f[3], aEn: f[4], aDe: f[5], sortOrder: i } });
  // Policy pages are drafts: review the wording in Admin → Pages, then publish.
  for (const p of PAGES) await db.page.create({ data: { slug: p[0], titleAr: p[1], titleEn: p[2], titleDe: p[3], bodyAr: p[4], bodyEn: p[5], bodyDe: p[6], published: false } });

  console.log(`Seeded. Admin login: admin / ${process.env.SEED_ADMIN_PASSWORD ? "(SEED_ADMIN_PASSWORD)" : adminPw + " (must change on first login)"}`);
}

main().finally(() => db.$disconnect());
