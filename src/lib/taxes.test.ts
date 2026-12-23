import { describe, expect, it } from "vitest";
import { formatNcm, normalize, readSheet, taxState, writeSheet } from "./taxes";

const bytes = (text: string) => new TextEncoder().encode(text).buffer as ArrayBuffer;
const sheet = writeSheet([
  { code: "00102", name: 'LÂMINA 1/2"; AÇO', group: "", ncm: "11112222", state: "Conferido" },
  { code: "00103", name: "BORRACHA", group: "PANELAS", ncm: "", state: "Falta o NCM" },
]);

describe("tax spreadsheet", () => {
  it("comes back the same after accounting fills it in", () => {
    const filled = sheet.replace(/""\r\n$/, '"3333.44.44"\r\n').replace('"Conferido";""', '"Conferido";"11112222"');
    expect(readSheet(bytes(filled))).toEqual([
      { code: "00102", name: 'LÂMINA 1/2"; AÇO', ncm: "11112222" }, { code: "00103", name: "BORRACHA", ncm: "3333.44.44" },
    ]);
  });
  it("skips empty lines", () => expect(readSheet(bytes(sheet))).toEqual([]));
  it("reads what Excel saves, with commas or the old encoding", () => {
    expect(readSheet(bytes("Código,Nome,NCM certo\n102,CABO,11112222\n"))).toEqual([{ code: "102", name: "CABO", ncm: "11112222" }]);
    const old = Uint8Array.from("Código;Nome;NCM certo\r\n1;PEÇA;11112222", (c) => c.charCodeAt(0));
    expect(readSheet(old.buffer as ArrayBuffer)[0].name).toBe("PEÇA");
  });
  it("refuses other files", () => expect(() => readSheet(bytes("a;b\n1;2"))).toThrow());
});

it("says what is missing", () => {
  expect(taxState(null, "reviewed").tone).toBe("danger");
  expect(taxState("11112222", "doubtful").tone).toBe("warning");
  expect(formatNcm("11112222")).toBe("1111.22.22");
  expect(normalize("LÂMINA Aço")).toBe("lamina aco");
});
