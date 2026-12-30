"use client";

import { ArrowDownUp, Boxes, Factory, PackageSearch, Plus, Search, Shapes, Store as StoreIcon, Tag, X, type LucideIcon } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CATALOG_PAGE, findParts, sorts, startSearch, type CatalogRows, type CatalogSearch } from "@/lib/catalog";
import { formatMoney, formatPrice, formatQuantity, hasPrice, partName } from "@/lib/format";
import type { PartRow } from "@/lib/parts";
import type { Store } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";
import { Dialog, useCloseDialog } from "./dialog";
import { FilterMenu } from "./filter-menu";
import { PartPhoto, PhotoField } from "./part-photo";
import { Code, Empty, StockCount } from "./ui";

type Props = {
  store: Store; stores: Store[]; first: CatalogRows; groups: string[];
  /** How many of each part are already on the order. */
  chosen: Map<string, string>;
  onPick: (part: PartRow) => void;
};
type Shown = CatalogRows & { key: string; failed?: boolean; /** The last page asked for did not come. */ stuck?: boolean };

const tone = (quantity: number) => (quantity > 0 ? "" : quantity < 0 ? "text-danger" : "text-[#8b8da1]");
/** A table when there is room. In a small space, only the part and the button. */
const columns =
  "grid grid-cols-[minmax(0,1fr)_60px] @3xl/list:grid-cols-[minmax(0,1fr)_84px_84px_104px_44px] @min-[56rem]/list:grid-cols-[minmax(0,1fr)_128px_88px_88px_112px_44px] @7xl/list:grid-cols-[minmax(0,1fr)_230px_170px_104px_104px_128px_48px]";
const cell = "min-w-0 items-center border-line px-3 @3xl/list:border-l";
/** From which width each column shows up. */
const wide = "hidden @3xl/list:flex", wider = "hidden @min-[56rem]/list:flex", widest = "hidden @7xl/list:flex";

