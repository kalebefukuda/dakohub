import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { formatQuantity } from "@/lib/format";
import { getSession } from "@/lib/session";

export default async function OverviewPage() {
  const { supabase, profile } = await getSession();
  if (profile.role === "employee") redirect("/pecas");
  const { data, error } = await supabase.rpc("store_summary");
  if (error) throw error;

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
              <th className="px-4 py-3 text-left font-medium md:px-6">Estoque</th>
              {data.map((s) => <th key={s.store_id} className="px-4 py-3 text-right font-medium md:px-6">{s.store_name}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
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
        Para ver a lista, escolha a loja e abra{" "}
        <Link className="font-medium text-accent underline underline-offset-4" href="/pecas?filtro=low">estoque baixo</Link> ou{" "}
        <Link className="font-medium text-accent underline underline-offset-4" href="/pecas?filtro=negative">estoque negativo</Link>.
      </p>
    </>
  );
}
