import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Dialog } from "@/components/dialog";
import { PrintButton } from "@/components/print-button";
import { Badge, Field, PageHeader } from "@/components/ui";
import { formatDateTime, formatMoney, formatQuantity, partName } from "@/lib/format";
import { formatDocument, methodLabels } from "@/lib/sales";
import { getSession } from "@/lib/session";
import { cancelOrder } from "../../caixa/actions";

export const metadata: Metadata = { title: "Venda" };

export default async function SalePage({ params, searchParams }: PageProps<"/vendas/[id]">) {
  const { id } = await params;
  const { nova } = await searchParams;
  const { supabase, stores, canSell, canReceive } = await getSession();
  const { data: order } = await supabase
    .from("orders")
    .select("*, order_items(*), invoices(*), cash_entries(id, method, amount, reverses_id)")
    .eq("id", id)
    .maybeSingle();
  if (!order) notFound();

  const invoice = order.invoices;
  const cancelled = order.status === "cancelled";
  const store = stores.find((s) => s.id === order.store_id)?.name;
  const payments = order.cash_entries.filter((e) => e.reverses_id === null);
  const items = [...order.order_items].sort((a, b) => a.line - b.line);

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={cancelled ? `Pedido ${order.number} cancelado` : nova ? "Pagamento confirmado" : `Venda do pedido ${order.number}`}
          back={canReceive ? "/caixa" : canSell ? "/vender" : "/livro-caixa"}
          badge={cancelled ? <Badge>Cancelada</Badge> : <Badge tone="success">Paga</Badge>}
          action={
            <>
              {order.status === "paid" && canReceive && (
                <Dialog trigger="Cancelar venda" title={`Cancelar a venda do pedido ${order.number}?`}>
                  <ActionForm action={cancelOrder} submit="Sim, cancelar" danger>
                    <input type="hidden" name="order" value={order.id} />
                    <input type="hidden" name="paid" value="1" />
                    <p>As peças voltam para o estoque da {store} e o valor sai do caixa aberto agora. Devolva o dinheiro ao cliente.</p>
                    <Field label="Motivo"><input className="field" name="reason" autoComplete="off" required /></Field>
                  </ActionForm>
                </Dialog>
              )}
              {invoice && !cancelled && <PrintButton />}
              {canReceive ? <Link className="btn btn-primary" href="/caixa">Voltar ao caixa</Link> : canSell && <Link className="btn btn-primary" href="/vender">Nova venda</Link>}
            </>
          }
        >
          {cancelled
            ? `Por ${order.cancelled_by}${order.cancel_reason ? `: ${order.cancel_reason}` : "."}`
            : "O estoque foi baixado e o valor entrou no livro caixa."}
        </PageHeader>
        {order.offline_sold_at && (
          <p className="mb-5 max-w-xl rounded-[10px] bg-accent-soft px-4 py-3">
            Vendida sem internet em {formatDateTime(order.offline_sold_at)}.
            {order.review.length > 0 && <strong className="mt-1 block text-danger">Conferir: {order.review.join("; ")}.</strong>}
          </p>
        )}
        {invoice?.status === "blocked" && (
          <div className="mb-5 max-w-xl rounded-[10px] bg-danger-soft px-4 py-3">
            <p className="font-medium text-danger">Se fosse o cupom de verdade, ele não sairia</p>
            <p className="mt-1">Falta o NCM certo de: {invoice.blocked_parts.map(partName).join(", ")}. A venda está salva normalmente.</p>
          </div>
        )}
      </div>

      {invoice && (
        <article className="receipt card max-w-[360px] p-6 text-sm" aria-label="Cupom simulado">
          <p className="text-center text-base font-bold">Dakopeças {store}</p>
          <p className="my-3 border-y border-dashed border-ink py-2 text-center font-bold">
            CUPOM DE TESTE<br />SEM VALOR FISCAL
          </p>
          <ul className="grid gap-2">
            {items.map((item) => (
              <li key={item.line}>
                <p>{item.code} {partName(item.name)}</p>
                <p className="flex justify-between tabular-nums">
                  <span>{formatQuantity(item.quantity)} {item.unit} × {formatMoney(item.unit_price)}</span>
                  <span>{formatMoney(item.total)}</span>
                </p>
              </li>
            ))}
          </ul>
          <dl className="mt-3 grid gap-1 border-t border-dashed border-ink pt-3 tabular-nums">
            {order.discount > 0 && <div className="flex justify-between"><dt>Desconto</dt><dd>−{formatMoney(order.discount)}</dd></div>}
            <div className="flex justify-between text-base font-bold"><dt>Total</dt><dd>{formatMoney(order.total)}</dd></div>
            {payments.map((p) => (
              <div key={p.id} className="flex justify-between"><dt>{methodLabels[p.method]}</dt><dd>{formatMoney(p.amount)}</dd></div>
            ))}
          </dl>
          <p className="mt-3 border-t border-dashed border-ink pt-3 text-center">
            {order.customer_document ? `CPF/CNPJ ${formatDocument(order.customer_document)}` : "Consumidor não identificado"}
            <br />Pedido {order.number} · {formatDateTime(order.offline_sold_at ?? order.paid_at ?? order.created_at)}
            {cancelled && <><br /><strong>CANCELADO</strong></>}
          </p>
        </article>
      )}

    </>
  );
}
