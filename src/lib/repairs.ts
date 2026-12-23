import type { CashCategory } from "./sales";
import type { Database } from "./supabase/types";

export type RepairStatus = Database["public"]["Enums"]["repair_status"];

export const statusLabels: Record<RepairStatus, string> = {
  received: "Para avaliar",
  quoted: "Esperando resposta",
  approved: "Em conserto",
  ready: "Pronto para retirar",
  refused: "Não aprovado",
  delivered: "Entregue",
  cancelled: "Cancelado",
};

export const statusTones = {
  received: "accent", quoted: "warning", approved: "accent", ready: "success", refused: "danger", delivered: "neutral", cancelled: "neutral",
} as const satisfies Record<RepairStatus, string>;

export const serviceCategories = [
  "service_appliance", "service_refrigeration", "service_workshop", "service_external",
] as const satisfies CashCategory[];
export type ServiceCategory = (typeof serviceCategories)[number];

/** Only the digits, with area code. Returns null when digits are missing or left over. */
export function parsePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "").replace(/^(?:55(?=\d{10,11}$)|0)/, "");
  return /^\d{10,11}$/.test(digits) ? digits : null;
}

export const formatPhone = (value: string) => value.replace(/^(..)(.+)(....)$/, "($1) $2-$3");
