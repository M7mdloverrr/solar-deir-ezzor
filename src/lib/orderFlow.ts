// Order lifecycle rules. Payment status and fulfillment (order) status are separate fields.

export const ORDER_STATUSES = [
  "new",
  "awaiting_payment",
  "awaiting_review",
  "payment_approved",
  "payment_rejected",
  "cod",
  "preorder",
  "preparing",
  "ready_to_ship",
  "out_for_delivery",
  "delivered",
  "delivery_failed",
  "returned",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "awaiting_payment", // Sham Cash: no receipt yet
  "awaiting_review", // receipt uploaded
  "reupload_requested",
  "approved",
  "rejected",
  "cod_pending", // cash on delivery, not collected yet
  "cod_collected",
  "refunded",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** Allowed manual transitions for staff. Payment-driven transitions are done by the payment actions. */
export const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  new: ["awaiting_payment", "cod", "preorder", "cancelled"],
  awaiting_payment: ["awaiting_review", "cancelled"],
  awaiting_review: ["payment_approved", "payment_rejected", "awaiting_payment", "cancelled"],
  payment_approved: ["preparing", "preorder", "cancelled"],
  payment_rejected: ["awaiting_payment", "cancelled"],
  cod: ["preparing", "preorder", "cancelled"],
  preorder: ["preparing", "cancelled"],
  preparing: ["ready_to_ship", "cancelled"],
  ready_to_ship: ["out_for_delivery", "preparing", "cancelled"],
  out_for_delivery: ["delivered", "delivery_failed"],
  delivery_failed: ["out_for_delivery", "returned", "cancelled"],
  delivered: ["returned"],
  returned: [],
  cancelled: [],
};

/** Statuses a rep may set on an assigned order. */
export const REP_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  ready_to_ship: ["out_for_delivery"],
  preparing: ["ready_to_ship"],
  out_for_delivery: ["delivered", "delivery_failed"],
  delivery_failed: ["out_for_delivery", "returned"],
};

export function paymentCleared(o: { paymentMethod: string; paymentStatus: string }) {
  return o.paymentMethod === "cod" ? o.paymentStatus !== "rejected" : o.paymentStatus === "approved";
}

/** Fulfillment states (preparing and later) require the payment to be approved, or COD. */
const FULFILLMENT: OrderStatus[] = ["preparing", "ready_to_ship", "out_for_delivery", "delivered", "delivery_failed"];

export function canTransition(
  o: { status: string; paymentMethod: string; paymentStatus: string },
  to: OrderStatus,
  actor: "staff" | "rep"
): { ok: true } | { ok: false; reason: string } {
  const from = o.status as OrderStatus;
  const map = actor === "rep" ? REP_TRANSITIONS : TRANSITIONS;
  if (!(map[from] || []).includes(to)) return { ok: false, reason: "transition_not_allowed" };
  if (FULFILLMENT.includes(to) && !paymentCleared(o)) return { ok: false, reason: "payment_not_cleared" };
  if (to === "payment_approved" || to === "payment_rejected") return { ok: false, reason: "use_payment_review" };
  return { ok: true };
}

export function nextStatusesFor(o: { status: string; paymentMethod: string; paymentStatus: string }, actor: "staff" | "rep") {
  const map = actor === "rep" ? REP_TRANSITIONS : TRANSITIONS;
  return (map[o.status as OrderStatus] || []).filter((s) => canTransition(o, s, actor).ok);
}

export const STATUS_COLORS: Record<string, string> = {
  new: "bg-sky-100 text-sky-800",
  awaiting_payment: "bg-amber-100 text-amber-800",
  awaiting_review: "bg-orange-100 text-orange-800",
  payment_approved: "bg-emerald-100 text-emerald-800",
  payment_rejected: "bg-red-100 text-red-800",
  cod: "bg-indigo-100 text-indigo-800",
  preorder: "bg-purple-100 text-purple-800",
  preparing: "bg-blue-100 text-blue-800",
  ready_to_ship: "bg-cyan-100 text-cyan-800",
  out_for_delivery: "bg-yellow-100 text-yellow-800",
  delivered: "bg-green-100 text-green-800",
  delivery_failed: "bg-rose-100 text-rose-800",
  returned: "bg-stone-200 text-stone-800",
  cancelled: "bg-gray-200 text-gray-700",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
  reupload_requested: "bg-orange-100 text-orange-800",
  cod_pending: "bg-indigo-100 text-indigo-800",
  cod_collected: "bg-green-100 text-green-800",
  refunded: "bg-stone-200 text-stone-800",
  pending: "bg-amber-100 text-amber-800",
};
