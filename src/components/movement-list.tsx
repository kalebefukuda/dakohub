import { formatDateTime, formatQuantity } from "@/lib/format";
import type { Database } from "@/lib/supabase/types";
import { Cell, Row, RowLink, Sub, Table } from "./ui";

type Movement = Database["public"]["Tables"]["stock_movements"]["Row"] & {
  parts?: { code: string; name: string } | null;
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
        { label: named ? "Peça" : "O que aconteceu" },
        ...(named ? [{ label: "O que aconteceu", width: "w-64", wide: true }] : []),
        { label: "Quem e quando", width: "w-56", wide: true },
        ...(named ? [] : [{ label: "Loja", width: "w-24", wide: true }]),
        { label: "Mudou", width: "w-20", right: true },
        { label: "Ficou", width: "w-20", right: true },
      ]}
    >
      {movements.map((m) => {
        const what = <>{labels[m.kind]}{m.note && <Sub>{m.note}</Sub>}</>;
        const when = formatDateTime(m.created_at);
        return (
          <Row key={m.id} link={named}>
            <Cell>
              {m.parts ? (
                <>
                  <RowLink href={`/pecas/${m.part_id}`}>{m.parts.name}</RowLink>
                  <Sub><span className="lg:hidden">{labels[m.kind]} · {when} · </span>{m.parts.code}</Sub>
                </>
              ) : <>{what}<Sub phone>{storeNames.get(m.store_id)} · {m.actor_name} · {when}</Sub></>}
            </Cell>
            {named && <Cell wide>{what}</Cell>}
            <Cell wide>{m.actor_name}<Sub>{when}</Sub></Cell>
            {!named && <Cell wide muted>{storeNames.get(m.store_id)}</Cell>}
            <Cell right strong>{m.delta > 0 ? <span className="text-success">+{formatQuantity(m.delta)}</span> : formatQuantity(m.delta).replace("-", "−")}</Cell>
            <Cell right muted>{formatQuantity(m.balance)}</Cell>
          </Row>
        );
      })}
    </Table>
  );
}
