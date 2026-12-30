import { formatMoney, formatQuantity, partName } from "@/lib/format";
import type { Database } from "@/lib/supabase/types";
import { Panel } from "./ui";

type Tables = Database["public"]["Tables"];
type Props = {
  order: Pick<Tables["orders"]["Row"], "subtotal" | "discount" | "total" | "store_id">;
  items: Tables["order_items"]["Row"][];
  storeNames: Map<number, string>;
};

export function OrderLines({ order, items, storeNames }: Props) {
  return (
    <Panel title="Peças do pedido">
      <ul className="divide-y divide-line">
        {[...items].sort((a, b) => a.line - b.line).map((item) => (
          <li key={item.line} className="flex justify-between gap-4 px-4 py-3.5">
            <div className="min-w-0">
              <p className="font-medium [overflow-wrap:anywhere]">{partName(item.name)}</p>
              <p className="text-sm text-muted">
                {item.code} · {formatQuantity(item.quantity)} {item.unit} × {formatMoney(item.unit_price)}
              </p>
              {item.source_store_id !== order.store_id && (
                <p className="text-sm font-medium">Pegar em: {storeNames.get(item.source_store_id)}</p>
              )}
            </div>
            <p className="shrink-0 font-semibold tabular-nums">{formatMoney(item.total)}</p>
          </li>
        ))}
      </ul>
      <dl className="grid gap-1 border-t border-line bg-subtle px-4 py-4 tabular-nums">
        {order.discount > 0 && (
          <>
            <div className="flex justify-between text-muted"><dt>Peças</dt><dd>{formatMoney(order.subtotal)}</dd></div>
            <div className="flex justify-between text-muted"><dt>Desconto</dt><dd>−{formatMoney(order.discount)}</dd></div>
          </>
        )}
        <div className="flex items-baseline justify-between">
          <dt>Total</dt><dd className="text-2xl font-bold tracking-[-0.03em]">{formatMoney(order.total)}</dd>
        </div>
      </dl>
    </Panel>
  );
}
