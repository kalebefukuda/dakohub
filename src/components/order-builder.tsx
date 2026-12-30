"use client";

import { ChevronDown, ChevronLeft, Minus, PackageSearch, Plus, Search, ShoppingCart, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import { saveOrder } from "@/app/(app)/vender/actions";
import { formatMoney, formatPrice, formatQuantity, hasPrice, parseNumber, partName } from "@/lib/format";
import type { PartRow } from "@/lib/parts";
import { lineTotal, percentOf, sum } from "@/lib/sales";
import type { Store } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";
import { PartCatalog } from "./part-catalog";
import { PartPhoto } from "./part-photo";
import { toast } from "./toaster";
import { Empty, Field, Panel, StockCount } from "./ui";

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
  /** Only to recognize the part. */
  photo?: string | null;
  group?: string | null;
};

type Draft = { id: string; lines: CartLine[]; discount: string; technician: boolean; customerName: string; customerDocument: string };
export type OrderToSend = Parameters<typeof saveOrder>[0];
type Search = (query: string, store: number) => Promise<PartRow[] | null>;
/** Without internet, the search uses the copy on the device and the order goes straight to payment. */
type Offline = { search: Search; receive: (order: OrderToSend, subtotal: number, total: number) => string };
type Props = {
  store: Store; stores: Store[]; technicianDiscount: number; offline?: Offline;
  /** The sales screen: every part in sight, over the whole screen. Without it, only a search. */
  counter?: { catalog: Pick<ComponentProps<typeof PartCatalog>, "first" | "groups">; /** Beside the title of the order. */ action?: ReactNode };
  /** Where to go after saving a change. */
  after: string; editing?: Draft & { number: number; store: number };
};

const draftKey = (store: number) => `pedido-${store}`;
export const forgetDraft = (store: number) => localStorage.removeItem(draftKey(store));
const newDraft = (): Draft => ({ id: crypto.randomUUID(), lines: [], discount: "", technician: false, customerName: "", customerDocument: "" });
const unitPrice = (line: CartLine) => (hasPrice(line.price) ? line.price : parseNumber(line.typedPrice));

