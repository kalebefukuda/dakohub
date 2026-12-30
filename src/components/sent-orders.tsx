import { ReceiptText } from "lucide-react";
import { formatDateTime, formatMoney, partName } from "@/lib/format";
import type { Database } from "@/lib/supabase/types";
import { Dialog } from "./dialog";
import { Badge, Cell, Panel, Row, RowLink, Sub, Table, type Tone } from "./ui";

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
  const waiting = orders.filter((order) => order.status === "open").length;
  return (
    <Dialog
      wide title="Pedidos de hoje" hint="Toque em um pedido que ainda não foi pago para alterar." icon={<ReceiptText size={19} aria-hidden />} className="btn btn-quiet btn-small"
      trigger={<>Pedidos de hoje <span className={`rounded-full px-2 text-xs leading-5 tabular-nums ${waiting ? "bg-warning-soft text-warning" : "bg-[#eeeff4]"}`}>{waiting || orders.length}{waiting > 0 && <span className="sr-only"> esperando pagamento</span>}</span></>}
    >
      <Panel>
      <Table columns={[{ label: "Pedido" }, { label: "Situação", width: "w-44", wide: true }, { label: "Total", width: "w-28", right: true }]}>
        {orders.map((order) => {
          const [label, tone] = labels[order.status];
          return (
            <Row key={order.id} link>
              <Cell>
                <RowLink href={order.status === "open" ? `/vender?pedido=${order.id}` : `/vendas/${order.id}`}>
                  Pedido {order.number}{order.customer_name && ` · ${order.customer_name}`}
                </RowLink>
                <Sub>{formatDateTime(order.created_at)}</Sub>
                <Sub><span className="line-clamp-2">{order.order_items.map((i) => partName(i.name)).join(", ")}</span></Sub>
                <Sub phone><Badge tone={tone}>{label}</Badge></Sub>
              </Cell>
              <Cell wide><Badge tone={tone}>{label}</Badge></Cell>
              <Cell right strong>{formatMoney(order.total)}</Cell>
            </Row>
          );
        })}
      </Table>
      </Panel>
    </Dialog>
  );
}
