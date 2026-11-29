import Link from "next/link";
import type { Permission } from "@/lib/permissions";

export const ADMIN_NAV: { href: string; key: string; icon: string; perm?: Permission }[] = [
  { href: "/admin", key: "a.dashboard", icon: "📊" },
  { href: "/admin/orders", key: "a.orders", icon: "🧾", perm: "orders" },
  { href: "/admin/payments", key: "a.payments", icon: "💳", perm: "payments_review" },
  { href: "/admin/products", key: "a.products", icon: "📦", perm: "products" },
  { href: "/admin/categories", key: "a.categories", icon: "🗂️", perm: "products" },
  { href: "/admin/brands", key: "a.brands", icon: "🏷️", perm: "products" },
  { href: "/admin/customers", key: "a.customers", icon: "👥", perm: "customers" },
  { href: "/admin/quotes", key: "a.quotes", icon: "📝", perm: "orders" },
  { href: "/admin/returns", key: "a.returns", icon: "↩️", perm: "orders" },
  { href: "/admin/services", key: "a.services", icon: "🛠️", perm: "services" },
  { href: "/admin/staff", key: "a.staff", icon: "🧑‍💼", perm: "staff" },
  { href: "/admin/custody", key: "a.custody", icon: "💵", perm: "finance" },
  { href: "/admin/finance", key: "a.finance", icon: "📈", perm: "finance" },
  { href: "/admin/accounts", key: "a.accounts", icon: "🏦", perm: "settings" },
  { href: "/admin/shipping", key: "a.shipping", icon: "🚚", perm: "settings" },
  { href: "/admin/service-types", key: "a.serviceTypes", icon: "🧩", perm: "services" },
  { href: "/admin/banners", key: "a.banners", icon: "🖼️", perm: "content" },
  { href: "/admin/home", key: "a.home", icon: "🏠", perm: "content" },
  { href: "/admin/faq", key: "a.faq", icon: "❓", perm: "content" },
  { href: "/admin/pages", key: "a.pages", icon: "📄", perm: "content" },
  { href: "/admin/inquiries", key: "a.inquiries", icon: "✉️", perm: "content" },
  { href: "/admin/settings", key: "a.settings", icon: "⚙️", perm: "settings" },
  { href: "/admin/reports", key: "a.reports", icon: "📤", perm: "reports" },
  { href: "/admin/backup", key: "a.backup", icon: "💾", perm: "backup" },
  { href: "/admin/audit", key: "a.audit", icon: "🔍", perm: "audit" },
];

export function AdminNav({ items, t }: { items: typeof ADMIN_NAV; t: (k: string) => string }) {
  return (
    <nav className="flex gap-1 overflow-x-auto p-2 lg:flex-col lg:overflow-visible">
      {items.map((i) => (
        <Link key={i.href} href={i.href} className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold hover:bg-soft">
          <span>{i.icon}</span>{t(i.key)}
        </Link>
      ))}
    </nav>
  );
}
