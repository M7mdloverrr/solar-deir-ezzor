import type { Permission } from "./permissions";

export type FieldType = "text" | "textarea" | "number" | "bool" | "image" | "select" | "ltr";
export type Field = { name: string; label: string; type: FieldType; required?: boolean; options?: "categories" | "currencies"; list?: boolean };
export type EntityKind = "category" | "brand" | "zone" | "account" | "banner" | "faq" | "serviceType";
export type EntityDef = { model: string; perm: Permission; title: string; fields: Field[]; imageDir?: string; path: string };

const tri = (base: string, label: string, type: FieldType = "text", required = false, list = false): Field[] => [
  { name: `${base}Ar`, label: `${label}|AR`, type, required, list },
  { name: `${base}En`, label: `${label}|EN`, type: type === "text" ? "ltr" : type },
  { name: `${base}De`, label: `${label}|DE`, type: type === "text" ? "ltr" : type },
];

export const ENTITIES: Record<EntityKind, EntityDef> = {
  category: { model: "category", perm: "products", title: "a.categories", path: "/admin/categories", imageDir: "categories", fields: [...tri("name", "c.name", "text", true, true), { name: "slug", label: "a.f.slug", type: "ltr", list: true }, { name: "parentId", label: "a.f.parent", type: "select", options: "categories", list: true }, { name: "icon", label: "a.f.icon", type: "text" }, { name: "image", label: "a.f.image", type: "image" }, { name: "active", label: "a.visible", type: "bool" }] },
  brand: { model: "brand", perm: "products", title: "a.brands", path: "/admin/brands", imageDir: "brands", fields: [{ name: "name", label: "c.name", type: "ltr", required: true, list: true }, { name: "slug", label: "a.f.slug", type: "ltr", list: true }, { name: "logo", label: "a.f.image", type: "image" }, { name: "active", label: "a.visible", type: "bool" }] },
  zone: { model: "shippingZone", perm: "settings", title: "a.shipping", path: "/admin/shipping", fields: [...tri("governorate", "co.governorate", "text", true, true), { name: "homeDeliveryPrice", label: "a.deliveryFee", type: "number", list: true }, { name: "shippingPrice", label: "a.shippingFee", type: "number", list: true }, ...tri("eta", "a.f.eta"), { name: "active", label: "a.visible", type: "bool" }] },
  account: { model: "paymentAccount", perm: "settings", title: "a.accounts", path: "/admin/accounts", imageDir: "qr", fields: [{ name: "holderName", label: "a.holder", type: "text", required: true, list: true }, { name: "accountNumber", label: "a.accountNo", type: "ltr", required: true, list: true }, { name: "currency", label: "a.f.currency", type: "select", options: "currencies", list: true }, { name: "qrImage", label: "a.qr", type: "image" }, ...tri("instructions", "a.instructions", "textarea"), { name: "active", label: "a.visible", type: "bool" }] },
  banner: { model: "banner", perm: "content", title: "a.banners", path: "/admin/banners", imageDir: "banners", fields: [{ name: "image", label: "a.f.image", type: "image", required: true, list: true }, ...tri("title", "a.f.title", "text", false, true), ...tri("subtitle", "a.f.subtitle"), { name: "link", label: "a.link", type: "ltr" }, { name: "active", label: "a.visible", type: "bool" }] },
  faq: { model: "faq", perm: "content", title: "a.faq", path: "/admin/faq", fields: [...tri("q", "a.question", "text", true, true), ...tri("a", "a.answer", "textarea", true), { name: "active", label: "a.visible", type: "bool" }] },
  serviceType: { model: "serviceType", perm: "services", title: "a.serviceTypes", path: "/admin/service-types", fields: [...tri("name", "c.name", "text", true, true), { name: "key", label: "a.f.key", type: "ltr", list: true }, { name: "icon", label: "a.f.icon", type: "text", list: true }, ...tri("desc", "c.description", "textarea"), { name: "active", label: "a.visible", type: "bool" }] },
};
