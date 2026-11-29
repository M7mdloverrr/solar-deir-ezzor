"use server";
import { db } from "@/lib/db";
import { assertStaff, AuthError } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { custodyByRep } from "@/lib/custody";
import type { FormResult } from "@/components/admin/ActionForm";

const amt = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(/,/g, ""));

export async function recordHandover(repId: string, _: FormResult, fd: FormData): Promise<FormResult> {
  try {
    const u = await assertStaff("finance");
    const currency = fd.get("currency") === "SYP" ? "SYP" : "USD";
    const amount = amt(fd.get("amount"));
    if (!Number.isFinite(amount) || amount <= 0) return { error: "c.required" };
    const [c] = await custodyByRep(repId);
    if (!c || amount > c.balance[currency] + 0.01) return { error: "a.badAmount" };
    const h = await db.cashHandover.create({ data: { repId, receivedById: u.id, amount, currency, note: String(fd.get("note") ?? "").slice(0, 300) || null } });
    await audit(u.id, "cash_handover", "user", repId, { amount, currency, id: h.id }, true);
    return { ok: true };
  } catch (e) {
    if (e instanceof AuthError) return { error: "c.forbidden" };
    throw e;
  }
}

export async function addExpense(_: FormResult, fd: FormData): Promise<FormResult> {
  try {
    const u = await assertStaff("finance");
    const amount = amt(fd.get("amount"));
    const category = String(fd.get("category") ?? "").trim().slice(0, 80);
    if (!category || !Number.isFinite(amount) || amount <= 0) return { error: "c.required" };
    const d = String(fd.get("date") ?? "");
    const e = await db.expense.create({ data: { category, amount, currency: fd.get("currency") === "SYP" ? "SYP" : "USD", note: String(fd.get("note") ?? "").slice(0, 300) || null, date: d ? new Date(d) : new Date(), createdById: u.id } });
    await audit(u.id, "expense_add", "expense", e.id, { amount, category }, true);
    return { ok: true };
  } catch (e) {
    if (e instanceof AuthError) return { error: "c.forbidden" };
    throw e;
  }
}

export async function setExchangeRate(_: FormResult, fd: FormData): Promise<FormResult> {
  try {
    const u = await assertStaff("settings");
    const rate = amt(fd.get("rate"));
    if (!Number.isFinite(rate) || rate < 1) return { error: "c.required" };
    await db.exchangeRate.create({ data: { sypPerUsd: rate, note: String(fd.get("note") ?? "").slice(0, 200) || null, createdById: u.id } });
    await audit(u.id, "exchange_rate", "setting", null, { rate }, true);
    return { ok: true };
  } catch (e) {
    if (e instanceof AuthError) return { error: "c.forbidden" };
    throw e;
  }
}
