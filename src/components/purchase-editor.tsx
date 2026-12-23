"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { matchItems, partCost, savePurchase, type MatchedPart } from "@/app/(app)/compras/actions";
import { formatMoney, formatQuantity, hasPrice, parseNumber } from "@/lib/format";
import { readInvoice } from "@/lib/invoice-xml";
import type { PartRow } from "@/lib/parts";
import { addDays, split, unitCost } from "@/lib/purchases";
import { formatDocument, sum, today } from "@/lib/sales";
import { PartPicker } from "./order-builder";
import { Field } from "./ui";

type Line = {
  supplierCode: string; barcode?: string; description: string; unit: string; quantity: string; total: string;
  part: MatchedPart | null; pack: string; stocked: boolean;
};
type Draft = {
  id: string | null; store: number; supplier: string; document: string; key: string; number: string; issuedOn: string;
  /** Empty means the sum of the items. */
  total: string;
  lines: Line[]; installments: { dueOn: string; amount: string }[];
};
type Props = { stores: { id: number; name: string; cnpj: string | null }[]; suppliers: string[]; initial: Draft };

const toText = (value: number) => String(value).replace(".", ",");
const read = (value: string) => parseNumber(value) ?? 0;

export function PurchaseEditor({ stores, suppliers, initial }: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  /** The line waiting for a part, or "new" to add a line. */
  const [picking, setPicking] = useState<number | "new" | null>(initial.lines.length ? null : "new");
  const [notice, setNotice] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  const { lines, installments } = draft;
  const store = stores.find((s) => s.id === draft.store)!;
  function change(values: Partial<Draft>) {
    setMessage("");
    setDraft((d) => ({ ...d, ...values }));
  }
  const changeLine = (index: number, values: Partial<Line>) =>
    change({ lines: lines.map((line, i) => (i === index ? { ...line, ...values } : line)) });

  const itemsTotal = sum(lines.map((l) => read(l.total)));
  const total = draft.total.trim() ? read(draft.total) : itemsTotal;
  const planned = sum(installments.map((i) => read(i.amount)));
  const missing = lines.filter((l) => l.stocked && !l.part).length;

  function openFile(file: File | undefined) {
    if (!file) return;
    setMessage("");
    setNotice("");
    startTransition(async () => {
      let invoice;
      try {
        invoice = readInvoice(await file.text());
      } catch {
        return setMessage("Este arquivo não é o XML de uma nota de compra. Peça o XML para o fornecedor.");
      }
      let matches: Awaited<ReturnType<typeof matchItems>> = [];
      try {
        matches = await matchItems(invoice.supplier.document, invoice.items);
      } catch {
        return setMessage("Não deu para ler agora. Confira a internet e escolha o arquivo de novo.");
      }
      const buyer = stores.find((s) => s.cnpj?.replace(/\W/g, "") === invoice.buyer.document);
      const known = matches.filter(Boolean).length;
      setNotice(
        `Nota emitida para ${invoice.buyer.name} (${formatDocument(invoice.buyer.document)}). ` +
        (buyer ? "" : "Confira se a loja está certa. ") +
        (known ? `${known} de ${invoice.items.length} itens já foram reconhecidos.` : "Diga qual é a peça de cada item. Na próxima nota deste fornecedor, o sistema lembra."),
      );
      setPicking(null);
      change({
        store: buyer?.id ?? draft.store,
        supplier: invoice.supplier.name, document: formatDocument(invoice.supplier.document),
        key: invoice.key, number: invoice.number, issuedOn: invoice.issuedOn, total: toText(invoice.total),
        lines: invoice.items.map((item, index) => ({
          supplierCode: item.supplierCode, barcode: item.barcode, description: item.description, unit: item.unit,
          quantity: toText(item.quantity), total: toText(item.total), stocked: true,
          part: matches[index]?.part ?? null, pack: toText(matches[index]?.pack ?? 1),
        })),
        installments: invoice.installments.map((i) => ({ dueOn: i.dueOn, amount: toText(i.amount) })),
      });
    });
  }

  function pick(row: PartRow) {
    const part: MatchedPart = { id: row.id, code: row.code, name: row.name, unit: row.unit, price: row.price, cost: null };
    if (picking === "new") {
      change({ lines: [...lines, { supplierCode: "", description: row.name, unit: row.unit, quantity: "1", total: "", part, pack: "1", stocked: true }] });
    } else if (picking !== null) {
      changeLine(picking, { part });
      setPicking(null);
    }
    // The cost arrives later and is only shown for comparison.
    partCost(row.id).then(
      (cost) => setDraft((d) => ({ ...d, lines: d.lines.map((l) => (l.part?.id === row.id ? { ...l, part: { ...l.part, cost } } : l)) })),
      () => {},
    );
  }

  /** Changing how many there are splits the total again. The amounts can be corrected after. */
  function setPlan(dates: string[]) {
    const amounts = dates.length ? split(total, dates.length) : [];
    change({ installments: dates.map((dueOn, i) => ({ dueOn, amount: toText(amounts[i]) })) });
  }

  function save(receive: boolean) {
    const wrong = lines.find((l) => read(l.quantity) <= 0 || !l.total.trim() || parseNumber(l.total) === null || read(l.pack) <= 0);
    if (wrong) return setMessage(`Confira a quantidade e o valor de ${wrong.description}.`);
    if (draft.total.trim() && parseNumber(draft.total) === null) return setMessage("Confira o total da nota. Exemplo: 250,00.");
    setMessage("");
    startTransition(async () => {
      try {
        const result = await savePurchase({
          id: draft.id, store: draft.store, supplier: draft.supplier, document: draft.document,
          key: draft.key, number: draft.number, issuedOn: draft.issuedOn, total,
          items: lines.map((l) => ({
            supplier_code: l.supplierCode, description: l.description, unit: l.unit, quantity: read(l.quantity), total: read(l.total),
            part_id: l.part?.id ?? null, pack: read(l.pack), stocked: l.stocked,
          })),
          installments: installments.map((i) => ({ due_on: i.dueOn, amount: read(i.amount) })),
        }, receive);
        change({ id: result.id });
        if (result.message) return setMessage(result.message);
        setNotice(receive ? "" : "Salva. Ela fica em Para conferir.");
        router.push(`/compras/${result.id}`);
      } catch {
        setMessage("Sem conexão. Confira a internet e tente de novo.");
      }
    });
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="grid gap-5">
        {!initial.id && (
          <div className="card p-5">
            <Field label="Arquivo XML da nota (opcional)" hint="O fornecedor manda por e-mail junto com o PDF. Ele preenche tudo abaixo.">
              <input className="field py-2.5" type="file" accept=".xml,text/xml" disabled={pending} onChange={(e) => openFile(e.target.files?.[0])} />
            </Field>
          </div>
        )}
        {notice && <p role="status" className="rounded-[10px] bg-accent-soft px-4 py-3">{notice}</p>}

        <section>
          <h2 className="mb-3 section-title">Itens</h2>
          {lines.length > 0 && (
            <ul className="card divide-y divide-line">
              {lines.map((line, index) => {
                const units = read(line.quantity) * read(line.pack);
                const cost = unitCost({ quantity: read(line.quantity), pack: read(line.pack), total: read(line.total) }, lines.map((l) => read(l.total)), total);
                const { part } = line;
                const otherUnit = part && line.unit !== part.unit.toUpperCase();
                return (
                  <li key={index} className="p-4 md:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 [overflow-wrap:anywhere]">
                        {!line.stocked ? <p className="font-medium">{line.description}</p>
                          : part ? <p className="font-medium">{part.name} <span className="font-normal text-muted">{part.code}</span></p>
                          : <p className="font-medium text-danger">Qual é a peça?</p>}
                        {line.stocked && line.description !== part?.name && (
                          <p className="text-sm text-muted">Na nota: {line.description}{line.supplierCode && ` (${line.supplierCode})`}</p>
                        )}
                      </div>
                      <button
                        aria-label={`Tirar ${line.description}`}
                        className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-[10px] text-muted hover:text-danger"
                        onClick={() => { setPicking(null); change({ lines: lines.filter((_, i) => i !== index) }); }}
                      >
                        <Trash2 size={18} strokeWidth={1.8} aria-hidden />
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-end gap-3">
                      <label className="grid gap-1 text-sm text-muted">
                        Quantidade ({line.unit})
                        <input className="field w-28 text-ink" inputMode="decimal" value={line.quantity} onChange={(e) => changeLine(index, { quantity: e.target.value })} />
                      </label>
                      <label className="grid gap-1 text-sm text-muted">
                        Valor total (R$)
                        <input className="field w-32 text-ink" inputMode="decimal" value={line.total} onChange={(e) => changeLine(index, { total: e.target.value })} />
                      </label>
                      {line.stocked && part && (
                        <label className="grid gap-1 text-sm text-muted">
                          {part.unit} em cada {line.unit === part.unit.toUpperCase() ? "item" : line.unit}
                          <input className="field w-28 text-ink" inputMode="decimal" value={line.pack} onChange={(e) => changeLine(index, { pack: e.target.value })} />
                        </label>
                      )}
                    </div>

                    {line.stocked && part && units > 0 && (
                      <p className="mt-3 text-sm">
                        Entram <strong>{formatQuantity(units)} {part.unit}</strong>
                        {cost !== null && <>, custo de <strong>{formatMoney(cost)}</strong> cada</>}
                        {part.cost !== null && <span className="text-muted"> (antes {formatMoney(part.cost)})</span>}
                      </p>
                    )}
                    {line.stocked && otherUnit && read(line.pack) === 1 && (
                      <p className="mt-2 rounded-[10px] bg-warning-soft px-3 py-2 text-sm text-warning">
                        A nota conta por {line.unit} e a loja vende por {part.unit}. Confira quantos {part.unit} vêm em cada {line.unit}.
                      </p>
                    )}
                    {line.stocked && cost !== null && part && hasPrice(part.price) && cost >= part.price && (
                      <p className="mt-2 rounded-[10px] bg-danger-soft px-3 py-2 text-sm text-danger">
                        O custo ficou igual ou maior que o preço de venda, {formatMoney(part.price)}. Confira a quantidade ou mude o preço da peça.
                      </p>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-x-5">
                      {line.stocked && (
                        <button className="min-h-11 text-sm font-medium text-accent md:min-h-9" onClick={() => setPicking(picking === index ? null : index)}>
                          {picking === index ? "Fechar a busca" : part ? "Trocar a peça" : "Escolher a peça"}
                        </button>
                      )}
                      {line.stocked && !part && (
                        <a
                          className="inline-flex min-h-11 items-center text-sm font-medium text-accent md:min-h-9" target="_blank"
                          href={`/pecas/nova?${new URLSearchParams({ nome: line.description, barras: line.barcode ?? "" })}`}
                        >
                          Cadastrar peça nova
                        </a>
                      )}
                      <label className="flex min-h-11 items-center gap-2 text-sm text-muted md:min-h-9">
                        <input type="checkbox" className="size-4 accent-accent" checked={!line.stocked} onChange={(e) => { setPicking(null); changeLine(index, { stocked: !e.target.checked }); }} />
                        Não é para vender
                      </label>
                    </div>
                    {picking === index && <div className="mt-2"><PartPicker store={store} stores={stores} onPick={pick} /></div>}
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-4">
            {picking === "new" ? <PartPicker store={store} stores={stores} onPick={pick} /> : (
              <button className="btn btn-quiet" onClick={() => setPicking("new")}><Plus size={18} aria-hidden /> Adicionar item</button>
            )}
          </div>
        </section>
      </div>

      <section className="card grid grid-cols-[minmax(0,1fr)] gap-5 p-5" aria-label="Dados da compra">
        <Field label="Loja que recebe">
          <select className="field" value={draft.store} onChange={(e) => change({ store: Number(e.target.value) })}>
            {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Fornecedor">
          <input className="field" list="suppliers" autoComplete="off" value={draft.supplier} onChange={(e) => change({ supplier: e.target.value })} />
        </Field>
        <datalist id="suppliers">{suppliers.map((name) => <option key={name} value={name} />)}</datalist>
        <Field label="CNPJ (opcional)">
          <input className="field" autoComplete="off" value={draft.document} onChange={(e) => change({ document: e.target.value })} />
        </Field>
        <div className="grid gap-x-3 gap-y-5 min-[420px]:grid-cols-2">
          <Field label="Nota número"><input className="field" autoComplete="off" value={draft.number} onChange={(e) => change({ number: e.target.value })} /></Field>
          <Field label="Data da nota"><input className="field" type="date" value={draft.issuedOn} onChange={(e) => change({ issuedOn: e.target.value })} /></Field>
        </div>
        <Field label="Total da nota (R$)" hint="Com frete e desconto. Em branco, vale a soma dos itens.">
          <input className="field" inputMode="decimal" autoComplete="off" placeholder={toText(itemsTotal)} value={draft.total} onChange={(e) => change({ total: e.target.value })} />
        </Field>

        <div className="border-t border-line pt-4">
          <h2 className="font-semibold">Como vai pagar</h2>
          {installments.length === 0 ? (
            <p className="mt-1 text-sm text-muted">Sem parcela, nenhuma conta a pagar é criada.</p>
          ) : (
            <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2">
              {installments.map((item, index) => {
                const set = (values: Partial<typeof item>) => change({ installments: installments.map((i, at) => (at === index ? { ...i, ...values } : i)) });
                return (
                  <li key={index} className="flex items-center gap-2">
                    <input className="field min-w-0 flex-1" type="date" aria-label={`Vencimento da parcela ${index + 1}`} value={item.dueOn} onChange={(e) => set({ dueOn: e.target.value })} />
                    <input className="field w-20 sm:w-24" inputMode="decimal" aria-label={`Valor da parcela ${index + 1}`} value={item.amount} onChange={(e) => set({ amount: e.target.value })} />
                    <button
                      aria-label={`Tirar parcela ${index + 1}`} className="-mr-2 grid size-11 shrink-0 place-items-center text-muted hover:text-danger"
                      onClick={() => setPlan(installments.filter((_, at) => at !== index).map((i) => i.dueOn))}
                    >
                      <Trash2 size={18} strokeWidth={1.8} aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <button
            className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-accent disabled:opacity-50" disabled={total <= 0}
            onClick={() => setPlan([...installments.map((i) => i.dueOn), addDays(installments.at(-1)?.dueOn || today(), 30)])}
          >
            <Plus size={16} aria-hidden /> Adicionar parcela
          </button>
          {installments.length > 0 && planned !== total && (
            <p className="text-sm text-danger">
              As parcelas somam {formatMoney(planned)}. {planned < total ? `Faltam ${formatMoney(sum([total, -planned]))}.` : `Sobram ${formatMoney(sum([planned, -total]))}.`}
            </p>
          )}
        </div>

        <p className="flex items-baseline justify-between border-t border-line pt-4">
          <span className="text-muted">Total</span>
          <span className="text-2xl font-bold tracking-[-0.03em] tabular-nums">{formatMoney(total)}</span>
        </p>
        {missing > 0 && <p className="text-sm text-muted">{missing === 1 ? "Falta escolher a peça de 1 item." : `Falta escolher a peça de ${missing} itens.`}</p>}
        <div className="grid gap-2">
          <button className="btn btn-primary w-full" onClick={() => save(true)} disabled={pending || !lines.length}>{pending ? "Salvando…" : "Dar entrada no estoque"}</button>
          <button className="btn btn-quiet w-full" onClick={() => save(false)} disabled={pending || !lines.length}>Salvar e conferir depois</button>
        </div>
        <p role="alert" className="text-sm text-danger empty:hidden">{message}</p>
      </section>
    </div>
  );
}
