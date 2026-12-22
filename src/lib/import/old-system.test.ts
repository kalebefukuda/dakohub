import { describe, expect, it } from "vitest";
import { addTaxes, readParts } from "./old-system";

const layout: [string, number][] = [
  ["CODIGO", 5], ["REFERENCIA", 18], ["DESCRICAO", 45], ["NOME", 25], ["MEDIDA", 3], ["PRECO", 20],
  ["CUSTOCOMPR", 20], ["QTD_ATUAL", 20], ["QTD_MINIM", 20], ["CF", 13], ["OBS", 254], ["ATIVO", 1],
];

/** Builds a small file in the old system's format, with made-up parts. */
function dbf(records: (Record<string, string> & { deleted?: string })[]) {
  const recordSize = 1 + layout.reduce((sum, [, size]) => sum + size, 0);
  const headerSize = 32 + layout.length * 32 + 1;
  const bytes = new Uint8Array(headerSize + records.length * recordSize).fill(0x20);
  bytes.fill(0, 0, headerSize);
  const view = new DataView(bytes.buffer);
  const write = (text: string, at: number) => [...text].forEach((c, i) => (bytes[at + i] = c.charCodeAt(0)));
  bytes[0] = 3;
  view.setUint32(4, records.length, true);
  view.setUint16(8, headerSize, true);
  view.setUint16(10, recordSize, true);
  layout.forEach(([name, size], i) => {
    write(name, 32 + i * 32);
    bytes[32 + i * 32 + 16] = size;
  });
  bytes[headerSize - 1] = 0x0d;
  records.forEach((record, i) => {
    let at = headerSize + i * recordSize;
    if (record.deleted) bytes[at] = 0x2a;
    at += 1;
    for (const [name, size] of layout) {
      write(record[name] ?? "", at);
      at += size;
    }
  });
  return bytes.buffer;
}

const part = { CODIGO: "00001", DESCRICAO: "LÂMINA", PRECO: "12.5000", CUSTOCOMPR: "0.0000", QTD_ATUAL: "-2.0000", ATIVO: "F" };

describe("readParts", () => {
  it("reads accents, amounts and negative stock", () => {
    expect(readParts(dbf([part]))[0]).toMatchObject({
      code: "00001", name: "LÂMINA", price: 12.5, cost: null, quantity: -2, unit: "UN", active: true,
    });
  });
  it("treats ATIVO = T as inactive", () => {
    expect(readParts(dbf([{ ...part, ATIVO: "T" }]))[0].active).toBe(false);
  });
  it("skips deleted records", () => {
    expect(readParts(dbf([{ ...part, deleted: "yes" }, { ...part, CODIGO: "00002" }])).map((r) => r.code)).toEqual(["00002"]);
  });
  it("refuses other files", () => {
    expect(() => readParts(new TextEncoder().encode("a;b;c").buffer as ArrayBuffer)).toThrow();
  });
});

describe("addTaxes", () => {
  const header = "codigo_ac;codigo_infopoint;certeza;criterio;ncm;trib_icms;cst_icms\n";
  const rows = readParts(dbf([part]));
  it("copies a safe match", () => {
    expect(addTaxes(rows, `${header}00001;9;certo;x;11112222;T;1`)[0]).toMatchObject({ ncm: "11112222", tax_doubtful: false });
  });
  it("marks a match that a person must check", () => {
    expect(addTaxes(rows, `${header}00001;9;conferir;x;11112222;T;1`)[0].tax_doubtful).toBe(true);
  });
  it("never matches by the other system's code", () => {
    expect(addTaxes(rows, `${header}00009;00001;certo;x;11112222;T;1`)[0].ncm).toBeNull();
  });
  it("drops an NCM with the wrong size", () => {
    expect(addTaxes(rows, `${header}00001;9;certo;x;1234;T;1`)[0].ncm).toBeNull();
  });
});
