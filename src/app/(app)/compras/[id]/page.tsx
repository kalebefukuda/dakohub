import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Dialog } from "@/components/dialog";
import { PurchaseEditor } from "@/components/purchase-editor";
import { Badge, Cell, Facts, Lead, PageHeader, Panel, PanelBody, Row, RowLink, Sub, Table } from "@/components/ui";
import { formatDateTime, formatMoney, formatQuantity, partName } from "@/lib/format";
import { dueState, formatDay, purchaseLabels, purchaseTones } from "@/lib/purchases";
import { formatDocument, today } from "@/lib/sales";
import { requireOwner } from "@/lib/session";
import { cancelPurchase, undoPurchase } from "../actions";

export const metadata: Metadata = { title: "Compra" };

const toText = (value: number) => String(value).replace(".", ",");

export default async function PurchasePage({ params }: PageProps<"/compras/[id]">) {
  const { id } = await params;
  const { supabase } = await requireOwner();
  const [{ data: purchase }, { data: stores, error }, { data: suppliers, error: suppliersError }] = await Promise.all([
    supabase.from("purchases").select("*, suppliers(*), purchase_items(*, parts(id, code, name, unit, price, part_costs(cost))), bills(*)").eq("id", id).maybeSingle(),
    supabase.from("stores").select("id, name, cnpj").order("id"),
    supabase.from("suppliers").select("name").order("name"),
  ]);
  if (error || suppliersError) throw error ?? suppliersError;
  if (!purchase) notFound();
  const { status, suppliers: supplier } = purchase;
  const items = [...purchase.purchase_items].sort((a, b) => a.line - b.line);
  const bills = purchase.bills.filter((b) => !b.cancelled_at).sort((a, b) => a.due_on.localeCompare(b.due_on));
  const store = stores.find((s) => s.id === purchase.store_id)!;

  const confirm = (trigger: string, title: string, action: typeof undoPurchase, submit: string, text: string) => (
    <Dialog trigger={trigger} title={title}>
      <ActionForm action={action} submit={submit} danger><input type="hidden" name="purchase" value={id} /><p>{text}</p></ActionForm>
    </Dialog>
  );

  return (
    <>
      <PageHeader
        title={`Compra ${purchase.number}`} back="/compras" badge={<Badge tone={purchaseTones[status]}>{purchaseLabels[status]}</Badge>}
        action={
          status === "draft" ? confirm("Descartar", "Descartar esta compra?", cancelPurchase, "Sim, descartar", "Use quando a compra foi lançada por engano. O estoque não muda.")
          : status === "received" && confirm(
            "Desfazer a entrada", "Desfazer a entrada desta compra?", undoPurchase, "Sim, desfazer",
            "As peças saem do estoque, as contas são canceladas e a compra volta para conferir. O custo das peças só muda quando você der entrada de novo.",
          )
        }
      >
        {status === "draft" && "Confira os itens. O estoque só muda quando você der entrada."}
        {status === "received" && `Entrou na loja ${store.name} em ${formatDateTime(purchase.received_at!)}, por ${purchase.received_by}.`}
        {status === "cancelled" && `Descartada em ${formatDateTime(purchase.cancelled_at!)}, por ${purchase.cancelled_by}. Não mexeu no estoque.`}
      </PageHeader>

      {status === "draft" ? (
        <PurchaseEditor
          stores={stores} suppliers={suppliers.map((s) => s.name)}
          initial={{
            id, store: purchase.store_id, supplier: supplier.name, document: supplier.document ? formatDocument(supplier.document) : "",
            key: purchase.invoice_key ?? "", number: purchase.invoice_number ?? "", issuedOn: purchase.issued_on ?? "", total: toText(purchase.total),
            lines: items.map((item) => ({
              supplierCode: item.supplier_code ?? "", description: item.description, unit: item.unit,
              quantity: toText(item.quantity), total: toText(item.total), pack: toText(item.pack), stocked: item.stocked,
              part: item.parts && { ...item.parts, cost: item.parts.part_costs?.cost ?? null },
            })),
            installments: (purchase.installments as { due_on: string; amount: number }[]).map((i) => ({ dueOn: i.due_on, amount: toText(i.amount) })),
          }}
        />
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <Panel title="Itens">
            <Table columns={[{ label: "Código / Peça" }, { label: "Na nota", width: "w-60", wide: true }, { label: "Quantidade", width: "w-28", right: true, wide: true }, { label: "Total", width: "w-28", right: true }]}>
              {items.map((item) => {
                const arrived = `${formatQuantity(item.quantity * item.pack)} ${item.parts?.unit ?? item.unit}`;
                return (
                  <Row key={item.line} link={Boolean(item.parts)}>
                    <Cell>
                      {item.parts && item.stocked ? (
                        <Lead code={item.parts.code}><RowLink href={`/pecas/${item.parts.id}`}>{partName(item.parts.name)}</RowLink><Sub phone>{item.parts.code}</Sub></Lead>
                      ) : <><span className="font-medium">{item.description}</span><Sub>{item.stocked ? "Sem peça escolhida" : "Não vai para o estoque"}</Sub></>}
                      <Sub phone>{arrived}</Sub>
                    </Cell>
                    <Cell wide muted>{item.description}<Sub>{formatQuantity(item.quantity)} {item.unit}{item.pack !== 1 && ` com ${formatQuantity(item.pack)} cada`}</Sub></Cell>
                    <Cell right strong wide>{arrived}</Cell>
                    <Cell right>{formatMoney(item.total)}</Cell>
                  </Row>
                );
              })}
            </Table>
          </Panel>
          <div className="grid gap-5">
            <Panel title="Nota">
              <Facts
                items={[
                  ["Fornecedor", supplier.name],
                  ["CNPJ", supplier.document ? formatDocument(supplier.document) : "Não informado"],
                  ["Nota", purchase.invoice_number ? `${purchase.invoice_number}${purchase.issued_on ? `, de ${formatDay(purchase.issued_on)}` : ""}` : "Sem número"],
                  ["Total", formatMoney(purchase.total)],
                ]}
              />
            </Panel>
            {status === "received" && (
              <Panel title="Contas a pagar">
                {bills.length === 0 ? <PanelBody><p className="text-muted">Esta compra não gerou conta.</p></PanelBody> : (
                  <ul className="divide-y divide-line">
                    {bills.map((bill) => {
                      const state = bill.paid_on ? { label: "Paga", tone: "success" as const } : dueState(bill.due_on, today());
                      return (
                        <li key={bill.id}>
                          <Link href={`/contas/${bill.id}`} className="flex items-center justify-between gap-3 px-4 py-3 -outline-offset-2 transition-colors hover:bg-subtle">
                            <span><span className="mr-2">{formatDay(bill.due_on)}</span><Badge tone={state.tone}>{state.label}</Badge></span>
                            <span className="font-semibold tabular-nums">{formatMoney(bill.amount)}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Panel>
            )}
          </div>
        </div>
      )}
    </>
  );
}
