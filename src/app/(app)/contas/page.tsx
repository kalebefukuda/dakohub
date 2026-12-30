import { AlignLeft, CalendarDays, Plus, Receipt, Tag } from "lucide-react";
import type { Metadata } from "next";
import { BillForm } from "@/components/bill-form";
import { Dialog } from "@/components/dialog";
import { Filters, Pages } from "@/components/list-controls";
import { PayBillForm } from "@/components/pay-bill-form";
import { SearchBox } from "@/components/search-box";
import { Badge, Cell, Empty, Initials, Lead, ListTop, PageHeader, Panel, Row, RowLink, Stats, Sub, Table } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import { readSearch } from "@/lib/parts";
import { addDays, dueState, formatDay, WARNING_DAYS } from "@/lib/purchases";
import { sum, today } from "@/lib/sales";
import { requireOwner } from "@/lib/session";

export const metadata: Metadata = { title: "Contas a pagar" };
const SIZE = 50;

export default async function BillsPage({ searchParams }: PageProps<"/contas">) {
  const { supabase, store, stores } = await requireOwner();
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
  const [{ data: bills, count, error }, { data: open, error: openError }, { data: suppliers, error: suppliersError }] = await Promise.all([
    query.order(paid ? "paid_on" : "due_on", { ascending: !paid }).order("id").range(start, start + SIZE - 1),
    supabase.from("bills").select("due_on, amount").eq("store_id", store.id).is("paid_on", null).is("cancelled_at", null),
    supabase.from("suppliers").select("name").order("name"),
  ]);
  if (error || openError || suppliersError) throw error ?? openError ?? suppliersError;

  const late = open.filter((b) => b.due_on < now);
  const soon = open.filter((b) => b.due_on >= now && b.due_on <= addDays(now, WARNING_DAYS));
  const many = (list: typeof open) => (list.length === 1 ? "1 conta" : `${list.length} contas`);
  const amount = (list: typeof open) => formatMoney(sum(list.map((b) => b.amount)));

  return (
    <>
      <PageHeader
        title="Contas a pagar"
        action={
          <Dialog
            className="btn btn-primary" trigger={<><Plus size={18} aria-hidden /> Nova conta</>} title="Nova conta" icon={<Receipt size={19} aria-hidden />}
            hint="Aluguel, energia, internet. As contas das compras aparecem sozinhas."
          >
            <BillForm stores={stores} store={store.id} suppliers={suppliers.map((s) => s.name)} />
          </Dialog>
        }
      />
      <Stats
        items={[
          { label: "Vencidas", value: amount(late), hint: many(late), tone: late.length ? "danger" : undefined, href: "/contas?filtro=vencidas" },
          { label: `Vencem em ${WARNING_DAYS} dias`, value: amount(soon), hint: many(soon), href: "/contas?filtro=semana" },
          { label: "Tudo em aberto", value: amount(open), hint: many(open), href: "/contas?filtro=abertas" },
        ]}
      />
      <Panel
        top={
          <ListTop search={<SearchBox placeholder="Nome do fornecedor" />}>
            <Filters
              path="/contas" search={search}
              options={[["abertas", "Em aberto", open.length], ["vencidas", "Vencidas", late.length], ["semana", `Próximos ${WARNING_DAYS} dias`, soon.length], ["pagas", "Pagas"]]}
            />
          </ListTop>
        }
        footer={<Pages path="/contas" search={search} total={count ?? 0} size={SIZE} />}
      >
        {bills.length === 0 ? (
          <Empty icon={<Receipt size={22} strokeWidth={1.8} aria-hidden />} title={text ? "Nenhuma conta encontrada" : "Nenhuma conta aqui"}>
            {text ? "Confira o nome do fornecedor." : paid ? "As contas pagas aparecem aqui." : "As contas das compras aparecem sozinhas. As outras você coloca em Nova conta."}
          </Empty>
        ) : (
          <Table
            columns={[
              { label: "Conta" },
              { label: "Descrição", width: "w-64", wide: "xl", icon: AlignLeft },
              { label: paid ? "Paga em" : "Vencimento", width: "w-36", wide: true, icon: CalendarDays },
              { label: "Situação", width: "w-44", wide: true },
              { label: "Valor", width: "w-28 lg:w-32", right: true, icon: Tag },
              ...(paid ? [] : [{ label: "Pagar", width: "w-28", right: true, wide: true, silent: true }]),
            ]}
          >
            {bills.map((bill) => {
              const state = bill.paid_on ? { label: "Paga", tone: "success" as const } : dueState(bill.due_on, now);
              const day = formatDay(bill.paid_on ?? bill.due_on);
              return (
                <Row key={bill.id} link>
                  <Cell>
                    <Lead picture={<Initials name={bill.suppliers?.name ?? bill.description} />}>
                      <RowLink href={`/contas/${bill.id}`}>{bill.suppliers?.name ?? bill.description}</RowLink>
                      {bill.suppliers && <Sub phone="xl">{bill.description}</Sub>}
                      <Sub phone><span className="mr-2">{day}</span><Badge tone={state.tone}>{state.label}</Badge></Sub>
                    </Lead>
                  </Cell>
                  <Cell wide="xl">{bill.suppliers ? bill.description : "—"}</Cell>
                  <Cell wide>{day}</Cell>
                  <Cell wide><Badge tone={state.tone}>{state.label}</Badge></Cell>
                  <Cell right strong>{formatMoney(bill.paid_amount ?? bill.amount)}</Cell>
                  {!paid && (
                    <Cell wide right>
                      <Dialog
                        className="btn btn-quiet btn-small relative" trigger="Pagar" title={`Pagar ${bill.suppliers?.name ?? bill.description}`}
                        hint={`${formatMoney(bill.amount)}, vence em ${day}`} icon={<Receipt size={19} aria-hidden />}
                      >
                        <PayBillForm bill={bill} />
                      </Dialog>
                    </Cell>
                  )}
                </Row>
              );
            })}
          </Table>
        )}
      </Panel>
    </>
  );
}
