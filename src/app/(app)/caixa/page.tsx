import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { CashEntryForm } from "@/components/cash-entry-form";
import { QueueWatcher } from "@/components/queue-watcher";
import { Badge, Cell, Empty, Field, PageHeader, Row, RowLink, Sub, Table } from "@/components/ui";
import { formatDateTime, formatMoney } from "@/lib/format";
import { statusLabels, statusTones } from "@/lib/repairs";
import { sum } from "@/lib/sales";
import { getSession } from "@/lib/session";
import { closeCash, openCash } from "./actions";

export const metadata: Metadata = { title: "Caixa" };

export default async function CashierPage() {
  const { supabase, profile, store, canReceive } = await getSession();
  if (!canReceive) redirect(profile.role === "accountant" ? "/livro-caixa" : "/vender");
  const [{ data: session, error }, { data: orders, error: ordersError }, { data: repairs, error: repairsError }] = await Promise.all([
    supabase.from("cash_sessions").select("*, cash_entries(amount, method)").eq("store_id", store.id).is("closed_at", null).maybeSingle(),
    supabase.from("orders").select("*, order_items(name)").eq("store_id", store.id).eq("status", "open").order("created_at"),
    supabase.from("repairs").select("id, number, status, customer_name, appliance, total").eq("store_id", store.id).in("status", ["ready", "refused"]).order("created_at"),
  ]);
  if (error || ordersError || repairsError) throw error ?? ordersError ?? repairsError;

  if (!session) {
    return (
      <>
        <PageHeader title={`Caixa: ${store.name}`} badge={<Badge>Fechado</Badge>}>Abra o caixa para começar a receber.</PageHeader>
        <section className="card max-w-lg p-5 md:p-6">
          <h2 className="mb-5 section-title">Abrir o caixa</h2>
          <ActionForm action={openCash} submit="Abrir caixa" className="grid gap-5">
            <input type="hidden" name="store" value={store.id} />
            <Field label="Troco na gaveta (R$)" hint="Conte o dinheiro antes de começar. Use 0 se não tiver.">
              <input className="field max-w-44" name="amount" inputMode="decimal" autoComplete="off" required />
            </Field>
          </ActionForm>
          {orders.length > 0 && <p className="mt-5 text-muted">Pedidos esperando: {orders.length}. Eles aparecem quando o caixa abrir.</p>}
        </section>
      </>
    );
  }

  const drawer = sum([session.opening_amount, ...session.cash_entries.filter((e) => e.method === "cash").map((e) => e.amount)]);

  return (
    <>
      <QueueWatcher store={store.id} version={orders.map((o) => `${o.id}:${o.total}`).join()} repairs={repairs.map((r) => `${r.id}:${r.total}`).join()} />
      <PageHeader title={`Caixa: ${store.name}`} badge={<Badge tone="success">Aberto</Badge>}>
        Aberto por {session.opened_by} em {formatDateTime(session.opened_at)}.
      </PageHeader>

      <div className="grid items-start gap-x-8 gap-y-10 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="grid gap-10">
      <section>
      <h2 className="mb-3 section-title">Esperando pagamento</h2>
      {orders.length === 0 ? (
        <Empty title="Nenhum pedido esperando">Quando o vendedor enviar um pedido, ele aparece aqui sozinho.</Empty>
      ) : (
        <Table columns={[{ label: "Pedido" }, { label: "Vendedor", width: "w-48", wide: true }, { label: "Total", width: "w-32", right: true }]}>
          {orders.map((order) => (
            <Row key={order.id} link>
              <Cell>
                <RowLink href={`/caixa/${order.id}`}>Pedido {order.number}{order.customer_name && ` · ${order.customer_name}`}</RowLink>
                <Sub>{order.order_items.map((i) => i.name).join(", ")}</Sub>
                <Sub phone>{order.seller_name}</Sub>
              </Cell>
              <Cell wide>{order.seller_name}<Sub>{formatDateTime(order.created_at)}</Sub></Cell>
              <Cell right strong><span className="text-base">{formatMoney(order.total)}</span></Cell>
            </Row>
          ))}
        </Table>
      )}
      </section>

      {repairs.length > 0 && (
        <section>
          <h2 className="section-title">Consertos para entregar</h2>
          <p className="mb-3 text-muted">Abra quando o cliente vier buscar o aparelho.</p>
          <Table columns={[{ label: "Conserto" }, { label: "Situação", width: "w-48", wide: true }, { label: "Total", width: "w-28 md:w-32", right: true }]}>
            {repairs.map((repair) => (
              <Row key={repair.id} link>
                <Cell>
                  <RowLink href={`/consertos/${repair.id}`}>Conserto {repair.number} · {repair.customer_name}</RowLink>
                  <Sub>{repair.appliance}</Sub>
                  <Sub phone><Badge tone={statusTones[repair.status]}>{statusLabels[repair.status]}</Badge></Sub>
                </Cell>
                <Cell wide><Badge tone={statusTones[repair.status]}>{statusLabels[repair.status]}</Badge></Cell>
                <Cell right strong><span className="text-base">{formatMoney(repair.total)}</span></Cell>
              </Row>
            ))}
          </Table>
        </section>
      )}

      </div>
      <div className="grid gap-10 md:grid-cols-2 xl:grid-cols-1">
      <section>
        <h2 className="section-title">Outro lançamento</h2>
        <p className="mb-3 text-muted">Serviço, despesa ou dinheiro que entrou e saiu da gaveta.</p>
        <div className="card p-5"><CashEntryForm store={store.id} /></div>
      </section>

      <section>
        <h2 className="mb-3 section-title">Fechar o caixa</h2>
        <div className="card p-5">
          <p className="mb-5 text-muted">
            Deve ter <strong className="text-ink">{formatMoney(drawer)}</strong> em dinheiro na gaveta, contando o troco do começo.
          </p>
          <ActionForm action={closeCash} submit="Fechar caixa" className="grid max-w-lg gap-5">
            <input type="hidden" name="store" value={store.id} />
            <Field label="Quanto você contou (R$)"><input className="field max-w-44" name="counted" inputMode="decimal" autoComplete="off" required /></Field>
            <Field label="Observação"><input className="field" name="note" autoComplete="off" /></Field>
          </ActionForm>
        </div>
      </section>
      </div>
      </div>
    </>
  );
}
