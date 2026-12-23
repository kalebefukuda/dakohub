"use client";

import { Minus, PackageSearch, Plus, Search, ShoppingCart, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type KeyboardEvent, type ReactNode } from "react";
import { saveOrder } from "@/app/(app)/vender/actions";
import { formatMoney, formatPrice, formatQuantity, hasPrice, parseNumber } from "@/lib/format";
import type { PartRow } from "@/lib/parts";
import { lineTotal, percentOf, sum } from "@/lib/sales";
import type { Store } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";
import { toast } from "./toaster";
import { Empty, Field, Panel } from "./ui";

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
type Props = { store: Store; /** Shown before anyone searches. */ recent?: PartRow[]; offline?: Offline; stores: Store[]; technicianDiscount: number; /** Where to go after saving a change. */ after: string; editing?: Draft & { number: number; store: number } };

const draftKey = (store: number) => `pedido-${store}`;
export const forgetDraft = (store: number) => localStorage.removeItem(draftKey(store));
const newDraft = (): Draft => ({ id: crypto.randomUUID(), lines: [], discount: "", technician: false, customerName: "", customerDocument: "" });
const unitPrice = (line: CartLine) => (hasPrice(line.price) ? line.price : parseNumber(line.typedPrice));

export function OrderBuilder({ store, stores, technicianDiscount, after, editing, offline, recent }: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(editing ?? null);
  const [message, setMessage] = useState("");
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
        toast(`Pedido ${result.number} enviado para o caixa.`);
        setDraft(newDraft());
      } catch {
        setMessage("Sem conexão. O pedido continua guardado aqui. Tente de novo ou abra a venda sem internet.");
        setNoConnection(true);
      }
    });
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
      {/* A new order starts with an empty search. */}
      <PartPicker key={draft.id} store={store} stores={stores} search={offline?.search} recent={recent} onPick={add} />

      {/* On a phone the order is under the list, so this says it is there. */}
      {draft.lines.length > 0 && (
        <a href="#pedido" className="btn btn-quiet sticky bottom-[calc(72px+env(safe-area-inset-bottom))] z-[5] justify-between shadow-lg lg:hidden">
          <span>Ver pedido ({draft.lines.length})</span><span className="tabular-nums">{formatMoney(total)}</span>
        </a>
      )}

      <section id="pedido" className="card scroll-mt-20 overflow-hidden lg:sticky lg:top-[88px]" aria-label="Pedido">
        <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-3 md:px-5">
          <h2 className="section-title">Pedido</h2>
          {draft.lines.length > 0 && <span className="text-sm text-muted">{draft.lines.length === 1 ? "1 peça" : `${draft.lines.length} peças`}</span>}
        </div>
        {draft.lines.length === 0 ? (
          <Empty icon={<ShoppingCart size={22} strokeWidth={1.8} aria-hidden />} title="Nenhuma peça ainda">Toque em uma peça da lista para colocar aqui.</Empty>
        ) : (
          <>
            <ul className="divide-y divide-line lg:max-h-[calc(100dvh-520px)] lg:min-h-32 lg:overflow-y-auto">
              {draft.lines.map((line) => (
                <li key={line.part} className="px-4 py-3.5 md:px-5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 text-sm font-medium [overflow-wrap:anywhere]">
                      {line.name} <span className="block text-[13px] font-normal text-muted">{line.code}{hasPrice(line.price) && ` · ${formatMoney(line.price)} por ${line.unit}`}</span>
                    </p>
                    <button
                      aria-label={`Tirar ${line.name}`}
                      className="-mr-2 -mt-1.5 grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger"
                      onClick={() => change({ lines: draft.lines.filter((l) => l.part !== line.part) })}
                    >
                      <Trash2 size={17} strokeWidth={1.8} aria-hidden />
                    </button>
                  </div>
                  {!hasPrice(line.price) && (
                    <label className="mt-2 flex items-center gap-2 text-sm text-muted">
                      Preço (R$)
                      <input
                        className="field w-28 text-ink" inputMode="decimal" value={line.typedPrice}
                        onChange={(e) => changeLine(line.part, { typedPrice: e.target.value })}
                      />
                    </label>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 sm:gap-x-3">
                    <Quantity name={line.name} unit={line.unit} value={line.quantity} onChange={(quantity) => changeLine(line.part, { quantity })} />
                    <label className="flex items-center gap-1 whitespace-nowrap text-[13px] text-muted">
                      <span className="sr-only">Loja de onde a peça</span> sai de
                      <select
                        className="h-9 rounded-lg bg-transparent font-medium text-ink hover:bg-subtle" value={line.source}
                        onChange={(e) => changeLine(line.part, { source: Number(e.target.value) })}
                      >
                        {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    </label>
                    <p className="ml-auto font-semibold tabular-nums">
                      {formatMoney(lineTotal(parseNumber(line.quantity) ?? 0, unitPrice(line) ?? 0))}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="grid gap-3 border-t border-line px-4 py-4 md:px-5">
              <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm font-medium">
                <input
                  type="checkbox" className="size-5 accent-accent" checked={draft.technician}
                  onChange={(e) => change({ technician: e.target.checked, discount: "" })}
                />
                Cliente é técnico ({formatQuantity(technicianDiscount)}% de desconto)
              </label>
              <label className="flex items-center justify-between gap-4 text-sm font-medium">
                Desconto (R$)
                <input
                  className="field w-32 text-right" inputMode="decimal" placeholder={automatic ? automatic.toFixed(2).replace(".", ",") : "0,00"}
                  value={draft.discount} onChange={(e) => change({ discount: e.target.value })}
                />
              </label>
              <details open={Boolean(draft.customerName || draft.customerDocument) || undefined}>
                <summary className="flex min-h-10 items-center text-sm font-medium text-accent">Colocar nome ou CPF do cliente</summary>
                <div className="mt-2 grid gap-4">
                  <Field label="Nome">
                    <input className="field" autoComplete="off" value={draft.customerName} onChange={(e) => change({ customerName: e.target.value })} />
                  </Field>
                  <Field label="CPF ou CNPJ no cupom">
                    <input className="field" autoComplete="off" value={draft.customerDocument} onChange={(e) => change({ customerDocument: e.target.value })} />
                  </Field>
                </div>
              </details>
            </div>
            <div className="border-t border-line bg-subtle px-4 py-4 md:px-5">
              <p className="mb-3 flex items-baseline justify-between">
                <span className="text-muted">Total</span>
                <span className="text-[28px] font-bold leading-none tracking-[-0.03em] tabular-nums">{formatMoney(total)}</span>
              </p>
              <button className="btn btn-primary w-full md:min-h-12 md:text-[15px]" onClick={send} disabled={pending}>
                {pending ? "Enviando…" : offline ? "Receber" : editing ? "Salvar pedido" : "Enviar para o caixa"}
              </button>
            </div>
          </>
        )}
        {message && <p role="alert" className="border-t border-line px-4 py-3 text-sm font-medium text-danger md:px-5">{message}</p>}
        {noConnection && !editing && <a className="btn btn-quiet m-4 mt-0" href="/sem-internet">Vender sem internet</a>}
      </section>
    </div>
  );
}

/** One tap for one more or one less, and the field for the rest, such as 2,5 meters. */
export function Quantity({ name, unit, value, onChange, disabled }: { name: string; unit: string; value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const number = parseNumber(value) ?? 0;
  const step = (to: number, label: string, icon: ReactNode) => (
    <button
      type="button" aria-label={`${label} ${name}`} disabled={disabled || to <= 0} onClick={() => onChange(formatQuantity(to))}
      className="grid size-10 place-items-center text-muted hover:text-ink disabled:opacity-40 md:size-9"
    >
      {icon}
    </button>
  );
  return (
    <span className="flex items-center rounded-[10px] border border-[#d3d4e0] bg-surface">
      {step(number - 1, "Menos um de", <Minus size={15} aria-hidden />)}
      <input
        className="h-10 w-11 bg-transparent text-center text-[16px] font-semibold tabular-nums disabled:text-muted md:h-9 md:text-sm" inputMode="decimal" disabled={disabled}
        aria-label={`Quantidade (${unit}) de ${name}`} value={value} onChange={(e) => onChange(e.target.value)}
      />
      {step(number + 1, "Mais um de", <Plus size={15} aria-hidden />)}
    </span>
  );
}

const searchOnline: Search = async (query, store) => {
  const { data, error } = await createClient().rpc("search_parts", { p_query: query, p_store: store, p_limit: 20 });
  return error ? null : (data as unknown as PartRow[]);
};

type PickerProps = {
  store: Store; stores: Store[]; search?: Search; /** Shown before anyone searches. */ recent?: PartRow[]; /** Without it, the list only answers prices. */ onPick?: (part: PartRow) => void;
};

export function PartPicker({ store, stores, search = searchOnline, recent = [], onPick }: PickerProps) {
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

  const searching = text.length >= 2;
  const shown = searching ? rows : recent;

  return (
    <Panel
      top={
        <div className="border-b border-line p-3 md:p-4">
          <div className="relative">
            <Search size={20} strokeWidth={1.8} aria-hidden className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              ref={input} type="search" className="field pl-11 md:min-h-12 md:text-base" autoComplete="off" autoFocus
              aria-label="Nome ou código da peça" placeholder="Nome ou código da peça"
              value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKeyDown}
            />
          </div>
        </div>
      }
    >
      {!searching && recent.length > 0 && <p className="border-b border-line bg-subtle px-4 py-2.5 text-[13px] font-medium text-muted md:px-5">Vendidas há pouco</p>}
      {!shown ? <p className="px-5 py-10 text-center text-muted">Buscando…</p> : shown.length === 0 ? (
        <Empty
          icon={<PackageSearch size={22} strokeWidth={1.8} aria-hidden />}
          title={!searching ? "Que peça é?" : failed ? "A busca falhou" : "Nenhuma peça encontrada"}
        >
          {!searching ? "Digite uma parte do nome, o código da loja ou o do fabricante." : failed ? "Confira a internet." : "Tente só uma parte do nome."}
        </Empty>
      ) : (
        <ul ref={list} className="divide-y divide-line">
          {shown.map((part, index) => (
            <li key={part.id}>
              <button
                type="button"
                className={`flex w-full items-center gap-4 px-4 py-3 text-left -outline-offset-2 transition-colors hover:bg-subtle md:px-5 ${searching && index === active ? "md:bg-accent-soft" : ""}`}
                onClick={() => pick(part)}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium [overflow-wrap:anywhere]">{part.name}</span>
                  <span className="block text-[13px] text-muted">
                    {part.code}{part.manufacturer_code && ` · ${part.manufacturer_code}`}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-x-4 text-[13px]">
                    {stores.map((s) => {
                      const quantity = part.stock[s.id]?.quantity ?? 0;
                      return (
                        <span key={s.id} className={`flex items-center gap-1.5 ${quantity > 0 ? "" : "text-muted"}`}>
                          <span aria-hidden className={`size-1.5 rounded-full ${quantity > 0 ? "bg-[#1f9d61]" : "bg-[#b9bbca]"}`} />
                          {s.name} {formatQuantity(quantity)}
                        </span>
                      );
                    })}
                  </span>
                </span>
                <span className={`shrink-0 tabular-nums ${hasPrice(part.price) ? "font-semibold" : "text-sm text-muted"}`}>{formatPrice(part.price)}</span>
                {onPick && <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent"><Plus size={18} /></span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {onPick && searching && Boolean(rows?.length) && <p className="hidden border-t border-line bg-subtle px-5 py-2.5 text-[13px] text-muted md:block">Use as setas para escolher e Enter para colocar na lista.</p>}
    </Panel>
  );
}
