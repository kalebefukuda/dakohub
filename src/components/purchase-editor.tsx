"use client";

import { ArrowLeft, ArrowRight, PackagePlus, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { matchItems, partCost, savePurchase, type MatchedPart } from "@/app/(app)/compras/actions";
import { formatMoney, formatQuantity, hasPrice, parseNumber, partName } from "@/lib/format";
import { readInvoice } from "@/lib/invoice-xml";
import type { PartRow } from "@/lib/parts";
import { addDays, split, unitCost } from "@/lib/purchases";
import { formatDocument, sum, today } from "@/lib/sales";
import { FileDrop } from "./file-drop";
import { PickPart } from "./pick-part";
import { toast } from "./toaster";
import { Choices, Empty, Field, Notice, Steps } from "./ui";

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
  // A saved one already has the invoice data, so it opens where the work stopped.
  const [step, setStep] = useState(initial.id ? 1 : 0);
  /** What the file said, one text for each of the first two steps. */
  const [notices, setNotices] = useState<string[]>([]);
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

  const wrong = () => lines.find((l) => read(l.quantity) <= 0 || !l.total.trim() || parseNumber(l.total) === null || read(l.pack) <= 0);

  function openFile(file: File) {
    setMessage("");
    setNotices([]);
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
      setNotices([
        `Nota emitida para ${invoice.buyer.name} (${formatDocument(invoice.buyer.document)}).${buyer ? "" : " Confira se a loja está certa."}`,
        known ? `${known} de ${invoice.items.length} itens já foram reconhecidos.` : "Diga qual é a peça de cada item. Na próxima nota deste fornecedor, o sistema lembra.",
      ]);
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

  /** Without a line, adds a new one. */
  function pick(row: PartRow, index: number | null) {
    const part: MatchedPart = { id: row.id, code: row.code, name: row.name, unit: row.unit, price: row.price, cost: null };
    if (index === null) {
      change({ lines: [...lines, { supplierCode: "", description: row.name, unit: row.unit, quantity: "1", total: "", part, pack: "1", stocked: true }] });
    } else changeLine(index, { part });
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
    if (wrong()) return setMessage(`Confira a quantidade e o valor de ${wrong()!.description}.`);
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
        toast(receive ? "Compra lançada. As peças entraram no estoque." : "Compra salva. Ela fica em Para conferir.");
        router.push(`/compras/${result.id}`);
      } catch {
        setMessage("Sem conexão. Confira a internet e tente de novo.");
      }
    });
  }

  const steps = ["Nota", "Itens", "Pagamento"];
  function go(to: number) {
    if (to > 0 && !draft.supplier.trim()) return setMessage("Escreva o nome do fornecedor.");
    if (to > 1 && !lines.length) return setMessage("Coloque pelo menos um item.");
    if (to > 1 && wrong()) return setMessage(`Confira a quantidade e o valor de ${wrong()!.description}.`);
    setMessage("");
    setStep(to);
    window.scrollTo({ top: 0 });
  }

  return (
    <section className="card overflow-clip" aria-label="Dados da compra">
      <div className="border-b border-line px-2 py-5 md:px-16"><Steps label="Etapas da compra" steps={steps} current={step} /></div>
      {notices[step] && <div className="px-4 pt-4 md:px-6 md:pt-6"><Notice role="status">{notices[step]}</Notice></div>}

      {step === 0 && (
        <div className="grid gap-6 p-4 md:p-6">
          {!initial.id && (
            <>
              <FileDrop
                label="Tenho o arquivo XML da nota" hint="Clique para escolher ou solte aqui. O fornecedor manda por e-mail, junto com o PDF."
                accept=".xml,text/xml" disabled={pending} onFile={openFile}
              />
              <p className="flex items-center gap-4 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{draft.key ? "confira os dados" : "ou preencha você mesmo"}</p>
            </>
          )}
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="Fornecedor">
              <input className="field" list="suppliers" autoComplete="off" value={draft.supplier} onChange={(e) => change({ supplier: e.target.value })} />
            </Field>
            <datalist id="suppliers">{suppliers.map((name) => <option key={name} value={name} />)}</datalist>
            <Field label="CNPJ (opcional)">
              <input className="field" autoComplete="off" value={draft.document} onChange={(e) => change({ document: e.target.value })} />
            </Field>
            <Field label="Número da nota (opcional)"><input className="field" autoComplete="off" value={draft.number} onChange={(e) => change({ number: e.target.value })} /></Field>
            <Field label="Data da nota (opcional)"><input className="field" type="date" value={draft.issuedOn} onChange={(e) => change({ issuedOn: e.target.value })} /></Field>
          </div>
          <Choices
            label="Qual loja vai receber?" name="store" value={String(draft.store)} onChange={(value) => change({ store: Number(value) })}
            options={stores.map((s) => ({ value: String(s.id), label: s.name }))}
          />
        </div>
      )}

      {step === 1 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-6">
            <div>
              <h2 className="section-title">O que chegou</h2>
              <p className="text-sm text-muted">{lines.length === 0 ? "Coloque cada peça da nota." : missing > 0 ? `Falta dizer qual é a peça de ${missing === 1 ? "1 item" : `${missing} itens`}.` : "Confira as quantidades e os valores."}</p>
            </div>
            {lines.length > 0 && <PickPart trigger={<><Plus size={18} aria-hidden /> Adicionar item</>} title="Adicionar item" store={store} stores={stores} onPick={(row) => pick(row, null)} />}
          </div>
          {lines.length === 0 ? (
            <div className="border-t border-line">
              <Empty
                icon={<PackagePlus size={22} strokeWidth={1.8} aria-hidden />} title="Nenhum item ainda"
                action={<PickPart className="btn btn-primary" trigger={<><Plus size={18} aria-hidden /> Adicionar item</>} title="Adicionar item" store={store} stores={stores} onPick={(row) => pick(row, null)} />}
              >
                Busque a peça e diga quantas vieram e quanto custou.
              </Empty>
            </div>
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {lines.map((line, index) => {
                const units = read(line.quantity) * read(line.pack);
                const cost = unitCost({ quantity: read(line.quantity), pack: read(line.pack), total: read(line.total) }, lines.map((l) => read(l.total)), total);
                const { part } = line;
                const otherUnit = part && line.unit !== part.unit.toUpperCase();
                return (
                  <li key={index} className={`px-4 py-4 md:px-6 ${line.stocked && !part ? "bg-warning-soft/40" : ""}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 [overflow-wrap:anywhere]">
                        <p className="font-medium">{line.stocked && part ? partName(part.name) : line.description}{line.stocked && part && <span className="ml-2 font-normal text-muted">{part.code}</span>}</p>
                        {line.stocked && part && line.description !== part.name && (
                          <p className="text-sm text-muted">Na nota: {line.description}{line.supplierCode && ` (${line.supplierCode})`}</p>
                        )}
                        {!line.stocked && <p className="text-sm text-muted">Não vai para o estoque</p>}
                      </div>
                      <button
                        type="button" aria-label={`Tirar ${line.description}`}
                        className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-[10px] text-muted hover:bg-danger-soft hover:text-danger"
                        onClick={() => change({ lines: lines.filter((_, i) => i !== index) })}
                      >
                        <Trash2 size={18} strokeWidth={1.8} aria-hidden />
                      </button>
                    </div>

                    {line.stocked && !part && (
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <PickPart
                          className="btn btn-primary btn-small" trigger="Escolher a peça da loja" title="Qual é esta peça na loja?" hint={`Na nota: ${line.description}`}
                          store={store} stores={stores} onPick={(row) => pick(row, index)}
                        />
                        <a
                          className="btn btn-quiet btn-small" target="_blank"
                          href={`/pecas/nova?${new URLSearchParams({ nome: line.description, barras: line.barcode ?? "" })}`}
                        >
                          Cadastrar peça nova
                        </a>
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap items-end gap-3">
                      <label className="grid gap-1 text-[13px] text-muted">
                        Quantidade ({line.unit})
                        <input className="field w-28 text-ink" inputMode="decimal" value={line.quantity} onChange={(e) => changeLine(index, { quantity: e.target.value })} />
                      </label>
                      <label className="grid gap-1 text-[13px] text-muted">
                        Valor total (R$)
                        <input className="field w-32 text-ink" inputMode="decimal" value={line.total} placeholder="0,00" onChange={(e) => changeLine(index, { total: e.target.value })} />
                      </label>
                      {line.stocked && part && (
                        <label className="grid gap-1 text-[13px] text-muted">
                          {part.unit} em cada {line.unit === part.unit.toUpperCase() ? "item" : line.unit}
                          <input className="field w-28 text-ink" inputMode="decimal" value={line.pack} onChange={(e) => changeLine(index, { pack: e.target.value })} />
                        </label>
                      )}
                      {line.stocked && part && units > 0 && (
                        <p className="min-w-52 flex-1 pb-2 text-sm md:text-right">
                          Entram <strong>{formatQuantity(units)} {part.unit}</strong>
                          {cost !== null && <>, custo de <strong>{formatMoney(cost)}</strong> cada</>}
                          {part.cost !== null && <span className="text-muted"> (antes {formatMoney(part.cost)})</span>}
                        </p>
                      )}
                    </div>

                    {line.stocked && otherUnit && read(line.pack) === 1 && (
                      <p className="mt-3 rounded-[10px] bg-warning-soft px-3 py-2 text-sm text-warning">
                        A nota conta por {line.unit} e a loja vende por {part.unit}. Confira quantos {part.unit} vêm em cada {line.unit}.
                      </p>
                    )}
                    {line.stocked && cost !== null && part && hasPrice(part.price) && cost >= part.price && (
                      <p className="mt-3 rounded-[10px] bg-danger-soft px-3 py-2 text-sm text-danger">
                        O custo ficou igual ou maior que o preço de venda, {formatMoney(part.price)}. Confira a quantidade ou mude o preço da peça.
                      </p>
                    )}

                    <div className="mt-1 flex flex-wrap items-center gap-x-5">
                      {line.stocked && part && (
                        <PickPart
                          className="min-h-11 text-sm font-medium text-accent hover:underline md:min-h-9" trigger="Trocar a peça" title="Trocar a peça"
                          store={store} stores={stores} onPick={(row) => pick(row, index)}
                        />
                      )}
                      <label className="flex min-h-11 items-center gap-2 text-sm text-muted md:min-h-9">
                        <input type="checkbox" className="size-4 accent-accent" checked={!line.stocked} onChange={(e) => changeLine(index, { stocked: !e.target.checked })} />
                        Não é para vender
                      </label>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {step === 2 && (
        <div className="grid items-start gap-6 p-4 md:p-6 lg:grid-cols-2 lg:gap-10">
          <div className="grid gap-6">
            <Field label="Total da nota (R$)" hint="Com frete e desconto. Em branco, vale a soma dos itens.">
              <input className="field max-w-48" inputMode="decimal" autoComplete="off" placeholder={toText(itemsTotal)} value={draft.total} onChange={(e) => change({ total: e.target.value })} />
            </Field>
            <div>
              <h2 className="text-sm font-medium">Parcelas para pagar</h2>
              <p className="text-[13px] text-muted">{installments.length ? "Cada uma vira uma conta a pagar, com aviso antes de vencer." : "Já pagou? Deixe sem parcela: nenhuma conta é criada."}</p>
              {installments.length > 0 && (
                <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2">
                  {installments.map((item, index) => {
                    const set = (values: Partial<typeof item>) => change({ installments: installments.map((i, at) => (at === index ? { ...i, ...values } : i)) });
                    return (
                      <li key={index} className="flex items-center gap-2">
                        <input className="field min-w-0 flex-1" type="date" aria-label={`Vencimento da parcela ${index + 1}`} value={item.dueOn} onChange={(e) => set({ dueOn: e.target.value })} />
                        <input className="field w-24 sm:w-32" inputMode="decimal" aria-label={`Valor da parcela ${index + 1}`} value={item.amount} onChange={(e) => set({ amount: e.target.value })} />
                        <button
                          type="button" aria-label={`Tirar parcela ${index + 1}`} className="-mr-2 grid size-11 shrink-0 place-items-center rounded-[10px] text-muted hover:bg-danger-soft hover:text-danger"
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
                type="button" className="btn btn-quiet btn-small mt-3" disabled={total <= 0}
                onClick={() => setPlan([...installments.map((i) => i.dueOn), addDays(installments.at(-1)?.dueOn || today(), 30)])}
              >
                <Plus size={16} aria-hidden /> Adicionar parcela
              </button>
              {installments.length > 0 && planned !== total && (
                <p className="mt-3 text-sm text-danger">
                  As parcelas somam {formatMoney(planned)}. {planned < total ? `Faltam ${formatMoney(sum([total, -planned]))}.` : `Sobram ${formatMoney(sum([planned, -total]))}.`}
                </p>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-line bg-subtle p-5">
            <h2 className="section-title">Confira antes de dar entrada</h2>
            <dl className="mt-3 divide-y divide-line">
              {([
                ["Fornecedor", draft.supplier],
                ["Vai para a loja", store.name],
                ["Peças diferentes", String(lines.filter((l) => l.stocked).length)],
                ["Contas a pagar", installments.length ? String(installments.length) : "Nenhuma"],
              ]).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-6 py-2.5"><dt className="text-muted">{label}</dt><dd className="text-right font-medium [overflow-wrap:anywhere]">{value}</dd></div>
              ))}
              <div className="flex items-baseline justify-between gap-6 pt-4"><dt className="text-muted">Total</dt><dd className="text-[26px] font-bold leading-none tracking-[-0.03em] tabular-nums">{formatMoney(total)}</dd></div>
            </dl>
            {missing > 0 && (
              <div className="mt-5">
                <Notice tone="warning" title={missing === 1 ? "Falta escolher a peça de 1 item" : `Falta escolher a peça de ${missing} itens`}>
                  <button type="button" className="font-medium text-accent underline underline-offset-4" onClick={() => go(1)}>Voltar aos itens</button>
                </Notice>
              </div>
            )}
          </div>
        </div>
      )}

      {message && <p role="alert" className="px-4 pb-4 text-sm font-medium text-danger md:px-6">{message}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-subtle px-4 py-4 md:px-6">
        {step > 0 ? <button type="button" className="btn btn-quiet" onClick={() => go(step - 1)}><ArrowLeft size={17} aria-hidden /> Voltar</button> : <span />}
        <div className="flex flex-wrap gap-3">
          {lines.length > 0 && step > 0 && <button type="button" className="btn btn-quiet" onClick={() => save(false)} disabled={pending}>Salvar e terminar depois</button>}
          {step < 2
            ? <button type="button" className="btn btn-primary" onClick={() => go(step + 1)} disabled={pending}>{pending ? "Lendo…" : `Próximo: ${steps[step + 1].toLowerCase()}`} <ArrowRight size={17} aria-hidden /></button>
            : <button type="button" className="btn btn-primary" onClick={() => save(true)} disabled={pending || missing > 0}>{pending ? "Salvando…" : "Dar entrada no estoque"}</button>}
        </div>
      </div>
    </section>
  );
}
