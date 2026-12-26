"use client";

import { Expand, LayoutGrid, List, PackageSearch, Plus, Search } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CATALOG_PAGE, findParts, keepView, sorts, startSearch, type CatalogRows, type CatalogSearch, type CatalogView } from "@/lib/catalog";
import { formatMoney, formatPrice, formatQuantity, hasPrice } from "@/lib/format";
import type { PartRow } from "@/lib/parts";
import type { Store } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";
import { Dialog, useCloseDialog } from "./dialog";
import { PartPhoto, PhotoField } from "./part-photo";
import { Empty } from "./ui";

type Props = {
  store: Store; stores: Store[]; first: CatalogRows; groups: string[]; startsAs: CatalogView;
  /** How many of each part are already on the order. */
  chosen: Map<string, string>;
  onPick: (part: PartRow) => void;
};
type Shown = CatalogRows & { key: string; failed?: boolean };

/** The old system wrote the groups in capitals. */
const groupLabel = (group: string) => group[0] + group.slice(1).toLowerCase();
const tone = (quantity: number) => (quantity > 0 ? "" : quantity < 0 ? "text-danger" : "text-[#8b8da1]");
const columns =
  "grid grid-cols-[44px_minmax(0,1fr)_36px] items-center gap-x-3 px-4 @2xl/list:grid-cols-[44px_56px_minmax(0,1fr)_60px_60px_92px_36px] @5xl/list:grid-cols-[44px_64px_minmax(0,1fr)_150px_72px_72px_104px_36px]";

