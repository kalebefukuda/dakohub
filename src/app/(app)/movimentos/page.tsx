import { ArrowLeftRight } from "lucide-react";
import type { Metadata } from "next";
import { Pages } from "@/components/list-controls";
import { MovementList } from "@/components/movement-list";
import { Empty, PageHeader, Panel } from "@/components/ui";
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
    .select("*, parts(code, name, photo, group_name)", { count: "exact" })
    .eq("store_id", store.id)
    .neq("kind", "import")
    .order("id", { ascending: false })
    .range(start, start + SIZE - 1);
  if (error) throw error;

  return (
    <>
      <PageHeader title="Histórico">Tudo que mudou no estoque da {store.name}, com data e quem fez.</PageHeader>
      <Panel footer={<Pages path="/movimentos" search={search} total={count ?? 0} size={SIZE} />}>
        {data.length ? (
          <MovementList movements={data} storeNames={new Map(stores.map((s) => [s.id, s.name]))} />
        ) : (
          <Empty icon={<ArrowLeftRight size={22} strokeWidth={1.8} aria-hidden />} title="Nenhuma mudança ainda">As contagens, ajustes e trocas entre lojas aparecem aqui.</Empty>
        )}
      </Panel>
    </>
  );
}
