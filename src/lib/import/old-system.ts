import { readDbf } from "./dbf";

export type ImportRow = {
  code: string;
  name: string;
  group_name: string | null;
  manufacturer_code: string | null;
  barcode: string | null;
  unit: string;
  price: number | null;
  cost: number | null;
  quantity: number;
  minimum: number;
  notes: string | null;
  active: boolean;
  ncm: string | null;
  icms_treatment: string | null;
  icms_code: string | null;
  tax_doubtful: boolean;
};

const orNull = (value: string | undefined) => value || null;
const amount = (value: string | undefined) => {
  const number = Number(value);
  return value && Number.isFinite(number) ? number : null;
};
const units: Record<string, string> = { "": "UN", "0": "UN", UM: "UN" };

/** ESTOQUE.DBF. Traps: ATIVO = "T" means inactive, NOME is the group and CF is the maker's code. */
export function readParts(buffer: ArrayBuffer): ImportRow[] {
  const records = readDbf(buffer);
  if (!records.length || !("QTD_ATUAL" in records[0]) || !("DESCRICAO" in records[0])) {
    throw new Error("not a parts file");
  }
  return records
    .filter((r) => r.CODIGO && r.DESCRICAO)
    .map((r) => {
      const unit = r.MEDIDA.toUpperCase();
      const price = amount(r.PRECO);
      const cost = amount(r.CUSTOCOMPR);
      return {
        code: r.CODIGO,
        name: r.DESCRICAO,
        group_name: orNull(r.NOME),
        manufacturer_code: orNull(r.CF),
        barcode: orNull(r.REFERENCIA),
        unit: units[unit] ?? unit,
        price: price !== null && price > 0 ? price : null,
        cost: cost !== null && cost > 0 ? cost : null,
        quantity: amount(r.QTD_ATUAL) ?? 0,
        minimum: Math.max(amount(r.QTD_MINIM) ?? 0, 0),
        notes: orNull(r.OBS),
        active: r.ATIVO !== "T",
        ncm: null,
        icms_treatment: null,
        icms_code: null,
        tax_doubtful: false,
      };
    });
}

/**
 * Adds tax data from the match file. The two old systems number parts differently,
 * so only this file, never the code alone, says which part is which.
 */
export function addTaxes(rows: ImportRow[], csv: string): ImportRow[] {
  const [header, ...lines] = csv.replace(/^\uFEFF/, "").trim().split(/\r?\n/).map((line) => line.split(";"));
  const column = Object.fromEntries(header.map((name, index) => [name, index]));
  for (const name of ["codigo_ac", "certeza", "ncm", "trib_icms", "cst_icms"]) {
    if (!(name in column)) throw new Error("not a match file");
  }
  const byCode = new Map(lines.map((line) => [line[column.codigo_ac], line]));
  return rows.map((row) => {
    const match = byCode.get(row.code);
    const certainty = match?.[column.certeza];
    if (!match || (certainty !== "certo" && certainty !== "conferir")) return row;
    const ncm = match[column.ncm];
    return {
      ...row,
      ncm: /^\d{8}$/.test(ncm) ? ncm : null,
      icms_treatment: orNull(match[column.trib_icms]),
      icms_code: orNull(match[column.cst_icms]),
      tax_doubtful: certainty === "conferir",
    };
  });
}
