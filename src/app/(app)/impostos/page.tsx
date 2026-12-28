import { CircleCheck, FileSpreadsheet } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Dialog } from "@/components/dialog";
import { Filters, Pages } from "@/components/list-controls";
import { SearchBox } from "@/components/search-box";
import { TaxReview, TaxSheet } from "@/components/tax-review";
import { Empty, ListTop, PageHeader, Panel } from "@/components/ui";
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
      <PageHeader
        title="Impostos"
        action={
          <Dialog wide trigger={<><FileSpreadsheet size={17} aria-hidden /> Fazer por planilha</>} title="Fazer por planilha" hint="Para o contador preencher no Excel." icon={<FileSpreadsheet size={19} aria-hidden />}>
            <TaxSheet />
          </Dialog>
        }
      >
        O NCM diz ao governo que tipo de produto é a peça. Sem ele, a peça não sai em nota fiscal. Quem define é o contador.
      </PageHeader>
      <Panel
        top={<ListTop search={<SearchBox placeholder="Nome ou código" />}><Filters path="/impostos" search={search} options={filters} /></ListTop>}
        footer={<Pages path="/impostos" search={search} total={count ?? 0} size={SIZE} />}
      >
        {parts.length === 0 ? (
          <Empty icon={<CircleCheck size={22} strokeWidth={1.8} aria-hidden />} title="Nenhuma peça aqui">{search.query ? "Tente só uma parte do nome." : "Não falta nada nesta lista."}</Empty>
        ) : (
          <TaxReview
            // A new page or filter starts with nothing selected.
            key={JSON.stringify(search)}
            accountant={session.profile.role === "accountant"}
            parts={parts.map(({ id, code, name, group_name, part_taxes: tax }) => ({ id, code, name, group: group_name, ncm: tax!.ncm, status: tax!.status }))}
          />
        )}
      </Panel>
    </>
  );
}
