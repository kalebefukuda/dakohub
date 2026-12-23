import { Receipt } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { BillForm } from "@/components/bill-form";
import { Dialog } from "@/components/dialog";
import { PayBillForm } from "@/components/pay-bill-form";
import { Badge, Facts, Field, PageHeader, Panel } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import { dueState, formatDay } from "@/lib/purchases";
import { today } from "@/lib/sales";
import { requireOwner } from "@/lib/session";
import { cancelBill, saveBill, undoPayment } from "../actions";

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

  const confirm = (trigger: string, title: string, action: typeof cancelBill, submit: string, text: string) => (
    <Dialog trigger={trigger} title={title}><ActionForm action={action} submit={submit} danger>{hidden}<p>{text}</p></ActionForm></Dialog>
  );

  return (
    <>
      <PageHeader
        title={bill.description} back="/contas" badge={<Badge tone={state.tone}>{state.label}</Badge>}
        action={
          <>
            {open && !bill.purchase_id && confirm("Cancelar conta", "Cancelar esta conta?", cancelBill, "Sim, cancelar", "Use quando a conta foi lançada por engano.")}
            {bill.paid_on && confirm("Desfazer pagamento", "Desfazer o pagamento?", undoPayment, "Sim, desfazer", "A conta volta a ficar em aberto. Se saiu da gaveta, o dinheiro volta no livro caixa.")}
            {open && (
              <Dialog trigger={bill.purchase_id ? "Mudar vencimento" : "Corrigir"} title={bill.purchase_id ? "Mudar o vencimento" : "Corrigir a conta"}>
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
              </Dialog>
            )}
            {open && (
              <Dialog className="btn btn-primary" trigger="Pagar" title={`Pagar ${bill.description}`} hint={`${formatMoney(bill.amount)}, vence em ${formatDay(bill.due_on)}`} icon={<Receipt size={19} aria-hidden />}>
                <PayBillForm bill={bill} />
              </Dialog>
            )}
          </>
        }
      />
      <Panel
        title="Dados da conta" className="max-w-3xl"
        action={bill.purchase_id && <Link className="link" href={`/compras/${bill.purchase_id}`}>Ver a compra</Link>}
      >
        <Facts items={details} />
      </Panel>
    </>
  );
}
