import type { Database } from "./supabase/types";

type Enums = Database["public"]["Enums"];
export type PaymentMethod = Enums["payment_method"];
export type CashCategory = Enums["cash_category"];

export const methodLabels: Record<PaymentMethod, string> = {
  cash: "Dinheiro",
  pix: "PIX",
  debit: "Cartão de débito",
  credit: "Cartão de crédito",
};

export const categoryLabels: Record<CashCategory, string> = {
  part_sale: "Venda de peça",
  service_appliance: "Serviço de eletrodoméstico",
  service_refrigeration: "Serviço de refrigeração",
  service_workshop: "Serviço de oficina",
  service_external: "Serviço externo",
  other_income: "Outra entrada",
  expense: "Despesa",
  cash_supply: "Troco colocado na gaveta",
  cash_withdrawal: "Retirada da gaveta",
};

/** What leaves the drawer. The others come in. */
export const isOutgoing = (category: CashCategory) => category === "expense" || category === "cash_withdrawal";

/** Moving money in or out of the drawer is not income nor expense. */
export const isDrawerOnly = (category: CashCategory) => category === "cash_supply" || category === "cash_withdrawal";

/** Works in cents, so R$ 0,10 + R$ 0,20 is exactly R$ 0,30. */
export const sum = (values: number[]) => values.reduce((total, v) => total + Math.round(v * 100), 0) / 100;
/** Rounds like the database, which matters when a sale is sent later. */
export const lineTotal = (quantity: number, price: number) => 
  Math.round((Math.round(quantity * 1000) * Math.round(price * 100)) / 1000) / 100;

export const percentOf = (value: number, percent: number) => Math.round((Math.round(value * 100) * percent) / 100) / 100;

const TIME_ZONE = "America/Cuiaba";
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());

/** Start of a day in the stores' time zone and start of the next. Cuiabá has no daylight saving time. */
export function dayRange(day: string) {
  const start = new Date(`${day}T00:00:00-04:00`);
  return { from: start.toISOString(), to: new Date(start.getTime() + 24 * 60 * 60 * 1000).toISOString() };
}

/** Accepts CPF and CNPJ, including the new CNPJ with letters. Returns only the characters, or null when wrong. */
export function parseDocument(input: string): string | null {
  const value = input.toUpperCase().replace(/[.\-/\s]/g, "");
  const cpf = /^\d{11}$/.test(value);
  if (!cpf && !/^[0-9A-Z]{12}\d{2}$/.test(value)) return null;
  if (/^(.)\1+$/.test(value)) return null;
  const base = value.length - 2;
  for (let size = base; size < value.length; size++) {
    let total = 0;
    for (let i = 0; i < size; i++) {
      const fromRight = size - i - 1;
      const weight = cpf ? fromRight + 2 : (fromRight % 8) + 2;
      total += (value.charCodeAt(i) - 48) * weight;
    }
    const digit = total % 11 < 2 ? 0 : 11 - (total % 11);
    if (digit !== Number(value[size])) return null;
  }
  return value;
}

export function formatDocument(value: string) {
  return value.length === 11
    ? value.replace(/(...)(...)(...)(..)/, "$1.$2.$3-$4")
    : value.replace(/(..)(...)(...)(....)(..)/, "$1.$2.$3/$4-$5");
}
