import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { formatQuantity } from "@/lib/format";

type Search = { query: string; filter: string; page: number };

function href(path: string, { query, filter, page }: Search) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (filter) params.set("filtro", filter);
  if (page > 1) params.set("pagina", String(page));
  return `${path}?${params}`;
}

/** Tabs over a list. The number says how many are waiting there. */
export function Filters({ path, search, options }: { path: string; search: Search; options: [value: string, label: string, count?: number][] }) {
  return (
    <div className="flex min-w-0 gap-1 overflow-x-auto px-2 [scrollbar-width:none] md:px-3">
      {options.map(([value, label, count]) => {
        const current = search.filter === value;
        return (
          <Link
            key={value}
            href={href(path, { ...search, filter: value, page: 1 })}
            aria-current={current ? "true" : undefined}
            className={`-mb-px flex h-12 shrink-0 items-center gap-2 border-b-2 px-2.5 text-sm font-medium transition-colors ${
              current ? "border-accent text-accent-strong" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {label}
            {Boolean(count) && <span className={`rounded-full px-2 text-xs leading-5 tabular-nums ${current ? "bg-accent-soft" : "bg-[#eeeff4]"}`}>{formatQuantity(count!)}</span>}
          </Link>
        );
      })}
    </div>
  );
}

/** Foot of a list: how many there are, and the way to the others. */
export function Pages({ path, search, total, size }: { path: string; search: Search; total: number; size: number }) {
  const last = Math.ceil(total / size);
  if (total === 0) return null;
  const from = (search.page - 1) * size;
  const arrow = (page: number, label: string, Icon: typeof ChevronLeft) => {
    const style = "grid size-10 place-items-center rounded-lg border border-line bg-surface md:size-8";
    return page < 1 || page > last
      ? <span aria-hidden className={`${style} opacity-40`}><Icon size={16} /></span>
      : <Link aria-label={label} className={`${style} text-ink hover:border-[#a9abc0]`} href={href(path, { ...search, page })}><Icon size={16} aria-hidden /></Link>;
  };
  return (
    <nav aria-label="Páginas" className="flex min-h-12 items-center justify-between gap-4 border-t border-line bg-subtle px-4 py-2 text-[13px] tabular-nums text-muted md:px-5">
      <span>{last > 1 ? `${formatQuantity(from + 1)} a ${formatQuantity(Math.min(from + size, total))} de ${formatQuantity(total)}` : `${formatQuantity(total)} no total`}</span>
      {last > 1 && (
        <span className="flex items-center gap-2">
          {arrow(search.page - 1, "Página anterior", ChevronLeft)}
          {search.page} de {last}
          {arrow(search.page + 1, "Próxima página", ChevronRight)}
        </span>
      )}
    </nav>
  );
}
