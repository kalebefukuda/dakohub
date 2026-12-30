import { ClipboardCheck } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CountRow } from "@/components/count-row";
import { Filters, Pages } from "@/components/list-controls";
import { SearchBox } from "@/components/search-box";
import { Empty, ListTop, PageHeader, Panel } from "@/components/ui";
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
      <PageHeader title="Contagem">
        Conte uma prateleira por vez. Dá para parar e continuar outro dia: a peça que falta contar continua vendendo.
      </PageHeader>
      {progress && (
        <div className="card mb-5 px-4 py-4">
          <p className="mb-2.5 flex items-baseline justify-between gap-4">
            <span className="text-muted">{formatQuantity(progress.counted)} de {formatQuantity(progress.active_parts)} peças contadas na {session.store.name}</span>
            <strong className="tabular-nums">{Math.floor(share)}%</strong>
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-accent" style={{ width: `${share}%` }} />
          </div>
        </div>
      )}
      <Panel
        top={
          <ListTop search={<SearchBox placeholder="Nome ou código" />}>
            <Filters path="/contagem" search={search} options={[["uncounted", "Falta contar"], ["negative", "Estoque negativo"], ["active", "Todas"]]} />
          </ListTop>
        }
        footer={<Pages path="/contagem" search={search} total={total} size={PAGE_SIZE} />}
      >
        {rows.length === 0 ? (
          <Empty icon={<ClipboardCheck size={22} strokeWidth={1.8} aria-hidden />} title="Nada para contar aqui">Mude o filtro para ver as outras peças.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((part) => (
              <CountRow
                key={part.id}
                part={{ id: part.id, code: part.code, name: part.name, unit: part.unit, photo: part.photo, group: part.group_name }}
                store={session.store.id}
                current={part.stock[session.store.id]?.quantity ?? 0}
              />
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
