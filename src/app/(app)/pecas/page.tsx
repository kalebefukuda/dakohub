import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Filters, Pages } from "@/components/list-controls";
import { SearchBox } from "@/components/search-box";
import { Empty, PageHeader } from "@/components/ui";
import { formatPrice, formatQuantity, hasPrice } from "@/lib/format";
import { PAGE_SIZE, readSearch, searchParts } from "@/lib/parts";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Peças" };

const filters: [string, string][] = [
  ["active", "Todas"],
  ["in_stock", "Com estoque"],
  ["low", "Estoque baixo"],
  ["negative", "Estoque negativo"],
  ["no_price", "Sem preço"],
];

export default async function PartsPage({ searchParams }: PageProps<"/pecas">) {
  const session = await getSession();
  const search = readSearch(await searchParams);
  const { rows, total } = await searchParts(session, search);
  const owner = session.profile.role === "owner";
  // The store in use always comes first.
  const stores = [session.store, ...session.stores.filter((s) => s.id !== session.store.id)];

  return (
    <>
      <PageHeader
        title="Peças"
        action={owner && (
          <Link className="btn btn-quiet" href="/pecas/nova"><Plus size={18} aria-hidden /> Nova peça</Link>
        )}
      />
      <SearchBox placeholder="Nome, código da loja ou do fabricante" />
      <Filters path="/pecas" search={search} options={owner ? [...filters, ["inactive", "Inativas"]] : filters} />

      {rows.length === 0 ? (
        <Empty title="Nenhuma peça encontrada">
          {search.query ? "Tente só uma parte do nome, ou confira o código." : "Não há peças neste filtro."}
        </Empty>
      ) : (
        <div className="card overflow-hidden">
          <div aria-hidden className="hidden grid-cols-[72px_minmax(0,1fr)_120px_96px_96px] gap-4 border-b border-line px-5 py-3 text-sm text-muted md:grid">
            <span>Código</span><span>Peça</span><span className="text-right">Preço</span>
            {stores.map((s) => <span key={s.id} className="text-right">{s.name}</span>)}
          </div>
          <ul className="divide-y divide-line">
            {rows.map((part) => (
              <li key={part.id}>
                <Link
                  href={`/pecas/${part.id}`}
                  className="grid gap-x-4 gap-y-1 px-4 py-3.5 transition-colors -outline-offset-2 hover:bg-canvas md:grid-cols-[72px_minmax(0,1fr)_120px_96px_96px] md:items-center md:px-5"
                >
                  <span className="text-sm tabular-nums text-muted">{part.code}</span>
                  <span className="min-w-0">
                    <span className="block font-medium [overflow-wrap:anywhere]">{part.name}</span>
                    {part.manufacturer_code && (
                      <span className="text-sm text-muted">Fabricante {part.manufacturer_code}</span>
                    )}
                  </span>
                  <span className="mt-1 flex items-baseline justify-between gap-4 md:contents">
                    <span className={`tabular-nums md:text-right ${hasPrice(part.price) ? "font-semibold" : "text-muted"}`}>
                      {formatPrice(part.price)}
                    </span>
                    <span className="flex gap-4 md:contents">
                      {stores.map((s, index) => {
                        const quantity = part.stock[s.id]?.quantity ?? 0;
                        return (
                          <span
                            key={s.id}
                            className={`tabular-nums md:text-right ${quantity < 0 ? "text-danger" : index || !quantity ? "text-muted" : "font-semibold"}`}
                          >
                            <span className="font-normal text-muted md:sr-only">{s.name} </span>
                            {formatQuantity(quantity)}
                          </span>
                        );
                      })}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {total > 0 && <p className="mt-4 text-sm text-muted">{formatQuantity(total)} {total === 1 ? "peça" : "peças"}</p>}
      <Pages path="/pecas" search={search} total={total} size={PAGE_SIZE} />
    </>
  );
}
