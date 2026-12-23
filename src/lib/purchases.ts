import { sum } from "./sales";
import type { Database } from "./supabase/types";

export type PurchaseStatus = Database["public"]["Enums"]["purchase_status"];

export const purchaseLabels: Record<PurchaseStatus, string> = { draft: "Para conferir", received: "Entrou no estoque", cancelled: "Descartada" };
export const purchaseTones = { draft: "warning", received: "success", cancelled: "neutral" } as const satisfies Record<PurchaseStatus, string>;

/** Bills due in this many days already show up as a warning. */
export const WARNING_DAYS = 7;

/** Days without time, such as 2026-12-23. */
export const formatDay = (day: string) => day.split("-").reverse().join("/");
export function addDays(day: string, days: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function dueState(due: string, today: string): { label: string; tone: "danger" | "warning" | "neutral" } {
  const days = Math.round((Date.parse(due) - Date.parse(today)) / 86_400_000);
  if (days < 0) return { label: days === -1 ? "Venceu ontem" : `Venceu há ${-days} dias`, tone: "danger" };
  if (days === 0) return { label: "Vence hoje", tone: "warning" };
  if (days === 1) return { label: "Vence amanhã", tone: "warning" };
  if (days <= WARNING_DAYS) return { label: `Vence em ${days} dias`, tone: "warning" };
  return { label: "A vencer", tone: "neutral" };
}

/** Equal parts that add up exactly: the leftover cents go to the first ones. */
export function split(total: number, parts: number): number[] {
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / parts);
  return Array.from({ length: parts }, (_, i) => (base + (i < cents - base * parts ? 1 : 0)) / 100);
}

/** What one of our units costs, with its share of what the invoice charges beyond the items. Same rule as the database. */
export function unitCost(line: { quantity: number; pack: number; total: number }, items: number[], invoiceTotal: number) {
  const all = sum(items);
  const units = line.quantity * line.pack;
  return units > 0 && all > 0 ? (line.total * invoiceTotal) / all / units : null;
}
