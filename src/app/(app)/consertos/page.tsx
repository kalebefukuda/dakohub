import { CalendarDays, Phone, Plus, Tag, UserRound, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Filters, Pages } from "@/components/list-controls";
import { PartPhoto } from "@/components/part-photo";
import { SearchBox } from "@/components/search-box";
import { Badge, Cell, Empty, Lead, ListTop, PageHeader, Panel, Row, RowLink, Sub, Table } from "@/components/ui";
import { formatDateTime, formatMoney } from "@/lib/format";
import { readSearch } from "@/lib/parts";
import { formatPhone, statusLabels, statusTones, type RepairStatus } from "@/lib/repairs";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Consertos" };
const SIZE = 50;

const filters: [string, string, RepairStatus[]][] = [
  ["aqui", "Na loja", ["received", "quoted", "approved", "ready", "refused"]],
  ["avaliar", "Para avaliar", ["received"]],
  ["resposta", "Esperando resposta", ["quoted"]],
  ["conserto", "Em conserto", ["approved"]],
  ["retirar", "Para retirar", ["ready", "refused"]],
  ["entregues", "Entregues", ["delivered"]],
  ["cancelados", "Cancelados", ["cancelled"]],
];

export default async function RepairsPage({ searchParams }: PageProps<"/consertos">) {
  const { supabase, profile, store } = await getSession();
  if (profile.role === "accountant") redirect("/pecas");
  const search = readSearch(await searchParams, "aqui");
  const [, , statuses] = filters.find(([value]) => value === search.filter) ?? filters[0];
  const text = search.query.trim();
  const digits = text.replace(/\D/g, "");
  // Waiting ones start with the oldest, finished ones with the newest.
  const oldestFirst = !["delivered", "cancelled"].includes(statuses[0]);

  let query = supabase.from("repairs").select("*", { count: "exact" }).eq("store_id", store.id);
  // A search looks everywhere, so nobody has to guess the step.
  if (!text) query = query.in("status", statuses);
  else if (digits && !/\p{L}/u.test(text)) query = query.or(`customer_phone.like.*${digits}*${digits.length <= 9 ? `,number.eq.${digits}` : ""}`);
  else query = query.ilike("customer_name", `%${text.replace(/[\\%_]/g, "\\$&")}%`);
  const start = (search.page - 1) * SIZE;
  const [{ data: repairs, count, error }, { data: waiting, error: waitingError }] = await Promise.all([
    query.order("created_at", { ascending: !text && oldestFirst }).range(start, start + SIZE - 1),
    // Only what is still in the store gets a number on its tab.
    supabase.from("repairs").select("status").eq("store_id", store.id).in("status", filters[0][2]),
  ]);
  if (error || waitingError) throw error ?? waitingError;

  const create = <Link className="btn btn-primary" href="/consertos/novo"><Plus size={18} aria-hidden /> Novo conserto</Link>;
  const many = (list: RepairStatus[]) => waiting.filter((r) => list.includes(r.status)).length;

  return (
    <>
      <PageHeader title="Consertos" action={create}>Do aparelho que chega até a entrega, na {store.name}.</PageHeader>
      <Panel
        top={
          <ListTop search={<SearchBox placeholder="Nome, telefone ou número" />}>
            {text ? <p className="py-1.5 text-sm text-muted">Procurando “{text}” em todos os consertos</p> : (
              <Filters path="/consertos" search={search} options={filters.map(([value, label, list]) => [value, label, many(list)])} />
            )}
          </ListTop>
        }
        footer={<Pages path="/consertos" search={search} total={count ?? 0} size={SIZE} />}
      >
        {repairs.length === 0 ? (
          <Empty icon={<Wrench size={22} strokeWidth={1.8} aria-hidden />} title={text ? "Nenhum conserto encontrado" : "Nenhum conserto aqui"} action={!text && search.filter === "aqui" && create}>
            {text ? "Confira o nome, o telefone ou o número." : "Quando um aparelho chegar, abra um conserto."}
          </Empty>
        ) : (
          <Table
            columns={[
              { label: "Conserto / Aparelho" },
              { label: "Cliente", width: "w-52", wide: true, icon: UserRound },
              { label: "Telefone", width: "w-40", wide: "xl", icon: Phone },
              { label: "Chegou", width: "w-36", wide: "xl", icon: CalendarDays },
              { label: "Situação", width: "w-44", wide: true },
              { label: "Valor", width: "w-28", right: true, wide: true, icon: Tag },
            ]}
          >
            {repairs.map((repair) => (
              <Row key={repair.id} link>
                <Cell>
                  <Lead code={repair.number} picture={<PartPhoto name={repair.appliance} small />}>
                    <RowLink href={`/consertos/${repair.id}`}>{repair.appliance}{repair.brand_model && ` ${repair.brand_model}`}</RowLink>
                    <Sub phone>Conserto {repair.number} · {repair.customer_name}</Sub>
                    <Sub phone><Badge tone={statusTones[repair.status]}>{statusLabels[repair.status]}</Badge></Sub>
                  </Lead>
                </Cell>
                <Cell wide>{repair.customer_name}</Cell>
                <Cell wide="xl">{repair.customer_phone ? formatPhone(repair.customer_phone) : "—"}</Cell>
                <Cell wide="xl">{formatDateTime(repair.created_at)}</Cell>
                <Cell wide><Badge tone={statusTones[repair.status]}>{statusLabels[repair.status]}</Badge></Cell>
                <Cell wide right strong>{repair.status === "received" ? "—" : formatMoney(repair.total)}</Cell>
              </Row>
            ))}
          </Table>
        )}
      </Panel>
    </>
  );
}
