export const STAFF_PERMISSIONS = [
  "orders",
  "payments_review",
  "products",
  "customers",
  "staff",
  "finance",
  "services",
  "content",
  "settings",
  "backup",
  "audit",
  "reports",
] as const;

export const REP_PERMISSIONS = ["rep_view_receipts", "rep_collect_cash", "rep_services"] as const;

export type Permission = (typeof STAFF_PERMISSIONS)[number] | (typeof REP_PERMISSIONS)[number];
export type Role = "admin" | "staff" | "rep" | "customer";

export function parsePerms(json: string | null | undefined): Permission[] {
  try {
    const v = JSON.parse(json || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function hasPerm(user: { role: string; permissions: string } | null | undefined, perm: Permission): boolean {
  if (!user) return false;
  if (user.role === "admin") return !perm.startsWith("rep_");
  // Reps can never review/approve payments, edit prices or payment accounts.
  if (user.role === "rep") return (REP_PERMISSIONS as readonly string[]).includes(perm) && parsePerms(user.permissions).includes(perm);
  if (user.role === "staff") return (STAFF_PERMISSIONS as readonly string[]).includes(perm) && parsePerms(user.permissions).includes(perm);
  return false;
}
