import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { OrderLines } from "@/components/order-lines";
import { PaymentForm } from "@/components/payment-form";
import { PageHeader } from "@/components/ui";
import { formatDocument } from "@/lib/sales";
import { getSession } from "@/lib/session";
import { cancelOrder, payOrder } from "../actions";

export const metadata: Metadata = { title: "Receber" };

export default async function PayPage({ params }: PageProps<"/caixa/[id]">) {
  const { id } = await params;
  const { supabase, profile, stores, canSell, canReceive } = await getSession();
  if (!canReceive) redirect(profile.role === "accountant" ? "/livro-caixa" : "/vender");
  const { data: order } = await supabase.from("orders").select("*, order_items(*)").eq("id", id).maybeSingle();
  if (!order) notFound();
  if (order.status !== "open") redirect(`/vendas/${id}`);
  const names = new Map(stores.map((s) => [s.id, s.name]));

  return (
    <>
      <Link href="/caixa" className="mb-4 inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-ink">← Caixa</Link>
      <PageHeader title={`Pedido ${order.number}`}>
        {names.get(order.store_id)} · vendedor {order.seller_name}
        {order.customer_name && ` · cliente ${order.customer_name}`}
        {order.technician && " · técnico"}
        {order.customer_document && ` · ${formatDocument(order.customer_document)}`}
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <OrderLines order={order} items={order.order_items} storeNames={names} />
        <PaymentForm key={order.total} total={order.total} pay={payOrder.bind(null, order.id, order.total)} />
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        {canSell && <Link className="btn btn-quiet" href={`/vender?pedido=${order.id}`}>Alterar pedido</Link>}
        <details>
          <summary className="btn btn-quiet">Cancelar pedido</summary>
          <div className="mt-3">
            <ActionForm action={cancelOrder} submit="Sim, cancelar">
              <input type="hidden" name="order" value={order.id} />
              <p>Cancelar o pedido {order.number}? O estoque não muda, porque ele ainda não foi pago.</p>
            </ActionForm>
          </div>
        </details>
      </div>
    </>
  );
}
