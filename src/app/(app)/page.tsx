import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, PageHeader } from "@/components/ui";
import { formatMoney, formatQuantity } from "@/lib/format";
import { dayRange, sum, today, type CashCategory } from "@/lib/sales";
import { getSession } from "@/lib/session";

export default async function OverviewPage() {
  const { supabase, profile, canSell } = await getSession();
  if (profile.role === "employee") redirect(canSell ? "/vender" : "/caixa");
  const { from, to } = dayRange(today());
  const [{ data, error }, { data: entries, error: entriesError }, { data: open, error: openError }] = await Promise.all([
    supabase.rpc("store_summary"),
    supabase.from("cash_entries").select("store_id, category, amount").gte("created_at", from).lt("created_at", to),
    supabase.from("cash_sessions").select("store_id").is("closed_at", null),
  ]);
  if (error || entriesError || openError) throw error ?? entriesError ?? openError;
  const services: CashCategory[] = ["service_appliance", "service_refrigeration", "service_workshop", "service_external"];
  const money = (store: number, categories: CashCategory[]) =>
    formatMoney(sum(entries.filter((e) => e.store_id === store && categories.includes(e.category)).map((e) => e.amount)));

  const rows = [
    ["Peças com estoque", "parts_in_stock"],
    ["Estoque baixo", "low"],
    ["Estoque negativo", "negative"],
    ["Peças já contadas", "counted"],
  ] as const;

  if (!data[0]?.active_parts) {
    return (
      <div className="card px-6 py-14 text-center">
        <h1 className="text-xl font-bold">O sistema ainda está sem peças</h1>
        <p className="mx-auto mb-6 mt-1.5 max-w-[46ch] text-muted">Traga as peças do sistema antigo da matriz para começar.</p>
        {profile.role === "owner" && <Link className="btn btn-primary" href="/ajustes/importar">Importar peças</Link>}
      </div>
    );
  }

  return (
    <>
      <PageHeader title="As duas lojas hoje">
        {formatQuantity(data[0].active_parts)} peças ativas no cadastro, o mesmo para as duas lojas.
      </PageHeader>
      <div className="grid gap-5 lg:grid-cols-2">
        {data.map((s) => (
          <section key={s.store_id} className="card p-5 md:p-6">
            <h2 className="mb-5 flex items-center justify-between gap-4 section-title">
              {s.store_name}
              {open.some((o) => o.store_id === s.store_id) ? <Badge tone="success">Caixa aberto</Badge> : <Badge>Caixa fechado</Badge>}
            </h2>
            <dl className="mb-5 grid grid-cols-2 gap-4">
              {([["Peças vendidas hoje", ["part_sale"]], ["Serviços hoje", services]] as [string, CashCategory[]][]).map(([label, categories]) => (
                <div key={label}>
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="mt-0.5 text-2xl font-bold tracking-[-0.03em] tabular-nums">{money(s.store_id, categories)}</dd>
                </div>
              ))}
            </dl>
            <dl className="divide-y divide-line border-t border-line text-sm">
              {rows.map(([label, key]) => (
                <div key={key} className="flex min-h-11 items-center justify-between gap-4">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-semibold tabular-nums">
                    {s[key] > 0 && key === "negative" ? <Badge tone="danger">{formatQuantity(s[key])}</Badge>
                      : s[key] > 0 && key === "low" ? <Badge tone="warning">{formatQuantity(s[key])}</Badge>
                      : formatQuantity(s[key])}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <p className="mt-6 text-muted">
        Para ver a lista de peças, escolha a loja e abra{" "}
        <Link className="font-medium text-accent underline underline-offset-4" href="/pecas?filtro=low">estoque baixo</Link> ou{" "}
        <Link className="font-medium text-accent underline underline-offset-4" href="/pecas?filtro=negative">estoque negativo</Link>.
      </p>
    </>
  );
}
