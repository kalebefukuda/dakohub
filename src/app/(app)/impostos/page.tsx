import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Filters, Pages } from "@/components/list-controls";
import { SearchBox } from "@/components/search-box";
import { TaxReview, TaxSheet } from "@/components/tax-review";
import { Empty, PageHeader } from "@/components/ui";
import { formatQuantity } from "@/lib/format";
import { readSearch } from "@/lib/parts";
import { getSession } from "@/lib/session";
import { filters, taxQuery } from "./query";

export const metadata: Metadata = { title: "Impostos" };
const SIZE = 50;

export default async function TaxesPage({ searchParams }: PageProps<"/impostos">) {
  const session = await getSession();
  if (session.profile.role === "employee") redirect("/pecas");
  const search = readSearch(await searchParams, filters[0][0]);
  const start = (search.page - 1) * SIZE;
  const { data: parts, count, error } = await taxQuery(session, search.filter, search.query).range(start, start + SIZE - 1);
  if (error) throw error;

  return (
    <>
      <PageHeader title="Impostos">
        O NCM é o número que diz ao governo que tipo de produto é a peça. Sem ele, a peça não pode sair em nota fiscal. Quem define é o contador.
      </PageHeader>
      <TaxSheet />
      <SearchBox placeholder="Nome ou código da peça" />
      <Filters path="/impostos" search={search} options={filters} />
      {parts.length === 0 ? (
        <Empty title="Nenhuma peça aqui">{search.query ? "Tente só uma parte do nome." : "Não falta nada nesta lista."}</Empty>
      ) : (
        <>
          <p className="mb-3 text-sm text-muted">{formatQuantity(count ?? 0)} {count === 1 ? "peça" : "peças"}</p>
          <TaxReview
            // A new page or filter starts with nothing selected.
            key={JSON.stringify(search)}
            accountant={session.profile.role === "accountant"}
            parts={parts.map(({ id, code, name, group_name, part_taxes: tax }) => ({ id, code, name, group: group_name, ncm: tax!.ncm, status: tax!.status }))}
          />
        </>
      )}
      <Pages path="/impostos" search={search} total={count ?? 0} size={SIZE} />
    </>
  );
}
