import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CountRow } from "@/components/count-row";
import { Filters, Pages } from "@/components/list-controls";
import { SearchBox } from "@/components/search-box";
import { Empty, PageHeader } from "@/components/ui";
import { formatQuantity } from "@/lib/format";
import { PAGE_SIZE, readSearch, searchParts } from "@/lib/parts";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Contagem" };

export default async function CountPage({ searchParams }: PageProps<"/contagem">) {
  const session = await getSession();
  if (session.profile.role === "accountant") redirect("/pecas");
  const search = readSearch(await searchParams, "uncounted");
  const [{ rows, total }, { data: summary }] = await Promise.all([
    searchParts(session, search),
    session.supabase.rpc("store_summary"),
  ]);
  const progress = summary?.find((s) => s.store_id === session.store.id);
  const share = progress?.active_parts ? (progress.counted / progress.active_parts) * 100 : 0;

  return (
    <>
      <PageHeader title={`Contagem: ${session.store.name}`}>
        Conte aos poucos, uma prateleira por vez. A peça que ainda não foi contada continua valendo normalmente.
      </PageHeader>
      {progress && (
        <div className="mb-7">
          <div className="h-2 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-accent" style={{ width: `${share}%` }} />
          </div>
          <p className="mt-2 text-sm text-muted">
            {formatQuantity(progress.counted)} de {formatQuantity(progress.active_parts)} peças contadas
          </p>
        </div>
      )}
      <SearchBox placeholder="Nome ou código da peça" />
      <Filters path="/contagem" search={search} options={[["uncounted", "Falta contar"], ["negative", "Estoque negativo"], ["active", "Todas"]]} />
      {rows.length === 0 ? (
        <Empty title="Nada para contar aqui">Mude o filtro para ver as outras peças.</Empty>
      ) : (
        <ul className="card divide-y divide-line">
          {rows.map((part) => (
            <CountRow
              key={part.id}
              part={{ id: part.id, code: part.code, name: part.name, unit: part.unit }}
              store={session.store.id}
              current={part.stock[session.store.id]?.quantity ?? 0}
            />
          ))}
        </ul>
      )}
      <Pages path="/contagem" search={search} total={total} size={PAGE_SIZE} />
    </>
  );
}
