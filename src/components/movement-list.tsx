import Link from "next/link";
import { formatDateTime, formatQuantity } from "@/lib/format";
import type { Database } from "@/lib/supabase/types";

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
};

export function MovementList({ movements, storeNames }: { movements: Movement[]; storeNames: Map<number, string> }) {
  return (
    <ul className="card divide-y divide-line">
      {movements.map((m) => (
        <li key={m.id} className="flex items-start justify-between gap-4 px-4 py-3.5 md:px-5">
          <div className="min-w-0">
            {m.parts && (
              <Link href={`/pecas/${m.part_id}`} className="block font-medium [overflow-wrap:anywhere] hover:text-accent">
                {m.parts.code} · {m.parts.name}
              </Link>
            )}
            <p className={m.parts ? "text-sm" : "font-medium"}>
              {labels[m.kind]}{m.note && <span className="font-normal text-muted"> · {m.note}</span>}
            </p>
            <p className="text-sm text-muted">
              {storeNames.get(m.store_id)} · {m.actor_name} · {formatDateTime(m.created_at)}
            </p>
          </div>
          <p className="shrink-0 text-right tabular-nums">
            <span className="block font-semibold">{m.delta > 0 ? "+" : ""}{formatQuantity(m.delta)}</span>
            <span className="text-sm text-muted">ficou {formatQuantity(m.balance)}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}
