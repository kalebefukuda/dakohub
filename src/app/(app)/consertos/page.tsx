import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Filters, Pages } from "@/components/list-controls";
import { Empty, PageHeader } from "@/components/ui";
import { formatDateTime, formatMoney } from "@/lib/format";
import { readSearch } from "@/lib/parts";
import { formatPhone, statusLabels, type RepairStatus } from "@/lib/repairs";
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
  const { data: repairs, count, error } = await query
    .order("created_at", { ascending: !text && oldestFirst })
    .range(start, start + SIZE - 1);
  if (error) throw error;

  return (
    <>
      <PageHeader title={`Consertos: ${store.name}`} action={<Link className="btn btn-primary" href="/consertos/novo">Novo conserto</Link>} />
      <form className="flex gap-2">
        <input className="field" type="search" name="q" defaultValue={text} aria-label="Buscar conserto" placeholder="Nome, telefone ou número do conserto" />
        <button className="btn btn-quiet">Buscar</button>
      </form>
      {text ? (
        <p className="my-4 flex min-h-11 items-center gap-3 text-muted">
          Resultado para “{text}”. <Link className="font-medium text-accent underline underline-offset-4" href="/consertos">Limpar busca</Link>
        </p>
      ) : (
        <Filters path="/consertos" search={search} options={filters.map(([value, label]) => [value, label])} />
      )}
      {repairs.length === 0 ? (
        <Empty title="Nenhum conserto aqui">{text ? "Confira o nome, o telefone ou o número." : "Quando um aparelho chegar, toque em Novo conserto."}</Empty>
      ) : (
        <ul className="card divide-y divide-line overflow-hidden">
          {repairs.map((repair) => (
            <li key={repair.id}>
              <Link href={`/consertos/${repair.id}`} className="flex items-center justify-between gap-4 px-4 py-4 -outline-offset-2 transition-colors hover:bg-canvas md:px-6">
                <span className="min-w-0">
                  <span className="block font-semibold">{repair.appliance}{repair.brand_model && ` ${repair.brand_model}`}</span>
                  <span className="block text-sm text-muted">
                    {repair.number} · {repair.customer_name}{repair.customer_phone && ` · ${formatPhone(repair.customer_phone)}`}
                  </span>
                  <span className="block text-sm text-muted">Chegou em {formatDateTime(repair.created_at)}</span>
                </span>
                <span className="grid shrink-0 justify-items-end gap-1.5 text-right">
                  {repair.status !== "received" && <span className="font-bold tabular-nums">{formatMoney(repair.total)}</span>}
                  <span className="max-w-36 text-sm font-medium text-muted md:max-w-none">{statusLabels[repair.status]}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pages path="/consertos" search={search} total={count ?? 0} size={SIZE} />
    </>
  );
}
