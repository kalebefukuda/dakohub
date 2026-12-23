import { X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Dialog } from "@/components/dialog";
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
      <PageHeader
        title={`Receber o pedido ${order.number}`} back="/caixa"
        action={
          <>
            <Dialog trigger="Cancelar pedido" title={`Cancelar o pedido ${order.number}?`} icon={<X size={19} aria-hidden />}>
              <ActionForm action={cancelOrder} submit="Sim, cancelar" danger>
                <input type="hidden" name="order" value={order.id} />
                <p>O estoque não muda, porque ele ainda não foi pago.</p>
              </ActionForm>
            </Dialog>
            {canSell && <Link className="btn btn-quiet" href={`/vender?pedido=${order.id}`}>Alterar pedido</Link>}
          </>
        }
      >
        {names.get(order.store_id)} · vendedor {order.seller_name}
        {order.customer_name && ` · cliente ${order.customer_name}`}
        {order.technician && " · técnico"}
        {order.customer_document && ` · ${formatDocument(order.customer_document)}`}
      </PageHeader>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
        <OrderLines order={order} items={order.order_items} storeNames={names} />
        <PaymentForm key={order.total} total={order.total} pay={payOrder.bind(null, order.id, order.total)} />
      </div>
    </>
  );
}
