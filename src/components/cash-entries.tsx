import { AlignLeft, CalendarDays, CreditCard, Tag, UserRound } from "lucide-react";
import { reverseEntry } from "@/app/(app)/caixa/actions";
import { formatDateTime, formatMoney } from "@/lib/format";
import { categoryLabels, methodLabels } from "@/lib/sales";
import type { Role } from "@/lib/session";
import type { Database } from "@/lib/supabase/types";
import { ActionForm } from "./action-form";
import { Dialog } from "./dialog";
import { Cell, Row, RowLink, Sub, Table } from "./ui";

export type CashEntry = Pick<
  Database["public"]["Tables"]["cash_entries"]["Row"],
  "id" | "amount" | "method" | "category" | "description" | "created_at" | "actor_name" | "order_id" | "repair_id" | "bill_id" | "reverses_id"
> & { orders: { number: number } | null };

/** Money in and out. `undo` offers to reverse what the owner entered by hand. */
export function CashEntries({ entries, role, undo }: { entries: CashEntry[]; role: Role; undo?: boolean }) {
  const reversed = new Set(entries.map((e) => e.reverses_id));
  const canUndo = undo && role === "owner";
  return (
    <Table
      columns={[
        { label: "Lançamento" },
        { label: "Descrição", width: "w-60", wide: "xl", icon: AlignLeft },
        { label: "Pagamento", width: "w-40", wide: true, icon: CreditCard },
        { label: "Quem fez", width: "w-40", wide: "xl", icon: UserRound },
        { label: "Quando", width: "w-36", wide: true, icon: CalendarDays },
        { label: "Valor", width: "w-32", right: true, icon: Tag },
        ...(canUndo ? [{ label: "Desfazer", width: "w-28", right: true, wide: true, silent: true }] : []),
      ]}
    >
      {entries.map((e) => {
        const href = e.order_id && e.orders ? `/vendas/${e.order_id}` : e.repair_id && role !== "accountant" ? `/consertos/${e.repair_id}` : e.bill_id && role === "owner" ? `/contas/${e.bill_id}` : null;
        const name = e.order_id && e.orders ? `Pedido ${e.orders.number}` : categoryLabels[e.category];
        const button = canUndo && !e.order_id && !e.repair_id && !e.bill_id && !e.reverses_id && !reversed.has(e.id) && (
          <Dialog trigger="Desfazer" className="btn btn-quiet btn-small" title={`Desfazer ${name.toLowerCase()} de ${formatMoney(Math.abs(e.amount))}?`}>
            <ActionForm action={reverseEntry} submit="Sim, desfazer" danger>
              <input type="hidden" name="entry" value={e.id} />
              <p>Entra um lançamento contrário no caixa aberto. Os dois continuam no livro.</p>
            </ActionForm>
          </Dialog>
        );
        return (
          <Row key={e.id} link={Boolean(href)}>
            <Cell>
              {href ? <RowLink href={href}>{name}</RowLink> : <span className="font-medium">{name}</span>}
              {e.description && <Sub phone="xl">{e.description}</Sub>}
              <Sub phone>{methodLabels[e.method]} · {e.actor_name} · {formatDateTime(e.created_at)}</Sub>
              {button && <span className="mt-2 block lg:hidden">{button}</span>}
            </Cell>
            <Cell wide="xl">{e.description || "—"}</Cell>
            <Cell wide>{methodLabels[e.method]}</Cell>
            <Cell wide="xl">{e.actor_name}</Cell>
            <Cell wide>{formatDateTime(e.created_at)}<Sub phone="xl">{e.actor_name}</Sub></Cell>
            <Cell right strong><span className={e.amount > 0 ? "text-success" : ""}>{e.amount > 0 ? "+" : "−"}{formatMoney(Math.abs(e.amount))}</span></Cell>
            {canUndo && <Cell wide right>{button}</Cell>}
          </Row>
        );
      })}
    </Table>
  );
}
