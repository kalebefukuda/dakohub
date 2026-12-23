import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Filters, Pages } from "@/components/list-controls";
import { Badge, Cell, Empty, PageHeader, Row, RowLink, Sub, Table } from "@/components/ui";
import { formatDateTime, formatMoney } from "@/lib/format";
import { readSearch } from "@/lib/parts";
import { purchaseLabels, purchaseTones, type PurchaseStatus } from "@/lib/purchases";
import { requireOwner } from "@/lib/session";

export const metadata: Metadata = { title: "Compras" };
const SIZE = 50;

const filters: [string, string, PurchaseStatus[]][] = [
  ["todas", "Todas", ["draft", "received"]],
  ["conferir", "Para conferir", ["draft"]],
  ["entraram", "Entraram no estoque", ["received"]],
  ["descartadas", "Descartadas", ["cancelled"]],
];

export default async function PurchasesPage({ searchParams }: PageProps<"/compras">) {
  const { supabase, store } = await requireOwner();
  const search = readSearch(await searchParams, "todas");
  const [, , statuses] = filters.find(([value]) => value === search.filter) ?? filters[0];
  const start = (search.page - 1) * SIZE;
  const { data: purchases, count, error } = await supabase
    .from("purchases").select("*, suppliers(name)", { count: "exact" })
    .eq("store_id", store.id).in("status", statuses)
    .order("created_at", { ascending: false }).range(start, start + SIZE - 1);
  if (error) throw error;

  return (
    <>
      <PageHeader title={`Compras: ${store.name}`} action={<Link className="btn btn-primary" href="/compras/nova"><Plus size={18} aria-hidden /> Nova compra</Link>}>
        A mercadoria só entra no estoque depois que você confere.
      </PageHeader>
      <Filters path="/compras" search={search} options={filters.map(([value, label]) => [value, label])} />
      {purchases.length === 0 ? (
        <Empty title="Nenhuma compra aqui">Quando chegar mercadoria, toque em Nova compra. Dá para usar o arquivo da nota ou digitar.</Empty>
      ) : (
        <Table
          columns={[
            { label: "Fornecedor" },
            { label: "Lançada em", width: "w-36", wide: true },
            { label: "Situação", width: "w-44", wide: true },
            { label: "Total", width: "w-32", right: true },
          ]}
        >
          {purchases.map((purchase) => (
            <Row key={purchase.id} link>
              <Cell>
                <RowLink href={`/compras/${purchase.id}`}>{purchase.suppliers.name}</RowLink>
                <Sub>Compra {purchase.number}{purchase.invoice_number && ` · nota ${purchase.invoice_number}`}</Sub>
                <Sub phone><Badge tone={purchaseTones[purchase.status]}>{purchaseLabels[purchase.status]}</Badge></Sub>
              </Cell>
              <Cell wide muted>{formatDateTime(purchase.created_at)}</Cell>
              <Cell wide><Badge tone={purchaseTones[purchase.status]}>{purchaseLabels[purchase.status]}</Badge></Cell>
              <Cell right strong>{formatMoney(purchase.total)}</Cell>
            </Row>
          ))}
        </Table>
      )}
      <Pages path="/compras" search={search} total={count ?? 0} size={SIZE} />
    </>
  );
}
