import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ComponentProps } from "react";
import { OrderBuilder, type CartLine } from "@/components/order-builder";
import { PageHeader } from "@/components/ui";
import { formatDocument, percentOf } from "@/lib/sales";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Vender" };

export default async function SellPage({ searchParams }: PageProps<"/vender">) {
  const { supabase, profile, stores, store } = await getSession();
  if (profile.role === "accountant") redirect("/pecas");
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
  const current = stores.find((s) => s.id === editing?.store) ?? store;

  return (
    <>
      <PageHeader title={editing ? `Alterar pedido ${editing.number}` : "Vender"}>
        Monte o pedido e mande para o caixa da loja {current.name}.
      </PageHeader>
      <OrderBuilder key={editing?.id ?? `new-${current.id}`} store={current} stores={stores} technicianDiscount={settings.technician_discount} editing={editing} />
    </>
  );
}
