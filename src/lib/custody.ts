import { db } from "./db";

export type Custody = { repId: string; name: string; collected: Record<string, number>; handed: Record<string, number>; balance: Record<string, number> };

/** Cash held by each rep per currency: collected COD minus handed over. */
export async function custodyByRep(repId?: string): Promise<Custody[]> {
  const where = repId ? { repId } : {};
  const [reps, col, hand] = await Promise.all([
    db.user.findMany({ where: { role: "rep", ...(repId ? { id: repId } : {}) }, select: { id: true, name: true } }),
    db.cashCollection.groupBy({ by: ["repId", "currency"], where, _sum: { amount: true } }),
    db.cashHandover.groupBy({ by: ["repId", "currency"], where, _sum: { amount: true } }),
  ]);
  return reps.map((r) => {
    const c: Record<string, number> = { USD: 0, SYP: 0 }, h: Record<string, number> = { USD: 0, SYP: 0 };
    for (const x of col) if (x.repId === r.id) c[x.currency] = x._sum.amount ?? 0;
    for (const x of hand) if (x.repId === r.id) h[x.currency] = x._sum.amount ?? 0;
    return { repId: r.id, name: r.name, collected: c, handed: h, balance: { USD: c.USD - h.USD, SYP: c.SYP - h.SYP } };
  });
}
