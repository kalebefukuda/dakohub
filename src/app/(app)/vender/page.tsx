import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ComponentProps } from "react";
import { ActionForm } from "@/components/action-form";
import { Dialog } from "@/components/dialog";
import { OrderBuilder, type CartLine } from "@/components/order-builder";
import { QueueWatcher } from "@/components/queue-watcher";
import { SentOrders } from "@/components/sent-orders";
import { findParts, startSearch } from "@/lib/catalog";
import { loadGroups } from "@/lib/groups";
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
      .select("*, order_items(*, parts(price, photo, group_name, stock(store_id, quantity)))")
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
        photo: item.parts.photo,
        group: item.parts.group_name,
        stock: Object.fromEntries(item.parts.stock.map((s) => [s.store_id, s.quantity])),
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
      customerId: order.customer_id,
      customerName: order.customer_name ?? "",
      customerDocument: order.customer_document ? formatDocument(order.customer_document) : "",
    };
  }
  const current = stores.find((s) => s.id === editing?.store) ?? store;
  const [{ data: sent, error: sentError }, first, groups] = await Promise.all([
    supabase
      .from("orders")
      .select("id, number, status, total, customer_name, created_at, order_items(name)")
      .eq("store_id", store.id)
      .or(`status.eq.open,created_at.gte.${dayRange(today()).from}`)
      .order("created_at", { ascending: false })
      .limit(30),
    findParts(supabase, current.id, startSearch),
    loadGroups(supabase),
  ]);
  if (sentError) throw sentError;
  if (!first) throw new Error("The parts did not load.");
  const waiting = sent.filter((o) => o.status === "open").reverse();

  return (
    <>
      <h1 className="sr-only">{editing ? `Alterar pedido ${editing.number}` : "Nova venda"}</h1>
      <OrderBuilder
        key={editing?.id ?? `new-${current.id}`} store={current} stores={stores} after={canReceive ? "/caixa" : "/vender"}
        technicianDiscount={settings.technician_discount} editing={editing}
        counter={{
          catalog: { first, groups },
          action: editing ? (
            <Dialog trigger="Cancelar pedido" title={`Cancelar o pedido ${editing.number}?`} className="btn btn-quiet btn-small">
              <ActionForm action={cancelOrder} submit="Sim, cancelar" danger>
                <input type="hidden" name="order" value={editing.id} />
                <p>O estoque não muda, porque o pedido ainda não foi pago.</p>
              </ActionForm>
            </Dialog>
          ) : <SentOrders orders={sent} />,
        }}
      />
      {!editing && <QueueWatcher store={store.id} version={waiting.map((o) => `${o.id}:${o.total}`).join()} />}
    </>
  );
}
