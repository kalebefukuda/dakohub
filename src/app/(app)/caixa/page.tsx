import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { CashEntryForm } from "@/components/cash-entry-form";
import { QueueWatcher } from "@/components/queue-watcher";
import { Empty, Field, PageHeader } from "@/components/ui";
import { formatDateTime, formatMoney } from "@/lib/format";
import { statusLabels } from "@/lib/repairs";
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
        <PageHeader title={`Caixa: ${store.name}`}>O caixa está fechado.</PageHeader>
        <section className="card max-w-lg p-5 md:p-8">
          <h2 className="mb-5 text-xl font-semibold">Abrir o caixa</h2>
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
      <PageHeader title={`Caixa: ${store.name}`}>
        Aberto por {session.opened_by} em {formatDateTime(session.opened_at)}.
      </PageHeader>

      <h2 className="mb-4 text-xl font-semibold">Esperando pagamento</h2>
      {orders.length === 0 ? (
        <Empty title="Nenhum pedido esperando">Quando o vendedor enviar um pedido, ele aparece aqui sozinho.</Empty>
      ) : (
        <ul className="card divide-y divide-line overflow-hidden">
          {orders.map((order) => (
            <li key={order.id}>
              <Link href={`/caixa/${order.id}`} className="flex items-center justify-between gap-4 px-4 py-4 -outline-offset-2 transition-colors hover:bg-canvas md:px-6">
                <span className="min-w-0">
                  <span className="block font-semibold">Pedido {order.number}{order.customer_name && ` · ${order.customer_name}`}</span>
                  <span className="block truncate text-sm text-muted">{order.order_items.map((i) => i.name).join(", ")}</span>
                  <span className="block text-sm text-muted">{order.seller_name} · {formatDateTime(order.created_at)}</span>
                </span>
                <span className="shrink-0 text-xl font-bold tracking-[-0.02em] tabular-nums">{formatMoney(order.total)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {repairs.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-1 text-xl font-semibold">Consertos para entregar</h2>
          <p className="mb-4 text-muted">Abra quando o cliente vier buscar o aparelho.</p>
          <ul className="card divide-y divide-line overflow-hidden">
            {repairs.map((repair) => (
              <li key={repair.id}>
                <Link href={`/consertos/${repair.id}`} className="flex items-center justify-between gap-4 px-4 py-4 -outline-offset-2 transition-colors hover:bg-canvas md:px-6">
                  <span className="min-w-0">
                    <span className="block font-semibold">Conserto {repair.number} · {repair.customer_name}</span>
                    <span className="block text-sm text-muted">{repair.appliance} · {statusLabels[repair.status]}</span>
                  </span>
                  <span className="shrink-0 text-xl font-bold tracking-[-0.02em] tabular-nums">{formatMoney(repair.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-12">
        <h2 className="mb-1 text-xl font-semibold">Outro lançamento</h2>
        <p className="mb-4 text-muted">Serviço, despesa ou dinheiro que entrou e saiu da gaveta.</p>
        <div className="card p-5 md:p-8"><CashEntryForm store={store.id} /></div>
      </section>

      <section className="mt-12">
        <h2 className="mb-4 text-xl font-semibold">Fechar o caixa</h2>
        <div className="card p-5 md:p-8">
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
    </>
  );
}
