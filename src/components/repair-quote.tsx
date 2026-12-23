"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveQuote } from "@/app/(app)/consertos/actions";
import { formatMoney, formatQuantity, hasPrice, parseNumber } from "@/lib/format";
import type { PartRow } from "@/lib/parts";
import { lineTotal, sum } from "@/lib/sales";
import type { Store } from "@/lib/session";
import { PartPicker } from "./order-builder";
import { Field } from "./ui";

type Line = {
  part: string; code: string; name: string; unit: string; quantity: string; price: string;
  /** The register has a price, so nobody types one. */
  fixedPrice: boolean;
  /** Already out of the stock: it has to be returned before changing. */
  used: boolean;
};
type Quote = { technician: string; diagnosis: string; labor: string; lines: Line[] };
type Props = {
  repair: string; store: Store; stores: Store[]; technicians: { id: number; name: string }[];
  /** What the customer agreed to, when the repair is already going on. */
  approvedTotal: number | null;
  initial: Quote;
};

export function RepairQuote({ repair, store, stores, technicians, approvedTotal, initial }: Props) {
  const router = useRouter();
  const [quote, setQuote] = useState(initial);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  const change = (values: Partial<Quote>) => setQuote({ ...quote, ...values });
  const changeLine = (part: string, values: Partial<Line>) =>
    change({ lines: quote.lines.map((line) => (line.part === part ? { ...line, ...values } : line)) });

  function add(part: PartRow) {
    setMessage("");
    const existing = quote.lines.find((line) => line.part === part.id);
    if (existing?.used) return setMessage(`${part.name} já foi usada. Devolva ao estoque antes de mudar a quantidade.`);
    if (existing) return changeLine(part.id, { quantity: formatQuantity((parseNumber(existing.quantity) ?? 0) + 1) });
    change({
      lines: [...quote.lines, {
        part: part.id, code: part.code, name: part.name, unit: part.unit, quantity: "1", used: false,
        price: hasPrice(part.price) ? String(part.price).replace(".", ",") : "", fixedPrice: hasPrice(part.price),
      }],
    });
  }

  const labor = quote.labor.trim() ? parseNumber(quote.labor) : 0;
  const total = sum([labor ?? 0, ...quote.lines.map((l) => lineTotal(parseNumber(l.quantity) ?? 0, parseNumber(l.price) ?? 0))]);

  function save() {
    if (labor === null) return setMessage("Confira a mão de obra. Exemplo: 80,00.");
    setMessage("");
    startTransition(async () => {
      try {
        const result = await saveQuote({
          repair, labor, diagnosis: quote.diagnosis, technician: quote.technician ? Number(quote.technician) : null,
          items: quote.lines.map((l) => ({ part_id: l.part, quantity: parseNumber(l.quantity) ?? 0, unit_price: parseNumber(l.price) })),
        });
        if (result && !result.ok) return setMessage(result.message);
        router.push(`/consertos/${repair}`);
      } catch {
        setMessage("Sem conexão. Confira a internet e tente de novo.");
      }
    });
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
      <PartPicker store={store} stores={stores} onPick={add} />

      <section className="card grid gap-5 p-5" aria-label="Orçamento">
        <Field label="O que precisa ser feito">
          <textarea className="field min-h-24 py-3" value={quote.diagnosis} onChange={(e) => change({ diagnosis: e.target.value })} />
        </Field>
        <Field label="Técnico" hint={technicians.length ? undefined : "O dono coloca os nomes em Ajustes."}>
          <select className="field" value={quote.technician} onChange={(e) => change({ technician: e.target.value })}>
            <option value="">Não informado</option>
            {technicians.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="Mão de obra (R$)">
          <input className="field max-w-44" inputMode="decimal" autoComplete="off" value={quote.labor} onChange={(e) => change({ labor: e.target.value })} />
        </Field>

        <div>
          <h2 className="font-semibold">Peças</h2>
          {quote.lines.length === 0 ? (
            <p className="mt-1 text-muted">Busque uma peça e toque nela para colocar aqui. Pode ficar sem peça.</p>
          ) : (
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {quote.lines.map((line) => (
                <li key={line.part} className="py-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 font-medium [overflow-wrap:anywhere]">
                      {line.name} <span className="block text-sm font-normal text-muted">{line.code}{line.used && " · já usada"}</span>
                    </p>
                    {!line.used && (
                      <button
                        aria-label={`Tirar ${line.name}`}
                        className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-[10px] text-muted hover:text-danger"
                        onClick={() => change({ lines: quote.lines.filter((l) => l.part !== line.part) })}
                      >
                        <Trash2 size={18} strokeWidth={1.8} aria-hidden />
                      </button>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap items-end gap-3">
                    <label className="grid gap-1 text-sm text-muted">
                      Quantidade ({line.unit})
                      <input
                        className="field w-24 text-ink" inputMode="decimal" disabled={line.used} value={line.quantity}
                        onChange={(e) => changeLine(line.part, { quantity: e.target.value })}
                      />
                    </label>
                    {!line.fixedPrice && (
                      <label className="grid gap-1 text-sm text-muted">
                        Preço (R$)
                        <input
                          className="field w-28 text-ink" inputMode="decimal" value={line.price}
                          onChange={(e) => changeLine(line.part, { price: e.target.value })}
                        />
                      </label>
                    )}
                    <p className="ml-auto pb-3 font-semibold tabular-nums">
                      {formatMoney(lineTotal(parseNumber(line.quantity) ?? 0, parseNumber(line.price) ?? 0))}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="flex items-baseline justify-between border-t border-line pt-4">
          <span className="text-muted">Total</span>
          <span className="text-2xl font-bold tracking-[-0.03em] tabular-nums">{formatMoney(total)}</span>
        </p>
        {approvedTotal !== null && total > approvedTotal && (
          <p className="rounded-[10px] bg-accent-soft px-4 py-3">
            O cliente aprovou {formatMoney(approvedTotal)}. Com o valor maior, ele precisa aprovar de novo.
          </p>
        )}
        <button className="btn btn-primary w-full" onClick={save} disabled={pending}>{pending ? "Salvando…" : "Salvar orçamento"}</button>
        <p role="alert" className="text-sm text-danger empty:hidden">{message}</p>
      </section>
    </div>
  );
}