export function OrderBuilder({ store, stores, technicianDiscount, after, editing, offline, counter }: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(editing ?? null);
  const [message, setMessage] = useState("");
  const [noConnection, setNoConnection] = useState(false);
  const [pending, startTransition] = useTransition();
  /** On a phone only one of the two fits. */
  const [showOrder, setShowOrder] = useState(Boolean(editing));
  const [sent, setSent] = useState(0);
  const last = useRef<HTMLLIElement>(null);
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

  const change = (values: Partial<Draft>) => setDraft({ ...draft!, ...values });
  const changeLine = (part: string, values: Partial<CartLine>) =>
    change({ lines: draft!.lines.map((line) => (line.part === part ? { ...line, ...values } : line)) });

  function add(part: PartRow) {
    if (!draft) return;
    setMessage("");
    const existing = draft.lines.find((line) => line.part === part.id);
    if (existing) {
      changeLine(part.id, { quantity: formatQuantity((parseNumber(existing.quantity) ?? 0) + 1) });
      return;
    }
    const here = part.stock[store.id]?.quantity ?? 0;
    const elsewhere = stores.find((s) => s.id !== store.id && (part.stock[s.id]?.quantity ?? 0) > 0);
    change({
      lines: [
        ...draft.lines,
        {
          part: part.id, code: part.code, name: part.name, unit: part.unit, price: part.price,
          typedPrice: "", quantity: "1", source: here <= 0 && elsewhere ? elsewhere.id : store.id,
          photo: part.photo, group: part.group_name,
        },
      ],
    });
    requestAnimationFrame(() => last.current?.scrollIntoView({ block: "nearest" }));
  }

  const subtotal = sum((draft?.lines ?? []).map((line) => lineTotal(parseNumber(line.quantity) ?? 0, unitPrice(line) ?? 0)));
  const automatic = draft?.technician ? percentOf(subtotal, technicianDiscount) : 0;
  const discount = draft?.discount.trim() ? parseNumber(draft.discount) : automatic;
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
        setSent(sent + 1);
        setShowOrder(false);
      } catch {
        setMessage("Sem conexão. O pedido continua guardado aqui. Tente de novo ou abra a venda sem internet.");
        setNoConnection(true);
      }
    });
  }

  const items = draft?.lines.length ?? 0;
  const order = (
    <section
      aria-label="Pedido"
      className={`${showOrder ? "" : "max-lg:hidden"} ${counter
        ? "flex flex-col max-lg:flex-1 lg:my-4 lg:mr-4 lg:min-h-0 lg:w-[364px] lg:shrink-0 lg:rounded-[20px] lg:border"
        : "rounded-[20px] border lg:sticky lg:top-20"} overflow-hidden border-line bg-canvas`}
    >
      <div className="flex min-h-14 shrink-0 items-center justify-between gap-3 px-4 pb-1 pt-2">
        <h2 className="section-title whitespace-nowrap">{editing ? `Pedido ${editing.number}` : "Pedido"}{items > 0 && <span className="ml-2 text-sm font-normal text-muted">{items === 1 ? "1 peça" : `${items} peças`}</span>}</h2>
        {counter?.action}
      </div>
      {!draft || items === 0 ? (
        <div className="my-auto pb-14"><Empty icon={<ShoppingCart size={22} strokeWidth={1.8} aria-hidden />} title="Nenhuma peça ainda">Toque em uma peça da lista.</Empty></div>
      ) : (
        <>
          <ul className={`grid content-start gap-2 px-3 pb-3 pt-1 lg:overflow-y-auto ${counter ? "lg:min-h-0 lg:flex-1" : "lg:max-h-[calc(100dvh-520px)] lg:min-h-32"}`}>
            {draft.lines.map((line) => (
              <li key={line.part} className="rounded-xl border border-line bg-surface p-3">
                <div className="flex items-start gap-2.5">
                  <span className="size-9 shrink-0 overflow-hidden rounded-lg ring-1 ring-line"><PartPhoto photo={line.photo} name={line.name} group={line.group} small /></span>
                  <p className="min-w-0 flex-1 text-[13px] font-medium leading-snug [overflow-wrap:anywhere]">
                    {partName(line.name)} <span className="block text-xs font-normal text-muted">{line.code}{hasPrice(line.price) && ` · ${formatMoney(line.price)} por ${line.unit}`}</span>
                  </p>
                  <p className="text-sm font-semibold tabular-nums">{formatMoney(lineTotal(parseNumber(line.quantity) ?? 0, unitPrice(line) ?? 0))}</p>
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
                <div className="mt-2.5 flex items-center gap-2">
                  <Quantity name={partName(line.name)} unit={line.unit} value={line.quantity} onChange={(quantity) => changeLine(line.part, { quantity })} />
                  <label className="relative flex items-center whitespace-nowrap text-[13px] text-muted">
                    <span className="sr-only">Loja de onde a peça</span> sai de
                    <ChevronDown size={13} aria-hidden className="pointer-events-none absolute right-1.5" />
                    <select
                      className="h-9 appearance-none rounded-lg bg-transparent pl-1.5 pr-6 font-medium text-ink hover:bg-subtle" value={line.source}
                      onChange={(e) => changeLine(line.part, { source: Number(e.target.value) })}
                    >
                      {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </label>
                  <button
                    type="button" aria-label={`Tirar ${partName(line.name)}`}
                    className="-mr-1 ml-auto grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger md:size-9"
                    onClick={() => change({ lines: draft.lines.filter((l) => l.part !== line.part) })}
                  >
                    <Trash2 size={16} strokeWidth={1.8} aria-hidden />
                  </button>
                </div>
              </li>
            ))}
            {/* The last part added is always in sight. */}
            <li ref={last} aria-hidden />
          </ul>
          <div className="grid shrink-0 border-t border-line px-4 py-2">
            <div className="flex items-center justify-between gap-3">
              <label className="flex min-h-11 cursor-pointer items-center gap-2 whitespace-nowrap text-sm font-medium">
                <input
                  type="checkbox" className="size-[18px] accent-accent" checked={draft.technician}
                  onChange={(e) => change({ technician: e.target.checked, discount: "" })}
                />
                Técnico ({formatQuantity(technicianDiscount)}%)
              </label>
              <label className="flex items-center gap-2 whitespace-nowrap text-sm font-medium">
                Desconto R$
                <input
                  className="field control w-20 text-right" inputMode="decimal" placeholder={automatic ? automatic.toFixed(2).replace(".", ",") : "0,00"}
                  value={draft.discount} onChange={(e) => change({ discount: e.target.value })}
                />
              </label>
            </div>
            <details open={Boolean(draft.customerName || draft.customerDocument) || undefined}>
              <summary className="flex min-h-9 items-center text-sm font-medium text-accent">Colocar nome ou CPF do cliente</summary>
              <div className="mb-2 mt-1 grid grid-cols-2 gap-3">
                <Field label="Nome">
                  <input className="field" autoComplete="off" value={draft.customerName} onChange={(e) => change({ customerName: e.target.value })} />
                </Field>
                <Field label="CPF ou CNPJ">
                  <input className="field" autoComplete="off" value={draft.customerDocument} onChange={(e) => change({ customerDocument: e.target.value })} />
                </Field>
              </div>
            </details>
          </div>
          <div className="brand-panel m-3 mt-0 shrink-0 rounded-2xl p-4">
            <p className="mb-3.5 flex items-baseline justify-between">
              <span className="text-sm text-white/80">Total</span>
              <span className="text-[28px] font-bold leading-none tracking-[-0.03em] tabular-nums">{formatMoney(total)}</span>
            </p>
            <button className="btn w-full bg-white text-accent-strong hover:bg-accent-soft focus-visible:outline-white md:min-h-11 md:text-[15px]" onClick={send} disabled={pending}>
              {pending ? "Enviando…" : offline ? "Receber" : editing ? "Salvar pedido" : "Enviar para o caixa"}
            </button>
          </div>
        </>
      )}
      {editing && <Link className="grid min-h-11 shrink-0 place-items-center border-t border-line text-sm font-medium text-muted hover:text-ink" href={after}>Voltar sem salvar</Link>}
      {message && <p role="alert" className="px-4 pb-3 text-sm font-medium text-danger">{message}</p>}
      {noConnection && !editing && <a className="btn btn-quiet mx-3 mb-3" href="/sem-internet">Vender sem internet</a>}
    </section>
  );

  return (
    <div data-counter={counter ? "" : undefined} className={counter ? "flex min-w-0 flex-col lg:min-h-0 lg:flex-1 lg:flex-row" : "grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]"}>
      {showOrder && <button type="button" className={`btn btn-quiet lg:hidden ${counter ? "m-4" : ""}`} onClick={() => setShowOrder(false)}><ChevronLeft size={18} aria-hidden /> Escolher mais peças</button>}
      <div className={`${showOrder ? "max-lg:hidden" : ""} min-w-0 ${counter ? "flex flex-1 flex-col lg:min-h-0" : ""}`}>
        {/* A new order starts with an empty search. */}
        {counter
          ? <PartCatalog key={sent} store={store} stores={stores} chosen={new Map(draft?.lines.map((l) => [l.part, l.quantity]))} onPick={add} {...counter.catalog} />
          : <PartPicker key={sent} store={store} stores={stores} search={offline?.search} onPick={add} />}
        {/* On a phone the order takes the place of the list. */}
        {items > 0 && (
          <div className={`sticky bottom-[calc(60px+env(safe-area-inset-bottom))] z-[5] lg:hidden md:bottom-0 ${counter ? "border-t border-line bg-surface p-3" : "mt-4"}`}>
            <button type="button" className="btn btn-primary w-full justify-between" onClick={() => { setShowOrder(true); window.scrollTo(0, 0); }}>
              <span>Ver pedido ({items})</span><span className="tabular-nums">{formatMoney(total)}</span>
            </button>
          </div>
        )}
      </div>
      {order}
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
  store: Store; stores: Store[]; search?: Search; /** Without it, the list only answers prices. */ onPick?: (part: PartRow) => void;
};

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

  const searching = text.length >= 2;
  const shown = searching ? rows : [];

  return (
    <Panel
      top={
        <div className="relative mb-3">
          <Search size={18} strokeWidth={1.8} aria-hidden className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            ref={input} type="search" className="field pl-10" autoComplete="off" autoFocus
            aria-label="Nome ou código da peça" placeholder="Nome ou código da peça"
            value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKeyDown}
          />
        </div>
      }
    >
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
                className={`group flex w-full items-center gap-3 px-4 py-2.5 text-left -outline-offset-2 transition-colors hover:bg-subtle ${searching && index === active ? "md:bg-accent-soft" : ""}`}
                onClick={() => pick(part)}
              >
                <span className="size-9 shrink-0 overflow-hidden rounded-lg ring-1 ring-line"><PartPhoto photo={part.photo} name={part.name} group={part.group_name} small /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium [overflow-wrap:anywhere] md:text-[13px]">{partName(part.name)}</span>
                  <span className="flex flex-wrap items-center gap-x-3 text-[13px] text-muted">
                    <span>{part.code}{part.manufacturer_code && ` · ${part.manufacturer_code}`}</span>
                    {stores.map((s) => <span key={s.id} className="flex items-center gap-1.5">{s.name} <StockCount quantity={part.stock[s.id]?.quantity ?? 0} /></span>)}
                  </span>
                </span>
                <span className={`shrink-0 text-sm tabular-nums ${hasPrice(part.price) ? "font-medium" : "text-muted"}`}>{formatPrice(part.price)}</span>
                {onPick && <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent transition-colors group-hover:bg-accent group-hover:text-white"><Plus size={16} /></span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {onPick && searching && Boolean(rows?.length) && <p className="hidden border-t border-line bg-subtle px-4 py-2.5 text-[13px] text-muted md:block">Use as setas para escolher e Enter para colocar na lista.</p>}
    </Panel>
  );
}
