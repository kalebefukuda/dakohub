import { sum } from "./sales";

export type InvoiceItem = { supplierCode: string; barcode: string; description: string; unit: string; quantity: number; total: number };
export type Invoice = {
  key: string; number: string; issuedOn: string; total: number;
  supplier: { name: string; document: string };
  /** Who the invoice was issued to: it must be one of the stores. */
  buyer: { name: string; document: string };
  items: InvoiceItem[];
  installments: { dueOn: string; amount: number }[];
};

/** Reads the XML of a product invoice (NF-e). Only what a purchase needs: no tax data is kept. */
export function readInvoice(xml: string): Invoice {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const info = doc.getElementsByTagNameNS("*", "infNFe")[0];
  if (!info) throw new Error("not an invoice");

  const find = (parent: Element | undefined, name: string) => parent?.getElementsByTagNameNS("*", name)[0];
  const text = (parent: Element | undefined, name: string) => find(parent, name)?.textContent?.trim() ?? "";
  const number = (parent: Element | undefined, name: string) => Number(text(parent, name)) || 0;
  const person = (parent: Element | undefined) => ({ name: text(parent, "xNome"), document: text(parent, "CNPJ") || text(parent, "CPF") });
  const all = (parent: Element, name: string) => [...parent.getElementsByTagNameNS("*", name)];

  const ide = find(info, "ide");
  const invoice: Invoice = {
    key: (info.getAttribute("Id") ?? "").replace(/^NFe/, ""),
    number: text(ide, "nNF"),
    issuedOn: (text(ide, "dhEmi") || text(ide, "dEmi")).slice(0, 10),
    total: number(find(info, "ICMSTot"), "vNF"),
    supplier: person(find(info, "emit")),
    buyer: person(find(info, "dest")),
    items: all(info, "det").map((det) => {
      const product = find(det, "prod");
      const barcode = text(product, "cEAN");
      return {
        supplierCode: text(product, "cProd"),
        barcode: /^\d+$/.test(barcode) ? barcode : "",
        description: text(product, "xProd"),
        unit: text(product, "uCom").toUpperCase(),
        quantity: number(product, "qCom"),
        // What this item really costs, with its own freight, discount and the taxes charged on top.
        total: sum([
          number(product, "vProd"), -number(product, "vDesc"), number(product, "vFrete"), number(product, "vSeg"), number(product, "vOutro"),
          number(find(det, "IPI"), "vIPI"), number(find(det, "ICMS"), "vICMSST"), number(find(det, "ICMS"), "vFCPST"),
        ]),
      };
    }),
    installments: all(info, "dup")
      .map((dup) => ({ dueOn: text(dup, "dVenc"), amount: number(dup, "vDup") }))
      .filter((i) => i.dueOn && i.amount > 0),
  };
  if (!/^[0-9A-Z]{44}$/.test(invoice.key) || !invoice.supplier.name || !invoice.items.length) throw new Error("incomplete invoice");
  return invoice;
}
