import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { PaymentForm } from "@/components/payment-form";
import { PrintButton } from "@/components/print-button";
import { BackLink, Badge, Field, PageHeader } from "@/components/ui";
import { formatDateTime, formatMoney, formatQuantity } from "@/lib/format";
import { formatPhone, statusLabels, statusTones, type RepairStatus } from "@/lib/repairs";
import { methodLabels, sum, type PaymentMethod } from "@/lib/sales";
import { getSession } from "@/lib/session";
import {
  approveRepair, cancelRepair, finishRepair, handBack, markPart, payRepair, refuseRepair, reopenRepair, undoDelivery,
} from "../actions";

export const metadata: Metadata = { title: "Conserto" };

export default async function RepairPage({ params }: PageProps<"/consertos/[id]">) {
  const { id } = await params;
  const { supabase, stores, canReceive } = await getSession();
  const { data: repair } = await supabase
    .from("repairs")
    .select("*, repair_items(*), technicians(name), cash_entries(method, amount)")
    .eq("id", id)
    .maybeSingle();
  if (!repair) notFound();

  const { status } = repair;
  const store = stores.find((s) => s.id === repair.store_id)?.name;
  const items = [...repair.repair_items].sort((a, b) => a.line - b.line);
  const quoted = sum([repair.labor, repair.parts_total]);
  const refused = status === "refused" || (status === "delivered" && repair.approved_total === null);
  const closed = status === "delivered" || status === "cancelled";
  const canQuote = status === "received" || status === "quoted" || status === "approved";
  // Undone payments cancel themselves out here.
  const payments = (Object.keys(methodLabels) as PaymentMethod[])
    .map((method) => [method, sum(repair.cash_entries.filter((e) => e.method === method).map((e) => e.amount))] as const)
    .filter(([, amount]) => amount !== 0);
  const hidden = <input type="hidden" name="repair" value={repair.id} />;

  const refuse = (label: string) => (
    <details>
      <summary className="btn btn-quiet">{label}</summary>
      <div className="mt-4">
        <ActionForm action={refuseRepair} submit="Confirmar que não aprovou">
          {hidden}
          {items.some((i) => i.used) && <p>As peças já usadas voltam para o estoque. Tire do aparelho antes.</p>}
          <Field label="Taxa pelo orçamento (R$)" hint="Deixe em branco se não vai cobrar.">
            <input className="field max-w-44" name="fee" inputMode="decimal" autoComplete="off" />
          </Field>
        </ActionForm>
      </div>
    </details>
  );

  let next: ReactNode = null;
  if (status === "received") {
    next = (
      <Step title="Falta avaliar o aparelho">
        <p className="mb-5 text-muted">Depois que o técnico olhar, coloque a mão de obra e as peças.</p>
        <Link className="btn btn-primary" href={`/consertos/${id}/orcamento`}>Fazer orçamento</Link>
      </Step>
    );
  } else if (status === "quoted") {
    next = (
      <Step title="O cliente aprovou?">
        <p className="mb-5 text-muted">
          Avise o cliente que o conserto fica em <strong className="text-ink">{formatMoney(quoted)}</strong>
          {repair.customer_phone && ` pelo telefone ${formatPhone(repair.customer_phone)}`}.
          {repair.approved_total !== null && ` Antes ele tinha aprovado ${formatMoney(repair.approved_total)}.`}
        </p>
        <div className="grid gap-3">
          <ActionForm action={approveRepair} submit="Sim, aprovou">{hidden}<input type="hidden" name="total" value={quoted} /></ActionForm>
          {refuse("Não aprovou")}
        </div>
      </Step>
    );
  } else if (status === "approved") {
    next = (
      <Step title="Em conserto">
        <p className="mb-5 text-muted">
          {items.length ? "Marque cada peça quando ela for usada. Nessa hora ela sai do estoque." : "Este conserto não tem peça."} Quando terminar, avise aqui.
        </p>
        <div className="grid gap-3">
          <ActionForm action={finishRepair} submit="Conserto pronto">{hidden}</ActionForm>
          {refuse("O cliente desistiu")}
        </div>
      </Step>
    );
  } else if (status === "ready" || status === "refused") {
    next = (
      <>
        {repair.total === 0 ? (
          <Step title="Entregar o aparelho">
            <p className="mb-5 text-muted">Não tem nada para receber.</p>
            <ActionForm action={handBack} submit="Aparelho entregue">{hidden}</ActionForm>
          </Step>
        ) : canReceive ? (
          <PaymentForm key={repair.total} total={repair.total} pay={payRepair.bind(null, repair.id, repair.total)} />
        ) : (
          <Step title="Para retirar">
            <p className="text-muted">O cliente paga <strong className="text-ink">{formatMoney(repair.total)}</strong> no caixa e leva o aparelho.</p>
          </Step>
        )}
        <div className="mt-4">
          {status === "ready" ? (
            <ActionForm action={reopenRepair} submit="Voltar para o conserto" quiet>{hidden}</ActionForm>
          ) : (
            quoted > 0 && <ActionForm action={approveRepair} submit={`Mudou de ideia e aprovou ${formatMoney(quoted)}`} quiet>{hidden}<input type="hidden" name="total" value={quoted} /></ActionForm>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <div className="print:hidden">
        <BackLink href="/consertos">Consertos</BackLink>
        <PageHeader title={`Conserto ${repair.number}`} badge={<Badge tone={statusTones[status]}>{statusLabels[status]}</Badge>} action={status !== "cancelled" && <PrintButton />}>
          {repair.appliance} de {repair.customer_name}
          {status === "delivered" && repair.delivered_at && `, entregue em ${formatDateTime(repair.delivered_at)}, por ${repair.delivered_by}`}
          {status === "cancelled" && `, cancelado por ${repair.cancelled_by}: ${repair.cancel_reason}`}
        </PageHeader>
        {status !== "cancelled" && <Steps status={status} refused={refused} />}
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
          <div className="grid gap-6">
            <section className="card p-5 md:p-6">
              <div className="mb-3 flex items-start justify-between gap-4">
                <h2 className="section-title">{repair.appliance}{repair.brand_model && ` ${repair.brand_model}`}</h2>
                {!closed && <Link className="font-medium text-accent" href={`/consertos/${id}/editar`}>Corrigir</Link>}
              </div>
              <dl className="grid gap-3">
                <Detail label="Cliente">{repair.customer_name}{repair.customer_phone && ` · ${formatPhone(repair.customer_phone)}`}</Detail>
                <Detail label="Defeito">{repair.defect}</Detail>
                {repair.accessories && <Detail label="Veio junto">{repair.accessories}</Detail>}
                <Detail label="Chegou">{formatDateTime(repair.created_at)} · {store} · recebido por {repair.created_by}</Detail>
              </dl>
            </section>

            {status !== "received" && (
              <section className="card p-5 md:p-6">
                <div className="mb-3 flex items-start justify-between gap-4">
                  <h2 className="section-title">Orçamento</h2>
                  {canQuote && <Link className="font-medium text-accent" href={`/consertos/${id}/orcamento`}>Alterar</Link>}
                </div>
                <dl className="mb-4 grid gap-3">
                  {repair.diagnosis && <Detail label="O que precisa ser feito">{repair.diagnosis}</Detail>}
                  {repair.technicians && <Detail label="Técnico">{repair.technicians.name}</Detail>}
                </dl>
                <ul className="divide-y divide-line border-y border-line">
                  <li className="flex justify-between gap-4 py-3"><span>Mão de obra</span><span className="tabular-nums">{formatMoney(repair.labor)}</span></li>
                  {items.map((item) => (
                    <li key={item.part_id} className="py-3">
                      <div className="flex justify-between gap-4">
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                          {item.name}
                          <span className="block text-sm text-muted">
                            {item.code} · {formatQuantity(item.quantity)} {item.unit} × {formatMoney(item.unit_price)}{item.used && " · usada"}
                          </span>
                        </span>
                        <span className="tabular-nums">{formatMoney(item.total)}</span>
                      </div>
                      {(status === "approved" || (status === "quoted" && item.used)) && (
                        <div className="mt-2">
                          <ActionForm action={markPart} submit={item.used ? "Devolver ao estoque" : "Usei esta peça"} quiet>
                            {hidden}
                            <input type="hidden" name="part" value={item.part_id} />
                            <input type="hidden" name="used" value={item.used ? "0" : "1"} />
                          </ActionForm>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="flex items-baseline justify-between pt-4">
                  <span className="text-muted">Total</span><span className="text-2xl font-bold tracking-[-0.03em] tabular-nums">{formatMoney(quoted)}</span>
                </p>
                {refused && <p className="mt-2 text-muted">Não aprovado. {repair.total > 0 ? `Taxa pelo orçamento: ${formatMoney(repair.total)}.` : "Sem taxa."}</p>}
              </section>
            )}
          </div>
          {/* On a phone the next step comes before the details. */}
          {next && <div className="order-first lg:order-none">{next}</div>}
        </div>

        {!closed && (
          <details className="mt-10 max-w-xl">
            <summary className="btn btn-quiet">Cancelar este conserto</summary>
            <div className="card mt-3 p-5">
              <ActionForm action={cancelRepair} submit="Cancelar conserto">
                {hidden}
                <p>Use só se foi aberto por engano. As peças usadas voltam para o estoque.</p>
                <Field label="Motivo"><input className="field" name="reason" autoComplete="off" required /></Field>
              </ActionForm>
            </div>
          </details>
        )}
        {status === "delivered" && (canReceive || repair.total === 0) && (
          <details className="mt-10 max-w-xl">
            <summary className="btn btn-quiet">Desfazer a entrega</summary>
            <div className="card mt-3 p-5">
              <ActionForm action={undoDelivery} submit="Desfazer entrega">
                {hidden}
                <p>{repair.total > 0 ? "O valor sai do caixa aberto agora e o conserto volta para a lista de retirada. Devolva o dinheiro ao cliente." : "O conserto volta para a lista de retirada."}</p>
                <Field label="Motivo"><input className="field" name="reason" autoComplete="off" required /></Field>
              </ActionForm>
            </div>
          </details>
        )}
      </div>

      {status !== "cancelled" && (
        <article className="receipt card hidden max-w-[360px] p-6 text-sm print:block" aria-label="Comprovante">
          <p className="text-center text-base font-bold">Dakopeças {store}</p>
          <p className="my-3 border-y border-dashed border-ink py-2 text-center font-bold">
            {status === "delivered" ? "ENTREGA DE CONSERTO" : "ENTRADA PARA CONSERTO"} {repair.number}<br />SEM VALOR FISCAL
          </p>
          <dl className="grid gap-1.5">
            <Detail label="Cliente">{repair.customer_name}{repair.customer_phone && ` · ${formatPhone(repair.customer_phone)}`}</Detail>
            <Detail label="Aparelho">{repair.appliance}{repair.brand_model && ` ${repair.brand_model}`}</Detail>
            <Detail label="Defeito">{repair.defect}</Detail>
            {repair.accessories && <Detail label="Veio junto">{repair.accessories}</Detail>}
            <Detail label="Entrada">{formatDateTime(repair.created_at)}</Detail>
          </dl>
          {status === "delivered" && (
            <>
              <dl className="mt-3 grid gap-1 border-t border-dashed border-ink pt-3 tabular-nums">
                {refused ? (
                  <Row label="Orçamento não aprovado" value={repair.total} />
                ) : (
                  <>
                    <Row label="Mão de obra" value={repair.labor} />
                    {items.map((i) => <Row key={i.part_id} label={`${formatQuantity(i.quantity)} ${i.unit} ${i.name}`} value={i.total} />)}
                  </>
                )}
                <div className="flex justify-between text-base font-bold"><dt>Total</dt><dd>{formatMoney(repair.total)}</dd></div>
                {payments.map(([method, amount]) => <Row key={method} label={methodLabels[method]} value={amount} />)}
              </dl>
              <p className="mt-3 border-t border-dashed border-ink pt-3 text-center">
                Entregue em {formatDateTime(repair.delivered_at!)}
                {repair.warranty_days && <><br /><strong>Garantia do conserto: {repair.warranty_days} dias a partir da entrega</strong></>}
              </p>
            </>
          )}
        </article>
      )}
    </>
  );
}

const steps = ["Entrada", "Orçamento", "Conserto", "Pronto", "Entregue"];
const reached: Record<Exclude<RepairStatus, "cancelled">, number> = { received: 0, quoted: 1, approved: 2, ready: 3, refused: 3, delivered: 4 };

/** Where the appliance is, at a glance. A refused quote skips the repair itself. */
function Steps({ status, refused }: { status: Exclude<RepairStatus, "cancelled">; refused: boolean }) {
  const shown = steps.map((label, index) => ({ label: index === 3 && refused ? "Para retirar" : label, index })).filter(({ index }) => !(refused && index === 2));
  return (
    <ol className="mb-6 flex gap-1.5" aria-label="Etapas do conserto">
      {shown.map(({ label, index }) => {
        const current = index === reached[status];
        return (
          <li key={label} aria-current={current ? "step" : undefined} className="min-w-0 flex-1">
            <span className={`block h-1 rounded-full ${index <= reached[status] ? "bg-accent" : "bg-line"}`} />
            <span className={`mt-2 block truncate text-[11px] tracking-tight md:text-[13px] ${current ? "font-semibold text-accent-strong" : "text-muted"}`}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Step({ title, children }: { title: string; children: ReactNode }) {
  return <section className="card p-5 md:p-6"><h2 className="mb-2 section-title">{title}</h2>{children}</section>;
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt className="text-sm text-muted">{label}</dt><dd className="[overflow-wrap:anywhere]">{children}</dd></div>;
}

function Row({ label, value }: { label: string; value: number }) {
  return <div className="flex justify-between gap-3"><dt className="min-w-0">{label}</dt><dd>{formatMoney(value)}</dd></div>;
}
