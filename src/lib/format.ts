const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const quantity = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });
const dateTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Cuiaba",
});

/** The old system used R$ 0,01 to R$ 0,10 as "no price yet". */
export const hasPrice = (value: number | null): value is number => value !== null && value > 0.1;
export const formatMoney = (value: number) => money.format(value);
export const formatPrice = (value: number | null) => (hasPrice(value) ? money.format(value) : "Sem preço");
export const formatQuantity = (value: number) => quantity.format(value);
export const formatDateTime = (value: string) => dateTime.format(new Date(value));

/** Without accents or capitals, to compare what people type. */
export const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Reads what people type: "1.234,56", "12,5" or "12.5". Returns null when it is not a number. */
export function parseNumber(input: unknown): number | null {
  const text = String(input ?? "").replace(/R\$|\s/g, "");
  if (!/^-?[\d.,]+$/.test(text)) return null;
  let plain = text;
  if (text.includes(",")) plain = text.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(text)) plain = text.replace(/\./g, "");
  const value = Number(plain);
  return Number.isFinite(value) ? value : null;
}
