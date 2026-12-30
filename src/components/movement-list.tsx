import { ArrowLeftRight, CalendarDays, Store, UserRound } from "lucide-react";
import { formatDateTime, formatQuantity, partName } from "@/lib/format";
import type { Database } from "@/lib/supabase/types";
import { PartPhoto } from "./part-photo";
import { Cell, Lead, Row, RowLink, Sub, Table } from "./ui";

type Movement = Database["public"]["Tables"]["stock_movements"]["Row"] & {
  parts?: { code: string; name: string; photo: string | null; group_name: string | null } | null;
};

const labels: Record<Movement["kind"], string> = {
  import: "Importação",
  count: "Contagem",
  adjustment: "Ajuste",
  transfer_out: "Foi para a outra loja",
  transfer_in: "Veio da outra loja",
  sale: "Venda",
  sale_return: "Venda cancelada",
  repair_use: "Usada em conserto",
  repair_return: "Voltou do conserto",
  purchase: "Compra",
  purchase_return: "Compra desfeita",
};

export function MovementList({ movements, storeNames }: { movements: Movement[]; storeNames: Map<number, string> }) {
  const named = movements.some((m) => m.parts);
  return (
    <Table
      columns={[
        { label: named ? "Código / Peça" : "O que aconteceu" },
        ...(named ? [{ label: "O que aconteceu", width: "w-60", wide: true, icon: ArrowLeftRight }] : [{ label: "Loja", width: "w-24", wide: true, icon: Store }]),
        { label: "Quem fez", width: "w-44", wide: "xl", icon: UserRound },
        { label: "Quando", width: "w-36", wide: true, icon: CalendarDays },
        { label: "Mudou", width: "w-20", right: true },
        { label: "Ficou", width: "w-20", right: true, wide: true },
      ]}
    >
      {movements.map((m) => {
        const what = <>{labels[m.kind]}{m.note && <Sub>{m.note}</Sub>}</>;
        const when = formatDateTime(m.created_at);
        const left = `ficou ${formatQuantity(m.balance)}`;
        return (
          <Row key={m.id} link={named}>
            <Cell>
              {m.parts ? (
                <Lead code={m.parts.code} picture={<PartPhoto photo={m.parts.photo} name={m.parts.name} group={m.parts.group_name} small />}>
                  <RowLink href={`/pecas/${m.part_id}`}>{partName(m.parts.name)}</RowLink>
                  <Sub phone>{labels[m.kind]} · {left}</Sub>
                  <Sub phone>{when} · {m.parts.code}</Sub>
                </Lead>
              ) : <>{what}<Sub phone>{storeNames.get(m.store_id)} · {left} · {m.actor_name} · {when}</Sub></>}
            </Cell>
            <Cell wide>{named ? what : storeNames.get(m.store_id)}</Cell>
            <Cell wide="xl">{m.actor_name}</Cell>
            <Cell wide>{when}<Sub phone="xl">{m.actor_name}</Sub></Cell>
            <Cell right strong>{m.delta > 0 ? <span className="text-success">+{formatQuantity(m.delta)}</span> : formatQuantity(m.delta).replace("-", "−")}</Cell>
            <Cell right wide muted>{formatQuantity(m.balance)}</Cell>
          </Row>
        );
      })}
    </Table>
  );
}
