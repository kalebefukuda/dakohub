import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { PurchaseEditor } from "@/components/purchase-editor";
import { BackLink, Badge, Cell, PageHeader, Row, RowLink, Sub, Table } from "@/components/ui";
import { formatDateTime, formatMoney, formatQuantity } from "@/lib/format";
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

  return (
    <>
      <BackLink href="/compras">Compras</BackLink>
      <PageHeader title={`Compra ${purchase.number}`} badge={<Badge tone={purchaseTones[status]}>{purchaseLabels[status]}</Badge>}>
        {status === "draft" && "Confira os itens. O estoque só muda quando você der entrada."}
        {status === "received" && `Entrou na loja ${store.name} em ${formatDateTime(purchase.received_at!)}, por ${purchase.received_by}.`}
        {status === "cancelled" && `Descartada em ${formatDateTime(purchase.cancelled_at!)}, por ${purchase.cancelled_by}. Não mexeu no estoque.`}
      </PageHeader>

      {status === "draft" ? (
        <>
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
          <details className="mt-10">
            <summary className="btn btn-quiet w-fit">Descartar esta compra</summary>
            <div className="card mt-3 max-w-xl p-5">
              <ActionForm action={cancelPurchase} submit="Sim, descartar" quiet>
                <input type="hidden" name="purchase" value={id} />
                <p className="text-muted">Use quando a compra foi lançada por engano. O estoque não muda.</p>
              </ActionForm>
            </div>
          </details>
        </>
      ) : (
        <>
          <dl className="card mb-8 grid gap-x-8 gap-y-4 p-5 sm:grid-cols-2 md:p-6 lg:grid-cols-4">
            {[
              ["Fornecedor", supplier.name],
              ["CNPJ", supplier.document ? formatDocument(supplier.document) : "Não informado"],
              ["Nota", purchase.invoice_number ? `${purchase.invoice_number}${purchase.issued_on ? `, de ${formatDay(purchase.issued_on)}` : ""}` : "Sem número"],
              ["Total", formatMoney(purchase.total)],
            ].map(([label, value]) => (
              <div key={label}><dt className="text-sm text-muted">{label}</dt><dd className="font-medium [overflow-wrap:anywhere]">{value}</dd></div>
            ))}
          </dl>

          <h2 className="mb-3 section-title">Itens</h2>
          <Table columns={[{ label: "Peça" }, { label: "Na nota", width: "w-64", wide: true }, { label: "Quantidade", width: "w-28", right: true }, { label: "Total", width: "w-28", right: true }]}>
            {items.map((item) => (
              <Row key={item.line} link={Boolean(item.parts)}>
                <Cell>
                  {item.parts && item.stocked ? (
                    <><RowLink href={`/pecas/${item.parts.id}`}>{item.parts.name}</RowLink><Sub>{item.parts.code}</Sub></>
                  ) : <><span className="font-medium">{item.description}</span><Sub>{item.stocked ? "Sem peça escolhida" : "Não vai para o estoque"}</Sub></>}
                </Cell>
                <Cell wide muted>{item.description}<Sub>{formatQuantity(item.quantity)} {item.unit}{item.pack !== 1 && ` com ${formatQuantity(item.pack)} cada`}</Sub></Cell>
                <Cell right strong>{formatQuantity(item.quantity * item.pack)} {item.parts?.unit ?? item.unit}</Cell>
                <Cell right>{formatMoney(item.total)}</Cell>
              </Row>
            ))}
          </Table>

          {status === "received" && (
            <>
              <h2 className="mb-3 mt-10 section-title">Contas a pagar</h2>
              {bills.length === 0 ? <p className="text-muted">Esta compra não gerou conta.</p> : (
                <Table columns={[{ label: "Vencimento" }, { label: "Situação", width: "w-40" }, { label: "Valor", width: "w-28", right: true }]}>
                  {bills.map((bill) => {
                    const state = bill.paid_on ? { label: "Paga", tone: "success" as const } : dueState(bill.due_on, today());
                    return (
                      <Row key={bill.id} link>
                        <Cell><RowLink href={`/contas/${bill.id}`}>{formatDay(bill.due_on)}</RowLink></Cell>
                        <Cell><Badge tone={state.tone}>{state.label}</Badge></Cell>
                        <Cell right strong>{formatMoney(bill.amount)}</Cell>
                      </Row>
                    );
                  })}
                </Table>
              )}
              <details className="mt-10">
                <summary className="btn btn-quiet w-fit">Desfazer a entrada</summary>
                <div className="card mt-3 max-w-xl p-5">
                  <ActionForm action={undoPurchase} submit="Sim, desfazer" quiet>
                    <input type="hidden" name="purchase" value={id} />
                    <p className="text-muted">As peças saem do estoque, as contas são canceladas e a compra volta para conferir. O custo das peças só muda quando você der entrada de novo.</p>
                  </ActionForm>
                </div>
              </details>
            </>
          )}
        </>
      )}
    </>
  );
}
