// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { readInvoice } from "./invoice-xml";

const key = "5126".padEnd(44, "0");
const xml = (body: string, open = `<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe"><NFe><infNFe Id="NFe${key}">`) =>
  `<?xml version="1.0" encoding="UTF-8"?>${open}
  <ide><nNF>1234</nNF><dhEmi>2026-12-01T23:30:00-04:00</dhEmi></ide>
  <emit><CNPJ>11222333000181</CNPJ><xNome>FORNECEDOR &amp; FILHOS EXEMPLO</xNome></emit>
  <dest><CNPJ>99888777000166</CNPJ><xNome>LOJA EXEMPLO</xNome></dest>${body}
  <total><ICMSTot><vNF>70.30</vNF></ICMSTot></total></infNFe></NFe></nfeProc>`;
const items = `
  <det nItem="1"><prod><cProd>L-1</cProd><cEAN>7890000000000</cEAN><xProd>LÂMINA</xProd><uCom>cx</uCom><qCom>2.0000</qCom><vProd>50.10</vProd><vFrete>5.00</vFrete><vDesc>0.10</vDesc></prod>
    <imposto><ICMS><ICMS10><vICMS>9.99</vICMS><vICMSST>3.20</vICMSST></ICMS10></ICMS><IPI><IPITrib><vIPI>2.10</vIPI></IPITrib></IPI></imposto></det>
  <det nItem="2"><prod><cProd>T-9</cProd><cEAN>SEM GTIN</cEAN><xProd>TUBO</xProd><uCom>M</uCom><qCom>1.5</qCom><vProd>10.00</vProd></prod></det>`;

describe("readInvoice", () => {
  it("reads supplier, items and installments", () => {
    const invoice = readInvoice(xml(`${items}<cobr><fat><nFat>1</nFat></fat><dup><nDup>001</nDup><dVenc>2027-01-10</dVenc><vDup>70.30</vDup></dup></cobr>`));
    expect(invoice).toMatchObject({
      key, number: "1234", issuedOn: "2026-12-01", total: 70.3,
      supplier: { name: "FORNECEDOR & FILHOS EXEMPLO", document: "11222333000181" }, buyer: { document: "99888777000166" },
      installments: [{ dueOn: "2027-01-10", amount: 70.3 }],
    });
    expect(invoice.items[1]).toEqual({ supplierCode: "T-9", barcode: "", description: "TUBO", unit: "M", quantity: 1.5, total: 10 });
  });
  it("adds what is charged on top of the item, but not the tax already inside the price", () => {
    expect(readInvoice(xml(items)).items[0]).toMatchObject({ unit: "CX", barcode: "7890000000000", total: 60.3 });
  });
  it("works without installments", () => {
    expect(readInvoice(xml(items)).installments).toEqual([]);
  });
  it("refuses other files", () => {
    expect(() => readInvoice("<html><body>oi</body></html>")).toThrow();
    expect(() => readInvoice("isto não é xml")).toThrow();
    expect(() => readInvoice(xml(""))).toThrow();
  });
});
