import { CalendarDays, Plus, ReceiptText, Tag, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Filters, Pages } from "@/components/list-controls";
import { Badge, Cell, Empty, Initials, Lead, ListTop, PageHeader, Panel, Row, RowLink, Sub, Table } from "@/components/ui";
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
  const [{ data: purchases, count, error }, { count: waiting, error: waitingError }] = await Promise.all([
    supabase
      .from("purchases").select("*, suppliers(name)", { count: "exact" })
      .eq("store_id", store.id).in("status", statuses)
      .order("created_at", { ascending: false }).range(start, start + SIZE - 1),
    supabase.from("purchases").select("*", { count: "exact", head: true }).eq("store_id", store.id).eq("status", "draft"),
  ]);
  if (error || waitingError) throw error ?? waitingError;

  const create = <Link className="btn btn-primary" href="/compras/nova"><Plus size={18} aria-hidden /> Nova compra</Link>;

  return (
    <>
      <PageHeader title="Compras" action={create}>Mercadoria que chegou na {store.name}. Ela entra no estoque depois que você confere.</PageHeader>
      <Panel
        top={<ListTop><Filters path="/compras" search={search} options={filters.map(([value, label]) => [value, label, value === "conferir" ? waiting ?? 0 : undefined])} /></ListTop>}
        footer={<Pages path="/compras" search={search} total={count ?? 0} size={SIZE} />}
      >
        {purchases.length === 0 ? (
          <Empty icon={<Truck size={22} strokeWidth={1.8} aria-hidden />} title="Nenhuma compra aqui" action={search.filter === "todas" && create}>
            Chegou mercadoria? Use o arquivo da nota ou digite os itens.
          </Empty>
        ) : (
          <Table
            columns={[
              { label: "Compra / Fornecedor" },
              { label: "Nota", width: "w-32", wide: true, icon: ReceiptText },
              { label: "Lançada em", width: "w-40", wide: "xl", icon: CalendarDays },
              { label: "Situação", width: "w-44", wide: true },
              { label: "Total", width: "w-28 lg:w-32", right: true, icon: Tag },
              { label: "Abrir", width: "w-28", right: true, wide: true, silent: true },
            ]}
          >
            {purchases.map((purchase) => (
              <Row key={purchase.id} link>
                <Cell>
                  <Lead code={purchase.number} picture={<Initials name={purchase.suppliers.name} />}>
                    <RowLink href={`/compras/${purchase.id}`}>{purchase.suppliers.name}</RowLink>
                    <Sub phone>Compra {purchase.number}{purchase.invoice_number && ` · nota ${purchase.invoice_number}`}</Sub>
                    <Sub phone><Badge tone={purchaseTones[purchase.status]}>{purchaseLabels[purchase.status]}</Badge></Sub>
                  </Lead>
                </Cell>
                <Cell wide>{purchase.invoice_number || "—"}</Cell>
                <Cell wide="xl">{formatDateTime(purchase.created_at)}</Cell>
                <Cell wide><Badge tone={purchaseTones[purchase.status]}>{purchaseLabels[purchase.status]}</Badge></Cell>
                <Cell right strong>{formatMoney(purchase.total)}</Cell>
                <Cell wide right><span aria-hidden className="btn btn-quiet btn-small">{purchase.status === "draft" ? "Conferir" : "Ver"}</span></Cell>
              </Row>
            ))}
          </Table>
        )}
      </Panel>
    </>
  );
}
