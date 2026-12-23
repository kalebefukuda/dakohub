import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Filters, Pages } from "@/components/list-controls";
import { Badge, Cell, Empty, PageHeader, Row, RowLink, Sub, Table } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import { readSearch } from "@/lib/parts";
import { addDays, dueState, formatDay, WARNING_DAYS } from "@/lib/purchases";
import { sum, today } from "@/lib/sales";
import { requireOwner } from "@/lib/session";

export const metadata: Metadata = { title: "Contas a pagar" };
const SIZE = 50;

export default async function BillsPage({ searchParams }: PageProps<"/contas">) {
  const { supabase, store } = await requireOwner();
  const search = readSearch(await searchParams, "abertas");
  const paid = search.filter === "pagas";
  const now = today();

  const mine = supabase.from("bills").select("*, suppliers(name)", { count: "exact" }).eq("store_id", store.id).is("cancelled_at", null);
  let query = paid ? mine.not("paid_on", "is", null) : mine.is("paid_on", null);
  if (search.filter === "vencidas") query = query.lt("due_on", now);
  if (search.filter === "semana") query = query.gte("due_on", now).lte("due_on", addDays(now, WARNING_DAYS));
  const text = search.query.trim();
  if (text) {
    const { data: found, error } = await supabase.from("suppliers").select("id").ilike("name", `%${text.replace(/[\\%_]/g, "\\$&")}%`).limit(100);
    if (error) throw error;
    query = query.in("supplier_id", found.map((s) => s.id));
  }
  const start = (search.page - 1) * SIZE;
  const [{ data: bills, count, error }, { data: open, error: openError }] = await Promise.all([
    query.order(paid ? "paid_on" : "due_on", { ascending: !paid }).order("id").range(start, start + SIZE - 1),
    supabase.from("bills").select("due_on, amount").eq("store_id", store.id).is("paid_on", null).is("cancelled_at", null),
  ]);
  if (error || openError) throw error ?? openError;

  const totals: [string, number, boolean][] = [
    ["Vencidas", sum(open.filter((b) => b.due_on < now).map((b) => b.amount)), true],
    [`Próximos ${WARNING_DAYS} dias`, sum(open.filter((b) => b.due_on >= now && b.due_on <= addDays(now, WARNING_DAYS)).map((b) => b.amount)), false],
    ["Tudo em aberto", sum(open.map((b) => b.amount)), false],
  ];

  return (
    <>
      <PageHeader title={`Contas a pagar: ${store.name}`} action={<Link className="btn btn-primary" href="/contas/nova"><Plus size={18} aria-hidden /> Nova conta</Link>} />
      <dl className="card mb-6 grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {totals.map(([label, value, late]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 px-5 py-3 sm:block sm:py-4">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className={`text-xl font-bold tracking-[-0.03em] tabular-nums ${late && value > 0 ? "text-danger" : ""}`}>{formatMoney(value)}</dd>
          </div>
        ))}
      </dl>
      <form className="flex gap-2">
        <input type="hidden" name="filtro" value={search.filter} />
        <input className="field" type="search" name="q" defaultValue={text} aria-label="Buscar fornecedor" placeholder="Nome do fornecedor" />
        <button className="btn btn-quiet">Buscar</button>
      </form>
      <Filters path="/contas" search={search} options={[["abertas", "Em aberto"], ["vencidas", "Vencidas"], ["semana", `Próximos ${WARNING_DAYS} dias`], ["pagas", "Pagas"]]} />
      {bills.length === 0 ? (
        <Empty title="Nenhuma conta aqui">{text ? "Confira o nome do fornecedor." : "As contas das compras aparecem sozinhas. As outras você coloca em Nova conta."}</Empty>
      ) : (
        <Table
          columns={[
            { label: "Conta" },
            { label: paid ? "Paga em" : "Vencimento", width: "w-32", wide: true },
            { label: "Situação", width: "w-44", wide: true },
            { label: "Valor", width: "w-32", right: true },
          ]}
        >
          {bills.map((bill) => {
            const state = bill.paid_on ? { label: "Paga", tone: "success" as const } : dueState(bill.due_on, now);
            const day = formatDay(bill.paid_on ?? bill.due_on);
            return (
              <Row key={bill.id} link>
                <Cell>
                  <RowLink href={`/contas/${bill.id}`}>{bill.suppliers?.name ?? bill.description}</RowLink>
                  {bill.suppliers && <Sub>{bill.description}</Sub>}
                  <Sub phone><span className="mr-2">{day}</span><Badge tone={state.tone}>{state.label}</Badge></Sub>
                </Cell>
                <Cell wide>{day}</Cell>
                <Cell wide><Badge tone={state.tone}>{state.label}</Badge></Cell>
                <Cell right strong>{formatMoney(bill.paid_amount ?? bill.amount)}</Cell>
              </Row>
            );
          })}
        </Table>
      )}
      <Pages path="/contas" search={search} total={count ?? 0} size={SIZE} />
    </>
  );
}
