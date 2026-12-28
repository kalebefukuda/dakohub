import type { Database } from "./supabase/types";

export type TaxStatus = Database["public"]["Enums"]["tax_status"];

export function taxState(ncm: string | null, status: TaxStatus): { label: string; tone: "danger" | "warning" | "accent" | "success" } {
  if (!ncm) return { label: "Falta o NCM", tone: "danger" };
  if (status === "doubtful") return { label: "Pode ser de outra peça", tone: "warning" };
  if (status === "unreviewed") return { label: "Falta o contador conferir", tone: "accent" };
  return { label: "Conferido", tone: "success" };
}

export const formatNcm = (ncm: string) => ncm.replace(/^(....)(..)(..)$/, "$1.$2.$3");

/** The database keeps the search text this way: lowercase and without accents. */
export const normalize = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export type SheetRow = { code: string; name: string; ncm: string };
const COLUMNS = { code: "Código", name: "Nome", ncm: "NCM certo" };

const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
/** Opens in Excel: semicolons, and a mark so accents are read right. The last column goes empty, for accounting to fill in. */
export function writeSheet(rows: { code: string; name: string; group: string; ncm: string; state: string }[]) {
  const lines = rows.map((r) => [r.code, r.name, r.group, r.ncm, r.state, ""]);
  return `\uFEFF${[[COLUMNS.code, COLUMNS.name, "Grupo", "NCM no sistema", "Situação", COLUMNS.ncm], ...lines].map((line) => line.map(quote).join(";")).join("\r\n")}\r\n`;
}

function parseCsv(text: string): string[][] {
  const separator = (text.split(/\r?\n/, 1)[0].match(/;/g)?.length ?? 0) > 0 ? ";" : ",";
  const rows: string[][] = [[]];
  let value = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') value += c;
      else if (text[i + 1] === '"') value += text[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === separator || c === "\n") {
      rows.at(-1)!.push(value.trim());
      value = "";
      if (c === "\n") rows.push([]);
    } else value += c;
  }
  rows.at(-1)!.push(value.trim());
  return rows;
}

/** Reads the spreadsheet back. Lines that accounting left empty are skipped. */
export function readSheet(bytes: ArrayBuffer): SheetRow[] {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // Excel in Portuguese may save the file this way.
    text = new TextDecoder("windows-1252").decode(bytes);
  }
  const [header, ...lines] = parseCsv(text.replace(/^\uFEFF/, ""));
  const at = (name: string) => header.findIndex((h) => normalize(h) === normalize(name));
  const [code, name, ncm] = [at(COLUMNS.code), at(COLUMNS.name), at(COLUMNS.ncm)];
  if (code < 0 || name < 0 || ncm < 0) throw new Error("not our spreadsheet");
  return lines.filter((l) => l[ncm]).map((l) => ({ code: l[code], name: l[name], ncm: l[ncm] }));
}
