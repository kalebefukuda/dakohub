import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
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
      <div className="card overflow-x-auto">
        <table className="w-full tabular-nums">
          <thead>
            <tr className="border-b border-line text-sm text-muted">
              <th className="px-4 py-3 text-left font-medium md:px-6">Loja</th>
              {data.map((s) => <th key={s.store_id} className="px-4 py-3 text-right font-medium md:px-6">{s.store_name}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {([["Venda de peças hoje", ["part_sale"]], ["Serviços hoje", services]] as [string, CashCategory[]][]).map(([label, categories]) => (
              <tr key={label}>
                <th scope="row" className="px-4 py-5 text-left font-medium md:px-6">{label}</th>
                {data.map((s) => (
                  <td key={s.store_id} className="px-4 py-5 text-right text-lg font-bold tracking-[-0.03em] md:px-6 md:text-2xl">{money(s.store_id, categories)}</td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row" className="px-4 py-5 text-left font-medium md:px-6">Caixa</th>
              {data.map((s) => (
                <td key={s.store_id} className="px-4 py-5 text-right md:px-6">{open.some((o) => o.store_id === s.store_id) ? "Aberto" : "Fechado"}</td>
              ))}
            </tr>
            {rows.map(([label, key]) => (
              <tr key={key}>
                <th scope="row" className="px-4 py-5 text-left font-medium md:px-6">{label}</th>
                {data.map((s) => (
                  <td key={s.store_id} className="px-4 py-5 text-right text-2xl font-bold tracking-[-0.03em] md:px-6">
                    {formatQuantity(s[key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-6 text-muted">
        Para ver a lista de peças, escolha a loja e abra{" "}
        <Link className="font-medium text-accent underline underline-offset-4" href="/pecas?filtro=low">estoque baixo</Link> ou{" "}
        <Link className="font-medium text-accent underline underline-offset-4" href="/pecas?filtro=negative">estoque negativo</Link>.
      </p>
    </>
  );
}
