import Link from "next/link";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { Database } from "@/lib/supabase/types";

type Status = Database["public"]["Enums"]["order_status"];
type Order = {
  id: string; number: number; status: Status; total: number; customer_name: string | null; created_at: string;
  order_items: { name: string }[];
};

const labels: Record<Status, [string, string]> = {
  open: ["Esperando pagamento", "bg-accent-soft text-accent-strong"],
  paid: ["Pago", "bg-canvas text-muted"],
  cancelled: ["Cancelado", "bg-danger-soft text-danger"],
};

/** What the seller sent today, so nobody has to ask the cashier. */
export function SentOrders({ orders }: { orders: Order[] }) {
  if (orders.length === 0) return null;
  return (
    <section className="mt-12">
      <h2 className="mb-4 text-xl font-semibold">Pedidos enviados</h2>
      <ul className="card divide-y divide-line overflow-hidden">
        {orders.map((order) => {
          const [label, style] = labels[order.status];
          return (
            <li key={order.id}>
              <Link
                href={order.status === "open" ? `/vender?pedido=${order.id}` : `/vendas/${order.id}`}
                className="flex items-center justify-between gap-4 px-4 py-4 -outline-offset-2 transition-colors hover:bg-canvas md:px-6"
              >
                <span className="min-w-0">
                  <span className="block font-semibold">Pedido {order.number}{order.customer_name && ` · ${order.customer_name}`}</span>
                  <span className="block truncate text-sm text-muted">{order.order_items.map((i) => i.name).join(", ")}</span>
                  <span className="block text-sm text-muted">{formatDateTime(order.created_at)}</span>
                </span>
                <span className="grid shrink-0 justify-items-end gap-1.5">
                  <span className="font-bold tabular-nums">{formatMoney(order.total)}</span>
                  <span className={`rounded-lg px-2 py-1 text-[13px] font-medium ${style}`}>{label}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
