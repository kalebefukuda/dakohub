import { formatDateTime, formatMoney } from "@/lib/format";
import type { Database } from "@/lib/supabase/types";
import { Badge, Cell, Row, RowLink, Sub, Table, type Tone } from "./ui";

type Status = Database["public"]["Enums"]["order_status"];
type Order = {
  id: string; number: number; status: Status; total: number; customer_name: string | null; created_at: string;
  order_items: { name: string }[];
};

const labels: Record<Status, [string, Tone]> = {
  open: ["Esperando pagamento", "warning"],
  paid: ["Pago", "success"],
  cancelled: ["Cancelado", "neutral"],
};

/** What the seller sent today, so nobody has to ask the cashier. */
export function SentOrders({ orders }: { orders: Order[] }) {
  if (orders.length === 0) return null;
  return (
    <section className="mt-10">
      <h2 className="mb-3 section-title">Pedidos enviados</h2>
      <Table columns={[{ label: "Pedido" }, { label: "Hora", width: "w-36", wide: true }, { label: "Situação", width: "w-44", wide: true }, { label: "Total", width: "w-28", right: true }]}>
        {orders.map((order) => {
          const [label, tone] = labels[order.status];
          return (
            <Row key={order.id} link>
              <Cell>
                <RowLink href={order.status === "open" ? `/vender?pedido=${order.id}` : `/vendas/${order.id}`}>
                  Pedido {order.number}{order.customer_name && ` · ${order.customer_name}`}
                </RowLink>
                <Sub>{order.order_items.map((i) => i.name).join(", ")}</Sub>
                <Sub phone><Badge tone={tone}>{label}</Badge></Sub>
              </Cell>
              <Cell wide muted>{formatDateTime(order.created_at)}</Cell>
              <Cell wide><Badge tone={tone}>{label}</Badge></Cell>
              <Cell right strong>{formatMoney(order.total)}</Cell>
            </Row>
          );
        })}
      </Table>
    </section>
  );
}