/** Every part of the store, ready to be tapped into the order. */
export function PartCatalog({ store, stores, first, groups, startsAs, chosen, onPick }: Props) {
  const [search, setSearch] = useState(startSearch);
  const [view, setView] = useState(startsAs);
  const [active, setActive] = useState(0);
  const query = search.query.trim();
  const key = JSON.stringify({ ...search, query });
  const [shown, setShown] = useState<Shown>({ ...first, key });
  const loading = key !== shown.key;
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  /** Enter pressed before the answer came, as a barcode reader does. */
  const early = useRef(false);
  // The store in use always comes first.
  const here = [store, ...stores.filter((s) => s.id !== store.id)];

  // On a phone this would open the keyboard over the parts.
  const hasMouse = () => window.matchMedia("(pointer: fine)").matches;
  useEffect(() => { if (hasMouse()) input.current?.focus(); }, []);

  function pick(part: PartRow) {
    onPick(part);
    if (hasMouse()) input.current?.select();
  }

  const arrive = useEffectEvent((found: CatalogRows | null) => {
    setShown({ rows: found?.rows ?? [], total: found?.total ?? 0, key, failed: !found });
    setActive(0);
    top.current?.scrollIntoView({ block: "nearest" });
    list.current?.parentElement?.scrollTo(0, 0);
    if (early.current && found?.rows.length === 1) pick(found.rows[0]);
    early.current = false;
  });
  useEffect(() => {
    if (!loading) return;
    let current = true;
    const timer = setTimeout(async () => {
      const found = await findParts(createClient(), store.id, JSON.parse(key));
      if (current) arrive(found);
    }, 150);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [loading, key, store.id]);

  const { rows, total, failed } = shown;
  const more = useEffectEvent(async () => {
    const next = await findParts(createClient(), store.id, JSON.parse(shown.key), rows.length);
    if (!next) return;
    setShown((now) => {
      if (now.key !== shown.key || now.rows.length !== rows.length) return now;
      const known = new Set(now.rows.map((part) => part.id));
      const fresh = next.rows.filter((part) => !known.has(part.id));
      // Nothing new means the list ended, even if the count says otherwise.
      return { ...now, rows: [...now.rows, ...fresh], total: fresh.length ? next.total : now.rows.length };
    });
  });
  const hasMore = !loading && rows.length < total;
  useEffect(() => {
    if (!hasMore || !end.current) return;
    const watcher = new IntersectionObserver(([entry]) => entry.isIntersecting && more());
    watcher.observe(end.current);
    return () => watcher.disconnect();
  }, [hasMore, rows.length, view]);

  function change(values: Partial<CatalogSearch>) {
    early.current = false;
    setSearch({ ...search, ...values });
  }
  function choose(next: CatalogView) {
    setView(next);
    keepView(next);
  }
  function move(index: number) {
    setActive(index);
    list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }
  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Enter") {
      if (loading) early.current = true;
      else if (query && rows[active]) pick(rows[active]);
    } else if (event.key === "ArrowDown") move(Math.min(active + 1, rows.length - 1));
    else if (event.key === "ArrowUp") move(Math.max(active - 1, 0));
    else return;
    event.preventDefault();
  }
  const setPhoto = (id: string, photo: string | null) =>
    setShown((now) => ({ ...now, rows: now.rows.map((part) => (part.id === id ? { ...part, photo } : part)) }));

  const viewButton = (value: CatalogView, label: string, Icon: typeof List) => (
    <button
      type="button" aria-label={label} title={label} aria-pressed={view === value} onClick={() => choose(value)}
      className={`grid h-full w-11 place-items-center rounded-lg md:w-9 ${view === value ? "bg-surface text-accent shadow-sm" : "text-muted hover:text-ink"}`}
    >
      <Icon size={18} aria-hidden />
    </button>
  );

  return (
    <div className="@container/catalog flex min-w-0 flex-1 flex-col lg:min-h-0">
      <div ref={top} className="scroll-mt-16" />
      <div className="sticky top-16 z-[5] flex flex-wrap items-center gap-2.5 border-b border-line bg-surface px-4 py-3 md:pl-6 lg:static">
        <div className="relative min-w-0 flex-1">
          <Search size={20} strokeWidth={1.8} aria-hidden className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            ref={input} type="search" autoComplete="off" className="field pl-11 md:min-h-11 md:text-base"
            aria-label="Nome ou código da peça" placeholder="Nome ou código"
            value={search.query} onChange={(e) => change({ query: e.target.value })} onKeyDown={onKeyDown}
          />
        </div>
        {/* In a small space the filters go under the search, and slide sideways on a phone. */}
        <div className="order-last -mx-4 flex w-[calc(100%+2rem)] gap-2.5 overflow-x-auto px-4 [scrollbar-width:none] @4xl/catalog:order-none @4xl/catalog:mx-0 @4xl/catalog:w-auto @4xl/catalog:overflow-visible @4xl/catalog:px-0">
          {groups.length > 0 && (
            <select aria-label="Grupo" className="field w-auto max-w-60 shrink-0 font-medium @4xl/catalog:hidden" value={search.group} onChange={(e) => change({ group: e.target.value })}>
              <option value="">Todos os grupos</option>
              {groups.map((group) => <option key={group} value={group}>{groupLabel(group)}</option>)}
            </select>
          )}
          <select aria-label="Ordem" className="field w-auto shrink-0 font-medium @4xl/catalog:min-h-11" value={search.sort} onChange={(e) => change({ sort: e.target.value as CatalogSearch["sort"] })}>
            {Object.entries(sorts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <label className="flex min-h-[46px] shrink-0 cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-[10px] border border-[#d3d4e0] px-3 text-sm font-medium transition-colors hover:border-[#a9abc0] has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent-strong has-focus-visible:outline-2 has-focus-visible:-outline-offset-1 has-focus-visible:outline-accent md:min-h-10 @4xl/catalog:min-h-11">
            <input type="checkbox" className="size-4 accent-accent" checked={search.inStock} onChange={(e) => change({ inStock: e.target.checked })} />
            Só com estoque
          </label>
        </div>
        <div role="group" aria-label="Como ver as peças" className="flex h-[46px] rounded-[10px] bg-[#eeeff4] p-1 md:h-11">
          {viewButton("list", "Ver em lista", List)}
          {viewButton("photos", "Ver com fotos grandes", LayoutGrid)}
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {groups.length > 0 && (
          <nav aria-label="Grupos" className="hidden w-52 shrink-0 overflow-y-auto border-r border-line bg-surface py-2 pl-3 pr-2 @4xl/catalog:block">
            {["", ...groups].map((group) => (
              <button
                key={group} type="button" aria-pressed={search.group === group} onClick={() => change({ group })}
                className={`flex min-h-9 w-full items-center rounded-lg px-3 py-1.5 text-left text-[13px] font-medium leading-snug transition-colors ${search.group === group ? "bg-accent-soft text-accent-strong" : "text-muted hover:bg-subtle hover:text-ink"}`}
              >
                {group ? groupLabel(group) : "Todos os grupos"}
              </button>
            ))}
          </nav>
        )}
        <div className={`@container/list relative min-w-0 flex-1 transition-opacity lg:overflow-y-auto ${view === "list" ? "bg-surface" : ""} ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
          {rows.length === 0 ? (
            <Empty icon={<PackageSearch size={22} strokeWidth={1.8} aria-hidden />} title={failed ? "A busca falhou" : "Nenhuma peça encontrada"}>
              {failed ? "Confira a internet." : search.group || search.inStock ? "Tire um filtro ou tente só uma parte do nome." : "Tente só uma parte do nome."}
            </Empty>
          ) : (
            <>
              {view === "list" && (
                <div aria-hidden className={`${columns} sticky top-0 z-[3] h-8 border-b border-line bg-subtle text-xs font-medium text-muted max-lg:hidden`}>
                  <span />
                  <span className="hidden @2xl/list:block">Código</span>
                  <span>{formatQuantity(total)} {total === 1 ? "peça" : "peças"}</span>
                  <span className="hidden @5xl/list:block">Fabricante</span>
                  {here.slice(0, 2).map((s) => <span key={s.id} className="hidden truncate text-right @2xl/list:block">{s.name}</span>)}
                  <span className="hidden text-right @2xl/list:block">Preço</span>
                </div>
              )}
              <ul ref={list} className={view === "list" ? "divide-y divide-line" : "grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 p-4 @5xl/list:grid-cols-[repeat(auto-fill,minmax(172px,1fr))]"}>
                {rows.map((part, index) => {
                  const props = { part, here, quantity: chosen.get(part.id), active: Boolean(query) && index === active, onPick: pick, onPhoto: setPhoto };
                  return view === "list" ? <PartLine key={part.id} {...props} /> : <PartCard key={part.id} {...props} />;
                })}
              </ul>
              {/* Tall, so the next parts are asked for before the seller gets to the end. */}
              <div ref={end} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[900px] max-h-full" />
              {hasMore && <p className="py-5 text-center text-sm text-muted">Buscando mais peças…</p>}
              {!hasMore && !loading && total > CATALOG_PAGE && <p className="py-5 text-center text-sm text-muted">Fim da lista: {formatQuantity(total)} peças.</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

type ItemProps = {
  part: PartRow; here: Store[]; quantity?: string; active: boolean;
  onPick: (part: PartRow) => void; onPhoto: (id: string, photo: string | null) => void;
};

/** How many are on the order, or the sign to add. */
const Mark = ({ quantity }: { quantity?: string }) => (
  <span aria-hidden className={`grid h-9 min-w-9 place-items-center rounded-lg px-1.5 text-sm font-bold tabular-nums ${quantity ? "bg-accent text-white" : "bg-accent-soft text-accent"}`}>
    {quantity || <Plus size={18} />}
  </span>
);
/** The whole row or card adds the part. */
const AddButton = ({ part, quantity, onPick, className = "" }: Pick<ItemProps, "part" | "quantity" | "onPick"> & { className?: string }) => (
  <button
    type="button" onClick={() => onPick(part)} aria-label={`Colocar ${part.name} no pedido${quantity ? `, já tem ${quantity}` : ""}`}
    className={`block w-full text-left font-medium [overflow-wrap:anywhere] after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent ${className}`}
  >
    {part.name}
  </button>
);

function PartLine({ part, here, quantity, active, onPick, onPhoto }: ItemProps) {
  const stock = here.slice(0, 2).map((s) => ({ ...s, quantity: part.stock[s.id]?.quantity ?? 0 }));
  return (
    <li className={`${columns} relative min-h-12 scroll-mt-8 py-1 transition-colors md:py-0.5 ${active ? "bg-accent-soft/70" : quantity ? "bg-accent-soft/35 hover:bg-accent-soft/60" : "hover:bg-subtle"}`}>
      <Preview part={part} here={here} onPick={onPick} onPhoto={onPhoto} className="relative z-[1] size-11 overflow-hidden rounded-lg md:size-10 border border-line transition-colors hover:border-accent">
        <PartPhoto photo={part.photo} name={part.name} small />
      </Preview>
      <span className="hidden text-[13px] tabular-nums text-muted @2xl/list:block">{part.code}</span>
      <div className="min-w-0">
        <AddButton part={part} quantity={quantity} onPick={onPick} className="text-sm leading-[1.3]" />
        <p className="flex flex-wrap gap-x-3 text-[13px] text-muted @2xl/list:hidden">
          <span className={hasPrice(part.price) ? "font-semibold text-ink" : ""}>{formatPrice(part.price)}</span>
          <span>{part.code}</span>
          {/* The other store only when it has the part. */}
          {stock.map((s, index) => (index === 0 || s.quantity > 0) && <span key={s.id} className={tone(s.quantity)}>{s.name} {formatQuantity(s.quantity)}</span>)}
        </p>
        {part.manufacturer_code && <p className="hidden truncate text-xs text-muted @2xl/list:block @5xl/list:hidden">{part.manufacturer_code}</p>}
      </div>
      <span className="hidden truncate text-[13px] text-muted @5xl/list:block">{part.manufacturer_code}</span>
      {stock.map((s, index) => (
        <span key={s.id} className={`hidden text-right text-sm tabular-nums @2xl/list:block ${tone(s.quantity)} ${index === 0 && s.quantity > 0 ? "font-semibold" : ""}`}>{formatQuantity(s.quantity)}</span>
      ))}
      <span className={`hidden whitespace-nowrap text-right tabular-nums @2xl/list:block ${hasPrice(part.price) ? "font-semibold" : "text-sm text-muted"}`}>{formatPrice(part.price)}</span>
      <Mark quantity={quantity} />
    </li>
  );
}

function PartCard({ part, here, quantity, active, onPick, onPhoto }: ItemProps) {
  const inStore = part.stock[here[0].id]?.quantity ?? 0;
  return (
    <li className={`relative flex flex-col overflow-hidden rounded-card border bg-surface transition-colors ${active || quantity ? "border-accent" : "border-line hover:border-[#a9abc0]"}`}>
      <div className="aspect-[4/3] border-b border-line"><PartPhoto photo={part.photo} name={part.name} small /></div>
      <Preview part={part} here={here} onPick={onPick} onPhoto={onPhoto} className="absolute right-1.5 top-1.5 z-[1] grid size-10 place-items-center md:size-8 rounded-lg bg-surface/95 text-muted shadow-sm hover:text-accent">
        <Expand size={16} aria-hidden />
      </Preview>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <AddButton part={part} quantity={quantity} onPick={onPick} className="text-[13px] leading-snug" />
        <p className="flex justify-between gap-2 text-[13px] text-muted">
          <span>{part.code}</span> <span className={tone(inStore)}>{inStore === 0 ? "Sem estoque" : `Estoque ${formatQuantity(inStore)}`}</span>
        </p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          <span className={`tabular-nums ${hasPrice(part.price) ? "text-base font-bold tracking-[-0.02em]" : "text-sm text-muted"}`}>{formatPrice(part.price)}</span>
          <Mark quantity={quantity} />
        </div>
      </div>
    </li>
  );
}

type PreviewProps = Pick<ItemProps, "part" | "here" | "onPick" | "onPhoto">;

/** The photo in a good size and what the part fits, to be sure it is the right one. */
function Preview({ className, children, ...props }: PreviewProps & { className: string; children: ReactNode }) {
  const { part } = props;
  return (
    <Dialog
      trigger={children} label={`Ver ${part.name}`} className={className} title={part.name} wide
      hint={[part.code, part.manufacturer_code, part.group_name && groupLabel(part.group_name)].filter(Boolean).join(" · ")}
    >
      <PreviewBody {...props} />
    </Dialog>
  );
}

function PreviewBody({ part, here, onPick, onPhoto }: PreviewProps) {
  const close = useCloseDialog();
  return (
    <div className="grid gap-6 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        <p className="text-[28px] font-bold leading-none tracking-[-0.03em] tabular-nums">{hasPrice(part.price) ? formatMoney(part.price) : "Sem preço"}</p>
        <dl className="divide-y divide-line border-y border-line text-sm">
          {here.map((s) => {
            const quantity = part.stock[s.id]?.quantity ?? 0;
            return (
              <div key={s.id} className="flex justify-between gap-4 py-2.5">
                <dt className="text-muted">Estoque na {s.name}</dt><dd className={`font-semibold tabular-nums ${tone(quantity)}`}>{formatQuantity(quantity)} {part.unit}</dd>
              </div>
            );
          })}
        </dl>
        {part.notes && <p className="whitespace-pre-line text-sm"><span className="block text-muted">Onde serve e observações</span>{part.notes}</p>}
        <button type="submit" className="btn btn-primary mt-auto w-full" onClick={() => { onPick(part); close?.(); }}><Plus size={18} aria-hidden /> Colocar no pedido</button>
      </div>
      {/* Seen first but reached second, so Enter adds the part. */}
      <div className="order-first"><PhotoField photo={part.photo} name={part.name} part={part.id} onChange={(photo) => onPhoto(part.id, photo)} /></div>
    </div>
  );
}
