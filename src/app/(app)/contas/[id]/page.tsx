import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { BillForm } from "@/components/bill-form";
import { BackLink, Badge, Field, PageHeader } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import { dueState, formatDay } from "@/lib/purchases";
import { today } from "@/lib/sales";
import { requireOwner } from "@/lib/session";
import { cancelBill, payBill, saveBill, undoPayment } from "../actions";

export const metadata: Metadata = { title: "Conta" };

export default async function BillPage({ params }: PageProps<"/contas/[id]">) {
  const { id } = await params;
  const { supabase, stores } = await requireOwner();
  const [{ data: bill }, { data: suppliers, error }] = await Promise.all([
    supabase.from("bills").select("*, suppliers(name)").eq("id", id).maybeSingle(),
    supabase.from("suppliers").select("name").order("name"),
  ]);
  if (error) throw error;
  if (!bill) notFound();
  const store = stores.find((s) => s.id === bill.store_id)!;
  const open = !bill.paid_on && !bill.cancelled_at;
  const state = bill.cancelled_at ? { label: "Cancelada", tone: "neutral" as const }
    : bill.paid_on ? { label: "Paga", tone: "success" as const } : dueState(bill.due_on, today());
  const hidden = <input type="hidden" name="bill" value={id} />;
  const amount = String(bill.amount).replace(".", ",");
  const details: [string, string][] = [
    ["Fornecedor", bill.suppliers?.name ?? "Não informado"],
    ["Loja", store.name],
    ["Vencimento", formatDay(bill.due_on)],
    ["Valor", formatMoney(bill.amount)],
    ...(bill.paid_on ? [["Pagamento", `${formatMoney(bill.paid_amount!)} em ${formatDay(bill.paid_on)}, por ${bill.paid_by}`] as [string, string]] : []),
  ];

  return (
    <>
      <BackLink href="/contas">Contas a pagar</BackLink>
      <PageHeader title={bill.description} badge={<Badge tone={state.tone}>{state.label}</Badge>} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
        <section className="card p-5 md:p-6" aria-label="Dados da conta">
          <dl className="divide-y divide-line">
            {details.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-6 py-3 first:pt-0 last:pb-0">
                <dt className="text-muted">{label}</dt><dd className="text-right font-medium [overflow-wrap:anywhere]">{value}</dd>
              </div>
            ))}
          </dl>
          {bill.purchase_id && <Link className="mt-4 inline-flex min-h-11 items-center font-medium text-accent" href={`/compras/${bill.purchase_id}`}>Ver a compra</Link>}
        </section>

        {open && (
          <section className="card p-5 md:p-6">
            <h2 className="mb-4 section-title">Pagar</h2>
            <ActionForm action={payBill} submit="Marcar como paga" className="grid gap-5">
              {hidden}
              <Field label="Valor pago (R$)" hint="Mude se teve juros ou desconto.">
                <input className="field" name="amount" inputMode="decimal" autoComplete="off" defaultValue={amount} required />
              </Field>
              <Field label="Dia do pagamento"><input className="field" type="date" name="day" defaultValue={today()} max={today()} required /></Field>
              <fieldset className="grid gap-1">
                <legend className="mb-1 text-sm font-medium">De onde saiu o dinheiro</legend>
                <label className="flex min-h-11 items-center gap-3"><input type="radio" name="from" value="bank" defaultChecked className="size-5 accent-accent" /> Do banco</label>
                <label className="flex min-h-11 items-center gap-3"><input type="radio" name="from" value="drawer" className="size-5 accent-accent" /> Da gaveta do caixa, hoje</label>
                <p className="text-sm text-muted">Da gaveta, entra como despesa no livro caixa e o caixa precisa estar aberto.</p>
              </fieldset>
            </ActionForm>
          </section>
        )}
      </div>

      <div className="mt-10 grid gap-3">
        {open && (
          <details>
            <summary className="btn btn-quiet w-fit">{bill.purchase_id ? "Mudar o vencimento" : "Corrigir a conta"}</summary>
            <div className="card mt-3 max-w-2xl p-5 md:p-6">
              {bill.purchase_id ? (
                <ActionForm action={saveBill} submit="Salvar vencimento">
                  {hidden}
                  <input type="hidden" name="description" value={bill.description} />
                  <input type="hidden" name="amount" value={amount} />
                  <input type="hidden" name="store" value={bill.store_id} />
                  <Field label="Vencimento"><input className="field max-w-52" type="date" name="due" defaultValue={bill.due_on} required /></Field>
                </ActionForm>
              ) : (
                <BillForm
                  stores={stores} store={bill.store_id} suppliers={suppliers.map((s) => s.name)}
                  bill={{ id, description: bill.description, supplier: bill.suppliers?.name ?? "", due_on: bill.due_on, amount: bill.amount }}
                />
              )}
            </div>
          </details>
        )}
        {open && !bill.purchase_id && (
          <details>
            <summary className="btn btn-quiet w-fit">Cancelar esta conta</summary>
            <div className="card mt-3 max-w-xl p-5">
              <ActionForm action={cancelBill} submit="Sim, cancelar" quiet>{hidden}<p className="text-muted">Use quando a conta foi lançada por engano.</p></ActionForm>
            </div>
          </details>
        )}
        {bill.paid_on && (
          <details>
            <summary className="btn btn-quiet w-fit">Desfazer o pagamento</summary>
            <div className="card mt-3 max-w-xl p-5">
              <ActionForm action={undoPayment} submit="Sim, desfazer" quiet>
                {hidden}<p className="text-muted">A conta volta a ficar em aberto. Se saiu da gaveta, o dinheiro volta no livro caixa.</p>
              </ActionForm>
            </div>
          </details>
        )}
      </div>
    </>
  );
}
