import type { Metadata } from "next";
import { Pages } from "@/components/list-controls";
import { MovementList } from "@/components/movement-list";
import { Empty, PageHeader } from "@/components/ui";
import { readSearch } from "@/lib/parts";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Histórico" };
const SIZE = 50;

export default async function MovementsPage({ searchParams }: PageProps<"/movimentos">) {
  const { supabase, stores, store } = await getSession();
  const search = readSearch(await searchParams, "");
  const start = (search.page - 1) * SIZE;
  const { data, count, error } = await supabase
    .from("stock_movements")
    .select("*, parts(code, name)", { count: "exact" })
    .eq("store_id", store.id)
    .neq("kind", "import")
    .order("id", { ascending: false })
    .range(start, start + SIZE - 1);
  if (error) throw error;

  return (
    <>
      <PageHeader title={`Histórico: ${store.name}`}>Tudo que mudou no estoque, com data e quem fez.</PageHeader>
      {data.length ? (
        <MovementList movements={data} storeNames={new Map(stores.map((s) => [s.id, s.name]))} />
      ) : (
        <Empty title="Nenhuma mudança ainda">As contagens, ajustes e trocas entre lojas aparecem aqui.</Empty>
      )}
      <Pages path="/movimentos" search={search} total={count ?? 0} size={SIZE} />
    </>
  );
}
