import type { PartRow } from "./parts";
import type { PaymentMethod } from "./sales";
import type { Store } from "./session";
import type { Database } from "./supabase/types";
import { createClient } from "./supabase/client";

/** Who was using this device the last time it had internet. */
export type Access = { user: string; store: Store; stores: Store[]; canReceive: boolean; limited: boolean };
type RawPart = [string, string, string, string | null, string, number | null, string, Record<string, number>];
export type Copy = { savedAt: string; technicianDiscount: number; employeeLimit: number; parts: RawPart[] };
export type OfflineSale = {
  id: string; store: number; soldAt: string; soldBy: string;
  items: { part_id: string; quantity: number; source_store_id: number; unit_price: number | null }[];
  discount: number; total: number; payments: { method: PaymentMethod; amount: number }[];
  customerName: string; customerDocument: string; technician: boolean;
  /** Why the last try to send it was refused. */
  problem?: string;
};

const ACCESS = "sem-internet-acesso";
const COPY = "sem-internet-pecas";
const SALE = "sem-internet-venda-";
const CHANGED = "sem-internet-mudou";
const COPY_AGE = 15 * 60 * 1000;

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

export const readAccess = () => read<Access>(ACCESS);
export const readCopy = () => read<Copy>(COPY);
export const saveAccess = (access: Access) => localStorage.setItem(ACCESS, JSON.stringify(access));

/** After signing out, prices and stock leave the device. Sales not sent yet stay. */
export function forgetCopy() {
  localStorage.removeItem(ACCESS);
  localStorage.removeItem(COPY);
}

export async function refreshCopy() {
  const saved = readCopy();
  if (saved && Date.now() - Date.parse(saved.savedAt) < COPY_AGE) return;
  const { data } = await createClient().rpc("offline_data");
  if (!data) return;
  localStorage.setItem(COPY, JSON.stringify({ savedAt: new Date().toISOString(), ...(data as Omit<Copy, "savedAt">) }));
}

const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const compact = (text: string) => text.replace(/[^a-z0-9]/g, "");
const withoutZeros = (text: string) => text.replace(/^0+/, "");

/** Same rules as the search in the database: every word must appear, and an exact code comes first. */
export function searchCopy(parts: RawPart[], query: string, limit = 20): PartRow[] {
  const text = normalize(query).trim();
  const words = text.split(/\s+/).filter(Boolean);
  const found = parts.filter(([, code, name, maker, , , extra]) => {
    const all = normalize(`${code} ${name} ${maker ?? ""} ${(maker ?? "").replace(/[^A-Za-z0-9]/g, "")} ${extra}`);
    return words.every((word) => all.includes(word) || (compact(word).length >= 5 && all.includes(compact(word))));
  });
  const rank = ([, code, name, maker]: RawPart) =>
    withoutZeros(code) === withoutZeros(text) ? 0
      : maker && normalize(maker) === text ? 1
      : normalize(name).startsWith(words[0] ?? "") ? 2 : 3;
  return found
    .map((part) => [rank(part), part] as const)
    .sort(([a], [b]) => a - b)
    .slice(0, limit)
    .map(([, [id, code, name, manufacturer_code, unit, price, , stock]]) => ({
      id, code, name, manufacturer_code, unit, price, group_name: null, active: true, photo: null, notes: null, total: found.length,
      stock: Object.fromEntries(Object.entries(stock).map(([store, quantity]) => [store, { quantity, minimum: 0, counted_at: null }])),
    }));
}

// Each sale has its own key, so two open tabs never overwrite each other.
const saleKeys = () => Object.keys(localStorage).filter((key) => key.startsWith(SALE));
const changed = () => window.dispatchEvent(new Event(CHANGED));

export const readSales = () =>
  saleKeys().map((key) => read<OfflineSale>(key)).filter((sale) => sale !== null).sort((a, b) => a.soldAt.localeCompare(b.soldAt));

export function keepSale(sale: OfflineSale) {
  localStorage.setItem(SALE + sale.id, JSON.stringify(sale));
  changed();
}

export function dropSale(id: string) {
  localStorage.removeItem(SALE + id);
  changed();
}

/** For useSyncExternalStore: a text that changes whenever the kept sales change. */
export const salesVersion = () => saleKeys().sort().map((key) => localStorage.getItem(key)).join();
export function watchSales(callback: () => void) {
  window.addEventListener(CHANGED, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(CHANGED, callback);
    window.removeEventListener("storage", callback);
  };
}

export const isOnline = () => navigator.onLine;
export function watchConnection(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

type Arguments = Database["public"]["Functions"]["record_offline_sale"]["Args"];
/** Messages written for people by our database functions. */
const readable = new Set(["42501", "22023"]);
let sending = false;

/** Sends what is waiting. A sale leaves the device only after the database confirms it. Returns how many went. */
export async function sendSales(): Promise<number> {
  if (sending || !navigator.onLine || saleKeys().length === 0) return 0;
  sending = true;
  let sent = 0;
  try {
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getSession();
    if (!auth.session) return 0;
    for (const sale of readSales()) {
      const { error, status } = await supabase.rpc("record_offline_sale", {
        p_id: sale.id, p_store: sale.store, p_sold_at: sale.soldAt, p_sold_by: sale.soldBy, p_items: sale.items,
        p_discount: sale.discount, p_total: sale.total, p_payments: sale.payments, p_customer_name: sale.customerName,
        p_customer_document: sale.customerDocument, p_technician: sale.technician,
      } satisfies Arguments);
      if (!error) {
        dropSale(sale.id);
        sent++;
      } else if (status === 0) {
        break; // Still no internet.
      } else {
        const problem = readable.has(error.code) && !/permission denied/.test(error.message)
          ? error.message
          : "O sistema não aceitou esta venda. Avise quem cuida do sistema.";
        if (problem !== sale.problem) keepSale({ ...sale, problem });
      }
    }
  } catch {
    // No internet after all. The sales stay for the next try.
  } finally {
    sending = false;
  }
  return sent;
}
