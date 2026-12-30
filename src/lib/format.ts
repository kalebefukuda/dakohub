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

/** First and last name, in two letters. */
export function initials(name: string) {
  const words = name.trim().split(/\s+/);
  return `${words[0]?.[0] ?? ""}${words.length > 1 ? words[words.length - 1][0] : ""}`.toUpperCase();
}

/** Without accents or capitals, to compare what people type. */
export const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Short words that are not brands or codes, already without accents. */
const words = new Set("aba aco aro aut biv cav con cx dir esq ext fim fio gas inf inj int ita kit lav liq mad maq med min mod new pao par pas pc pe peq plq po pop por pot rep sub sup taq te top".split(" "));
const joining = new Set("com da das de do dos e em na no para por sem".split(" "));

/** The old system wrote the names in capitals. Only for the eyes: codes, brands and sizes stay as they are, and so does the register. */
export function partName(name: string) {
  if (/\p{Ll}/u.test(name)) return name;
  return name.replace(/[\p{L}\d]+/gu, (word, at: number) => {
    const plain = normalize(word);
    if (at > 0 && (joining.has(plain) || (/^[pcs]$/.test(plain) && name[at + 1] === "/"))) return word.toLowerCase();
    if (/\d/.test(word) || !/[aeiou]/.test(plain) || (word.length <= 3 && !words.has(plain) && !joining.has(plain))) return word;
    return word[0] + word.slice(1).toLowerCase();
  });
}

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
