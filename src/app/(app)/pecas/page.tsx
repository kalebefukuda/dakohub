import { PackageSearch, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Filters, Pages } from "@/components/list-controls";
import { SearchBox } from "@/components/search-box";
import { Badge, Cell, Empty, ListTop, PageHeader, Panel, Row, RowLink, Sub, Table } from "@/components/ui";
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
          <Link className="btn btn-primary" href="/pecas/nova"><Plus size={18} aria-hidden /> Nova peça</Link>
        )}
      >
        O cadastro é o mesmo nas duas lojas. O que muda é a quantidade.
      </PageHeader>
      <Panel
        top={
          <ListTop search={<SearchBox placeholder="Nome ou código" />}>
            <Filters path="/pecas" search={search} options={owner ? [...filters, ["inactive", "Inativas"]] : filters} />
          </ListTop>
        }
        footer={<Pages path="/pecas" search={search} total={total} size={PAGE_SIZE} />}
      >
        {rows.length === 0 ? (
          <Empty icon={<PackageSearch size={22} strokeWidth={1.8} aria-hidden />} title="Nenhuma peça encontrada">
            {search.query ? "Tente só uma parte do nome, ou confira o código." : "Não há peças neste filtro."}
          </Empty>
        ) : (
          <Table
            columns={[
              { label: "Peça" },
              { label: "Código", width: "w-24", wide: true },
              { label: "Fabricante", width: "w-44", wide: true },
              { label: "Preço", width: "w-28", right: true, wide: true },
              ...stores.map((s, index) => ({ label: s.name, width: "w-24", right: true, wide: index > 0 })),
            ]}
          >
            {rows.map((part) => {
              const other = part.stock[stores[1]?.id]?.quantity ?? 0;
              return (
                <Row key={part.id} link>
                  <Cell>
                    <RowLink href={`/pecas/${part.id}`}>{part.name}</RowLink>
                    <Sub phone><span className="font-medium text-ink">{formatPrice(part.price)}</span> · {part.code}{stores[1] && ` · ${stores[1].name} ${formatQuantity(other)}`}</Sub>
                  </Cell>
                  <Cell wide muted>{part.code}</Cell>
                  <Cell wide muted>{part.manufacturer_code}</Cell>
                  <Cell wide right muted={!hasPrice(part.price)}>{formatPrice(part.price)}</Cell>
                  {stores.map((s, index) => {
                    const { quantity = 0, minimum = 0 } = part.stock[s.id] ?? {};
                    return (
                      <Cell key={s.id} right wide={index > 0} strong={index === 0 && quantity > 0} muted={!quantity}>
                        {quantity < 0 ? <Badge tone="danger">{formatQuantity(quantity)}</Badge>
                          : minimum > 0 && quantity <= minimum ? <Badge tone="warning">{formatQuantity(quantity)}</Badge>
                          : formatQuantity(quantity)}
                      </Cell>
                    );
                  })}
                </Row>
              );
            })}
          </Table>
        )}
      </Panel>
    </>
  );
}