/** Every part of the store, ready to be tapped into the order. */
export function PartCatalog({ store, stores, first, groups, chosen, onPick }: Props) {
  const [search, setSearch] = useState(startSearch);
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
    if (!next) return setShown((now) => (now.key === shown.key ? { ...now, stuck: true } : now));
    setShown((now) => {
      if (now.key !== shown.key || now.rows.length !== rows.length) return now;
      const known = new Set(now.rows.map((part) => part.id));
      const fresh = next.rows.filter((part) => !known.has(part.id));
      // Nothing new means the list ended, even if the count says otherwise.
      return { ...now, stuck: false, rows: [...now.rows, ...fresh], total: fresh.length ? next.total : now.rows.length };
    });
  });
  const hasMore = !loading && rows.length < total;
  useEffect(() => {
    if (!hasMore || shown.stuck || !end.current) return;
    const watcher = new IntersectionObserver(([entry]) => entry.isIntersecting && more());
    watcher.observe(end.current);
    return () => watcher.disconnect();
  }, [hasMore, shown.stuck, rows.length]);

  function change(values: Partial<CatalogSearch>) {
    early.current = false;
    setSearch({ ...search, ...values });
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

  const other = here[1];
  const stockFilters = [
    { value: "in_stock", label: `Tem na ${store.name}` },
    ...(other ? [{ value: "elsewhere", label: `Tem na ${other.name}` }, { value: "anywhere", label: "Tem em qualquer loja" }] : []),
  ];
  const filtered = search.groups.length > 0 || search.stock !== "";

  return (
    <div className="flex min-w-0 flex-1 flex-col lg:min-h-0 lg:px-5 lg:pb-4">
      <div ref={top} className="scroll-mt-14" />
      <div className="sticky top-14 z-[5] flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line bg-surface px-4 py-3 lg:static lg:border-0 lg:px-0 lg:py-4">
        <h2 className="flex items-baseline gap-2.5 text-xl font-semibold tracking-[-0.03em] max-md:sr-only lg:max-xl:sr-only">
          Peças <span role="status" className={`text-[13px] font-normal tabular-nums tracking-normal text-muted ${loading ? "opacity-0" : ""}`}>{formatQuantity(total)}<span className="sr-only"> {total === 1 ? "peça" : "peças"}</span></span>
        </h2>
        <div role="search" aria-label="Escolher peças" className="flex min-w-0 flex-1 items-center justify-end gap-2 max-sm:flex-wrap">
          <div className="relative min-w-40 flex-1 max-sm:basis-full xl:max-w-[340px]">
            <Search size={16} strokeWidth={1.9} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              ref={input} type="search" autoComplete="off" className="field control pl-9 pr-9 [&::-webkit-search-cancel-button]:appearance-none"
              aria-label="Nome ou código da peça" placeholder="Nome ou código da peça"
              value={search.query} onChange={(e) => change({ query: e.target.value })} onKeyDown={onKeyDown}
            />
            {search.query && <button type="button" aria-label="Limpar a busca" className="absolute inset-y-0 right-0.5 grid w-9 place-items-center text-muted hover:text-ink" onClick={() => { change({ query: "" }); input.current?.focus(); }}><X size={15} aria-hidden /></button>}
          </div>
          <div className="flex min-w-0 gap-2 max-sm:w-full">
            {groups.length > 0 && (
              <FilterMenu label="Grupo" icon={Shapes} multiple options={groups.map((group) => ({ value: group, label: partName(group) }))} chosen={search.groups} onChange={(next) => change({ groups: next })} />
            )}
            <FilterMenu label="Estoque" icon={Boxes} options={stockFilters} chosen={search.stock ? [search.stock] : []} onChange={([stock = ""]) => change({ stock: stock as CatalogSearch["stock"] })} />
            <FilterMenu
              label="Ordem" icon={ArrowDownUp} short normal={startSearch.sort} options={Object.entries(sorts).map(([value, label]) => ({ value, label }))}
              chosen={[search.sort]} onChange={([sort]) => change({ sort: sort as CatalogSearch["sort"] })}
            />
            {filtered && <button type="button" className="px-1.5 text-[13px] font-medium text-muted hover:text-ink max-sm:hidden" onClick={() => change({ groups: [], stock: "" })}>Limpar</button>}
          </div>
        </div>
      </div>

      <div className={`@container/list relative min-w-0 flex-1 bg-surface transition-opacity lg:min-h-0 lg:overflow-y-auto lg:rounded-card lg:border lg:border-line ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
        {rows.length === 0 ? (
          <Empty icon={<PackageSearch size={22} strokeWidth={1.8} aria-hidden />} title={failed ? "A busca falhou" : "Nenhuma peça encontrada"}>
            {failed ? "Confira a internet." : filtered ? "Tire um filtro ou tente só uma parte do nome." : "Tente só uma parte do nome."}
          </Empty>
        ) : (
          // The mark for the end has to follow the list, not the box that scrolls.
          <div className="relative">
            <div aria-hidden className="top-0 z-[3] hidden border-b border-line bg-subtle text-xs font-semibold lg:sticky @3xl/list:block">
              <div className={`${columns} h-9`}>
                <Head show="flex">Código / Peça</Head>
                <Head icon={Shapes} show={widest}>Grupo</Head>
                <Head icon={Factory} show={wider}>Fabricante</Head>
                {here.slice(0, 2).map((s) => <Head key={s.id} icon={StoreIcon} show={wide}>{s.name}</Head>)}
                <Head icon={Tag} show={wide} right>Preço</Head>
                <span className={`${cell} ${wide}`} />
              </div>
            </div>
            <ul ref={list} className="divide-y divide-line">
              {rows.map((part, index) => (
                <PartLine key={part.id} part={part} here={here} quantity={chosen.get(part.id)} active={Boolean(query) && index === active} onPick={pick} onPhoto={setPhoto} />
              ))}
            </ul>
            {/* Tall, so the next parts are asked for before the seller gets to the end. */}
            <div ref={end} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[900px] max-h-full" />
            {hasMore && (
              <div className="border-t border-line py-4 text-center text-sm text-muted">
                {shown.stuck ? <>As outras peças não vieram. <button type="button" className="link relative" onClick={() => setShown({ ...shown, stuck: false })}>Tentar de novo</button></> : "Buscando mais peças…"}
              </div>
            )}
            {!hasMore && !loading && total > CATALOG_PAGE && <p className="border-t border-line py-4 text-center text-sm text-muted">Fim da lista: {formatQuantity(total)} peças.</p>}
          </div>
        )}
      </div>
    </div>
  );
}

function Head({ icon: Icon, show, right, children }: { icon?: LucideIcon; show: string; right?: boolean; children: ReactNode }) {
  return (
    <span className={`${cell} ${show} gap-1.5 first:!border-l-0 first:pl-4 ${right ? "justify-end" : ""}`}>
      {Icon && <Icon size={14} strokeWidth={1.9} className="shrink-0 text-muted" />} <span className="truncate">{children}</span>
    </span>
  );
}

type ItemProps = {
  part: PartRow; here: Store[]; quantity?: string; active: boolean;
  onPick: (part: PartRow) => void; onPhoto: (id: string, photo: string | null) => void;
};

function PartLine({ part, here, quantity, active, onPick, onPhoto }: ItemProps) {
  const name = partName(part.name);
  const stock = here.slice(0, 2).map((s) => ({ ...s, quantity: part.stock[s.id]?.quantity ?? 0 }));
  return (
    <li className={`${columns} group relative min-h-14 scroll-mt-9 transition-colors @3xl/list:h-10 @3xl/list:min-h-0 ${active ? "bg-accent-soft" : quantity ? "bg-accent-soft/45 hover:bg-accent-soft/80" : "hover:bg-subtle"}`}>
      <div className={`${cell} flex gap-3 !border-l-0 py-1.5 pl-4 @3xl/list:gap-2.5 @3xl/list:py-0`}>
        <span className={wide}><Code>{part.code}</Code></span>
        <Preview part={part} here={here} onPick={onPick} onPhoto={onPhoto} className="relative z-[1] size-11 shrink-0 overflow-hidden rounded-[10px] ring-1 ring-line transition-shadow hover:ring-2 hover:ring-accent @3xl/list:size-7 @3xl/list:rounded-[7px]">
          <PartPhoto photo={part.photo} name={part.name} group={part.group_name} small />
        </Preview>
        <div className="min-w-0 flex-1">
          {/* The whole row adds the part. */}
          <button
            type="button" onClick={() => onPick(part)} aria-label={`Colocar ${name} no pedido${quantity ? `, já tem ${quantity}` : ""}`}
            className="block w-full text-left text-sm font-medium leading-[1.3] [overflow-wrap:anywhere] after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent @3xl/list:line-clamp-2 @3xl/list:text-[13px] @3xl/list:leading-[1.25]"
          >
            {name}
          </button>
          <p className="flex flex-wrap gap-x-3 text-[13px] text-muted @3xl/list:hidden">
            <span className={hasPrice(part.price) ? "font-semibold text-ink" : ""}>{formatPrice(part.price)}</span>
            <span>{part.code}</span>
            {/* The other store only when it has the part. */}
            {stock.map((s, index) => (index === 0 || s.quantity > 0) && <span key={s.id} className={tone(s.quantity)}>{s.name} {formatQuantity(s.quantity)}</span>)}
          </p>
        </div>
      </div>
      <span className={`${cell} ${widest} text-[13px]`}><span className="truncate">{part.group_name ? partName(part.group_name) : "—"}</span></span>
      <span className={`${cell} ${wider} text-[13px]`}><span className="truncate">{part.manufacturer_code ?? "—"}</span></span>
      {stock.map((s) => <span key={s.id} className={`${cell} ${wide} text-[13px]`}><StockCount quantity={s.quantity} /></span>)}
      <span className={`${cell} ${wide} justify-end whitespace-nowrap text-[13px] tabular-nums ${hasPrice(part.price) ? "font-medium" : "text-muted"}`}>{formatPrice(part.price)}</span>
      {/* How many are on the order, or the sign to add. */}
      <span aria-hidden className="grid items-center justify-items-center border-line @3xl/list:border-l">
        <span className={`grid h-9 min-w-9 place-items-center rounded-lg px-1.5 text-sm font-semibold tabular-nums transition-colors @3xl/list:h-6 @3xl/list:min-w-6 @3xl/list:rounded-md @3xl/list:text-xs ${quantity ? "bg-accent text-white" : "text-[#8b8da1] group-hover:bg-accent group-hover:text-white max-lg:bg-accent-soft max-lg:text-accent"}`}>
          {quantity || <Plus size={16} />}
        </span>
      </span>
    </li>
  );
}

type PreviewProps = Pick<ItemProps, "part" | "here" | "onPick" | "onPhoto">;

/** The photo in a good size and what the part fits, to be sure it is the right one. */
function Preview({ className, children, ...props }: PreviewProps & { className: string; children: ReactNode }) {
  const { part } = props;
  return (
    <Dialog
      trigger={children} label={`Ver ${partName(part.name)}`} className={className} title={partName(part.name)} wide
      hint={[part.code, part.manufacturer_code, part.group_name && partName(part.group_name)].filter(Boolean).join(" · ")}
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
