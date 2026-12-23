"use client";

import { Plus, Search, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { saveOrder } from "@/app/(app)/vender/actions";
import { formatMoney, formatPrice, formatQuantity, hasPrice, parseNumber } from "@/lib/format";
import type { PartRow } from "@/lib/parts";
import { lineTotal, percentOf, sum } from "@/lib/sales";
import type { Store } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";
import { Field } from "./ui";

export type CartLine = {
  part: string;
  code: string;
  name: string;
  unit: string;
  price: number | null;
  /** Used only when the part has no price in the register. */
  typedPrice: string;
  quantity: string;
  source: number;
};

type Draft = { id: string; lines: CartLine[]; discount: string; technician: boolean; customerName: string; customerDocument: string };
export type OrderToSend = Parameters<typeof saveOrder>[0];
type Search = (query: string, store: number) => Promise<PartRow[] | null>;
/** Without internet, the search uses the copy on the device and the order goes straight to payment. */
type Offline = { search: Search; receive: (order: OrderToSend, subtotal: number, total: number) => string };
type Props = { store: Store; offline?: Offline; stores: Store[]; technicianDiscount: number; /** Where to go after saving a change. */ after: string; editing?: Draft & { number: number; store: number } };

const draftKey = (store: number) => `pedido-${store}`;
export const forgetDraft = (store: number) => localStorage.removeItem(draftKey(store));
const newDraft = (): Draft => ({ id: crypto.randomUUID(), lines: [], discount: "", technician: false, customerName: "", customerDocument: "" });
const unitPrice = (line: CartLine) => (hasPrice(line.price) ? line.price : parseNumber(line.typedPrice));

export function OrderBuilder({ store, stores, technicianDiscount, after, editing, offline }: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(editing ?? null);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState<number | null>(null);
  const [noConnection, setNoConnection] = useState(false);
  const [pending, startTransition] = useTransition();
  const storageKey = draftKey(store.id);

  // A half-built order survives a page change or a closed tab.
  useEffect(() => {
    if (editing) return;
    let saved: Draft | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage only exists in the browser
    setDraft(saved?.lines ? saved : newDraft());
  }, [editing, storageKey]);
  useEffect(() => {
    if (editing || !draft) return;
    if (draft.lines.length) localStorage.setItem(storageKey, JSON.stringify(draft));
    else localStorage.removeItem(storageKey);
  }, [draft, editing, storageKey]);

  if (!draft) return <div className="card h-80 animate-pulse" aria-label="Carregando" />;

  const change = (values: Partial<Draft>) => setDraft({ ...draft, ...values });
  const changeLine = (part: string, values: Partial<CartLine>) =>
    change({ lines: draft.lines.map((line) => (line.part === part ? { ...line, ...values } : line)) });

  function add(part: PartRow) {
    setSent(null);
    setMessage("");
    const existing = draft!.lines.find((line) => line.part === part.id);
    if (existing) {
      changeLine(part.id, { quantity: formatQuantity((parseNumber(existing.quantity) ?? 0) + 1) });
      return;
    }
    const here = part.stock[store.id]?.quantity ?? 0;
    const elsewhere = stores.find((s) => s.id !== store.id && (part.stock[s.id]?.quantity ?? 0) > 0);
    change({
      lines: [
        ...draft!.lines,
        {
          part: part.id, code: part.code, name: part.name, unit: part.unit, price: part.price,
          typedPrice: "", quantity: "1", source: here <= 0 && elsewhere ? elsewhere.id : store.id,
        },
      ],
    });
  }

  const subtotal = sum(draft.lines.map((line) => lineTotal(parseNumber(line.quantity) ?? 0, unitPrice(line) ?? 0)));
  const automatic = draft.technician ? percentOf(subtotal, technicianDiscount) : 0;
  const discount = draft.discount.trim() ? parseNumber(draft.discount) : automatic;
  const total = sum([subtotal, -(discount ?? 0)]);

  function send() {
    if (discount === null) return setMessage("Confira o desconto. Exemplo: 5,00.");
    const items = draft!.lines.map((line) => ({
      part_id: line.part,
      quantity: parseNumber(line.quantity) ?? 0,
      source_store_id: line.source,
      unit_price: unitPrice(line),
    }));
    const order: OrderToSend = {
      id: draft!.id, store: store.id, items, discount,
      customerName: draft!.customerName, customerDocument: draft!.customerDocument,
      technician: draft!.technician,
    };
    setNoConnection(false);
    if (offline) return setMessage(offline.receive(order, subtotal, total));
    setMessage("");
    startTransition(async () => {
      try {
        const result = await saveOrder(order);
        if (!result.ok) return setMessage(result.message);
        if (editing) return router.push(after);
        setSent(result.number!);
        setDraft(newDraft());
      } catch {
        setMessage("Sem conexão. O pedido continua guardado aqui. Tente de novo ou abra a venda sem internet.");
        setNoConnection(true);
      }
    });
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
      <PartPicker store={store} stores={stores} search={offline?.search} onPick={add} />

      <section className="card p-5" aria-label="Pedido">
        <h2 className="mb-4 text-xl font-semibold">Pedido</h2>
        {sent !== null && (
          <p role="status" className="mb-4 rounded-xl bg-accent-soft px-4 py-3 font-medium text-accent-strong">
            Pedido {sent} enviado para o caixa.
          </p>
        )}
        {draft.lines.length === 0 ? (
          <p className="py-6 text-muted">Busque uma peça e toque nela para colocar aqui.</p>
        ) : (
          <>
            <ul className="mb-5 divide-y divide-line border-y border-line">
              {draft.lines.map((line) => (
                <li key={line.part} className="py-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 font-medium [overflow-wrap:anywhere]">
                      {line.name} <span className="block text-sm font-normal text-muted">{line.code}</span>
                    </p>
                    <button
                      aria-label={`Tirar ${line.name}`}
                      className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:text-danger"
                      onClick={() => change({ lines: draft.lines.filter((l) => l.part !== line.part) })}
                    >
                      <Trash2 size={18} strokeWidth={1.8} aria-hidden />
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-end gap-3">
                    <label className="grid gap-1 text-sm text-muted">
                      Quantidade ({line.unit})
                      <input
                        className="field w-24 text-ink" inputMode="decimal" value={line.quantity}
                        onChange={(e) => changeLine(line.part, { quantity: e.target.value })}
                      />
                    </label>
                    {!hasPrice(line.price) && (
                      <label className="grid gap-1 text-sm text-muted">
                        Preço (R$)
                        <input
                          className="field w-28 text-ink" inputMode="decimal" value={line.typedPrice}
                          onChange={(e) => changeLine(line.part, { typedPrice: e.target.value })}
                        />
                      </label>
                    )}
                    <label className="grid gap-1 text-sm text-muted">
                      Sai de
                      <select
                        className="field w-28 text-ink" value={line.source}
                        onChange={(e) => changeLine(line.part, { source: Number(e.target.value) })}
                      >
                        {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    </label>
                    <p className="ml-auto pb-3 font-semibold tabular-nums">
                      {formatMoney(lineTotal(parseNumber(line.quantity) ?? 0, unitPrice(line) ?? 0))}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="grid gap-4">
              <label className="flex min-h-11 items-center gap-3 font-medium">
                <input
                  type="checkbox" className="size-5 accent-accent" checked={draft.technician}
                  onChange={(e) => change({ technician: e.target.checked, discount: "" })}
                />
                Cliente é técnico ({formatQuantity(technicianDiscount)}% de desconto)
              </label>
              <Field label="Desconto (R$)">
                <input
                  className="field" inputMode="decimal" placeholder={automatic ? automatic.toFixed(2).replace(".", ",") : undefined}
                  value={draft.discount} onChange={(e) => change({ discount: e.target.value })}
                />
              </Field>
              <details open={Boolean(draft.customerName || draft.customerDocument) || undefined}>
                <summary className="flex min-h-11 items-center text-sm font-medium text-accent">Nome ou CPF do cliente (opcional)</summary>
                <div className="mt-2 grid gap-4">
                  <Field label="Nome">
                    <input className="field" autoComplete="off" value={draft.customerName} onChange={(e) => change({ customerName: e.target.value })} />
                  </Field>
                  <Field label="CPF ou CNPJ no cupom">
                    <input className="field" autoComplete="off" value={draft.customerDocument} onChange={(e) => change({ customerDocument: e.target.value })} />
                  </Field>
                </div>
              </details>
              <p className="flex items-baseline justify-between border-t border-line pt-4">
                <span className="text-muted">Total</span>
                <span className="text-[28px] font-bold tracking-[-0.03em] tabular-nums">{formatMoney(total)}</span>
              </p>
              <button className="btn btn-primary w-full" onClick={send} disabled={pending}>
                {pending ? "Enviando…" : offline ? "Receber" : editing ? "Salvar pedido" : "Enviar para o caixa"}
              </button>
            </div>
          </>
        )}
        <p role="alert" className="mt-3 text-sm text-danger empty:hidden">{message}</p>
        {noConnection && !editing && <a className="btn btn-quiet mt-3" href="/sem-internet">Vender sem internet</a>}
      </section>
    </div>
  );
}

const searchOnline: Search = async (query, store) => {
  const { data, error } = await createClient().rpc("search_parts", { p_query: query, p_store: store, p_limit: 20 });
  return error ? null : (data as unknown as PartRow[]);
};

type PickerProps = { store: Store; stores: Store[]; search?: Search; /** Without it, the list only answers prices. */ onPick?: (part: PartRow) => void };

export function PartPicker({ store, stores, search = searchOnline, onPick }: PickerProps) {
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<PartRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  /** Enter must not pick a result of the previous search. */
  const [loadedFor, setLoadedFor] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const text = query.trim();

  useEffect(() => {
    if (text.length < 2) return;
    let current = true;
    const timer = setTimeout(async () => {
      const found = await search(text, store.id);
      if (!current) return;
      setFailed(found === null);
      setRows(found ?? []);
      setLoadedFor(text);
      setActive(0);
    }, 200);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [text, store.id, search]);

  function pick(part: PartRow) {
    onPick?.(part);
    input.current?.select();
  }

  function move(index: number) {
    setActive(index);
    list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!rows?.length || loadedFor !== text) return;
    if (event.key === "ArrowDown") move(Math.min(active + 1, rows.length - 1));
    else if (event.key === "ArrowUp") move(Math.max(active - 1, 0));
    else if (event.key === "Enter") pick(rows[active]);
    else return;
    event.preventDefault();
  }

  return (
    <section aria-label="Buscar peça">
      <div className="relative">
        <Search size={20} strokeWidth={1.8} aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <input
          ref={input} type="search" className="field min-h-[52px] pl-12" autoComplete="off" autoFocus
          aria-label="Nome ou código da peça" placeholder="Nome ou código da peça"
          value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKeyDown}
        />
      </div>
      {onPick && <p className="mt-2 hidden text-sm text-muted md:block">Use as setas para escolher e Enter para colocar no pedido.</p>}
      {text.length >= 2 && rows && (
        rows.length === 0 ? (
          <p className="card mt-4 px-5 py-8 text-center text-muted">
            {failed ? "A busca falhou. Confira a internet." : "Nenhuma peça encontrada. Tente só uma parte do nome."}
          </p>
        ) : (
          <ul ref={list} className="card mt-4 divide-y divide-line overflow-hidden">
            {rows.map((part, index) => (
              <li key={part.id}>
                <button
                  className={`flex w-full items-center gap-4 px-4 py-3 text-left -outline-offset-2 transition-colors hover:bg-canvas ${index === active ? "md:bg-accent-soft" : ""}`}
                  onClick={() => pick(part)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium [overflow-wrap:anywhere]">{part.name}</span>
                    <span className="text-sm text-muted">
                      {part.code}{part.manufacturer_code && ` · ${part.manufacturer_code}`}
                    </span>
                    <span className="block text-sm text-muted">
                      {stores.map((s) => `${s.name} ${formatQuantity(part.stock[s.id]?.quantity ?? 0)}`).join(" · ")}
                    </span>
                  </span>
                  <span className={`shrink-0 tabular-nums ${hasPrice(part.price) ? "font-semibold" : "text-muted"}`}>{formatPrice(part.price)}</span>
                  {onPick && <Plus size={20} aria-hidden className="shrink-0 text-accent" />}
                </button>
              </li>
            ))}
          </ul>
        )
      )}
    </section>
  );
}
