import Link from "next/link";

type Search = { query: string; filter: string; page: number };

function href(path: string, { query, filter, page }: Search) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (filter) params.set("filtro", filter);
  if (page > 1) params.set("pagina", String(page));
  return `${path}?${params}`;
}

export function Filters({ path, search, options }: { path: string; search: Search; options: [string, string][] }) {
  return (
    <div className="-mx-4 my-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:px-0">
      {options.map(([value, label]) => (
        <Link
          key={value}
          href={href(path, { ...search, filter: value, page: 1 })}
          aria-current={search.filter === value ? "true" : undefined}
          className={`flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors ${
            search.filter === value ? "border-ink bg-ink text-white" : "border-line bg-surface text-muted hover:text-ink"
          }`}
        >
          {label}
        </Link>
      ))}
    </div>
  );
}

export function Pages({ path, search, total, size }: { path: string; search: Search; total: number; size: number }) {
  const last = Math.ceil(total / size);
  if (last <= 1) return null;
  return (
    <nav aria-label="Páginas" className="mt-5 flex items-center justify-between gap-4 text-sm text-muted">
      {search.page > 1 ? (
        <Link className="btn btn-quiet text-ink" href={href(path, { ...search, page: search.page - 1 })}>Anterior</Link>
      ) : <span />}
      <span>Página {search.page} de {last}</span>
      {search.page < last ? (
        <Link className="btn btn-quiet text-ink" href={href(path, { ...search, page: search.page + 1 })}>Próxima</Link>
      ) : <span />}
    </nav>
  );
}
