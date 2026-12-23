import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ComponentProps } from "react";
import { ActionForm } from "@/components/action-form";
import { OrderBuilder, type CartLine } from "@/components/order-builder";
import { QueueWatcher } from "@/components/queue-watcher";
import { SentOrders } from "@/components/sent-orders";
import { PageHeader } from "@/components/ui";
import { dayRange, formatDocument, percentOf, today } from "@/lib/sales";
import { getSession } from "@/lib/session";
import { cancelOrder } from "../caixa/actions";

export const metadata: Metadata = { title: "Vender" };

export default async function SellPage({ searchParams }: PageProps<"/vender">) {
  const { supabase, profile, stores, store, canSell, canReceive } = await getSession();
  if (!canSell) redirect(profile.role === "accountant" ? "/pecas" : "/caixa");
  const { pedido } = await searchParams;

  const { data: settings, error } = await supabase.from("settings").select("technician_discount").single();
  if (error) throw error;

  let editing: ComponentProps<typeof OrderBuilder>["editing"];
  if (typeof pedido === "string") {
    const { data: order } = await supabase
      .from("orders")
      .select("*, order_items(*, parts(price))")
      .eq("id", pedido)
      .maybeSingle();
    if (order?.status !== "open") redirect("/vender");
    const lines: CartLine[] = order.order_items
      .sort((a, b) => a.line - b.line)
      .map((item) => ({
        part: item.part_id,
        code: item.code,
        name: item.name,
        unit: item.unit,
        price: item.parts.price,
        typedPrice: String(item.unit_price).replace(".", ","),
        quantity: String(item.quantity).replace(".", ","),
        source: item.source_store_id,
      }));
    const automatic = order.technician && order.discount === percentOf(order.subtotal, settings.technician_discount);
    editing = {
      id: order.id,
      number: order.number,
      store: order.store_id,
      lines,
      technician: order.technician,
      // Left empty, the technician discount follows the items.
      discount: !automatic && (order.discount || order.technician) ? String(order.discount).replace(".", ",") : "",
      customerName: order.customer_name ?? "",
      customerDocument: order.customer_document ? formatDocument(order.customer_document) : "",
    };
  }
  const { data: sent, error: sentError } = await supabase
    .from("orders")
    .select("id, number, status, total, customer_name, created_at, order_items(name)")
    .eq("store_id", store.id)
    .or(`status.eq.open,created_at.gte.${dayRange(today()).from}`)
    .order("created_at", { ascending: false })
    .limit(30);
  if (sentError) throw sentError;
  const waiting = sent.filter((o) => o.status === "open").reverse();
  const current = stores.find((s) => s.id === editing?.store) ?? store;

  return (
    <>
      <PageHeader title={editing ? `Alterar pedido ${editing.number}` : "Vender"}>
        Monte o pedido e mande para o caixa da loja {current.name}.
      </PageHeader>
      <OrderBuilder key={editing?.id ?? `new-${current.id}`} store={current} stores={stores} after={canReceive ? "/caixa" : "/vender"} technicianDiscount={settings.technician_discount} editing={editing} />
      {editing ? (
        <details className="mt-8">
          <summary className="btn btn-quiet">Cancelar pedido</summary>
          <div className="mt-3">
            <ActionForm action={cancelOrder} submit="Sim, cancelar">
              <input type="hidden" name="order" value={editing.id} />
              <p>O cliente desistiu? O estoque não muda, porque o pedido ainda não foi pago.</p>
            </ActionForm>
          </div>
        </details>
      ) : (
        <>
          <QueueWatcher store={store.id} version={waiting.map((o) => `${o.id}:${o.total}`).join()} />
          <SentOrders orders={sent} />
        </>
      )}
    </>
  );
}
