import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Cell, Empty, PageHeader, Row, RowLink, Sub, Table } from "@/components/ui";
import { formatDateTime, formatMoney } from "@/lib/format";
import { categoryLabels, dayRange, isDrawerOnly, methodLabels, sum, today, type CashCategory, type PaymentMethod } from "@/lib/sales";
import { getSession } from "@/lib/session";
import { reverseEntry } from "../caixa/actions";

export const metadata: Metadata = { title: "Livro caixa" };

export default async function CashBookPage({ searchParams }: PageProps<"/livro-caixa">) {
  const { supabase, profile, store, canReceive } = await getSession();
  if (profile.role === "employee" && !canReceive) redirect("/vender");
  const { dia } = await searchParams;
  const day = typeof dia === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dia) && !Number.isNaN(Date.parse(dia)) ? dia : today();
  const { from, to } = dayRange(day);
  const [{ data: entries, error }, { data: sessions, error: sessionsError }] = await Promise.all([
    supabase.from("cash_entries").select("*, orders(number)").eq("store_id", store.id).gte("created_at", from).lt("created_at", to).order("id", { ascending: false }),
    supabase.from("cash_sessions").select("*").eq("store_id", store.id).gte("opened_at", from).lt("opened_at", to).order("id"),
  ]);
  if (error || sessionsError) throw error ?? sessionsError;

  const real = entries.filter((e) => !isDrawerOnly(e.category));
  const totalOf = (key: "category" | "method", value: string) => sum(real.filter((e) => e[key] === value).map((e) => e.amount));
  const reversed = new Set(entries.map((e) => e.reverses_id));
  const groups: [string, [string, number][]][] = [
    ["Por tipo", (Object.keys(categoryLabels) as CashCategory[]).filter((c) => !isDrawerOnly(c)).map((c) => [categoryLabels[c], totalOf("category", c)])],
    ["Por forma de pagamento", (Object.keys(methodLabels) as PaymentMethod[]).map((m) => [methodLabels[m], totalOf("method", m)])],
  ];

  return (
    <>
      <PageHeader
        title={`Livro caixa: ${store.name}`}
        action={
          <form className="flex items-end gap-2">
            <input className="field w-44" type="date" name="dia" aria-label="Dia" defaultValue={day} max={today()} />
            <button className="btn btn-quiet">Ver</button>
          </form>
        }
      />
      {entries.length === 0 && sessions.length === 0 ? (
        <Empty title="Nada neste dia">As vendas e os lançamentos do caixa aparecem aqui.</Empty>
      ) : (
        <>
          <div className="grid gap-5 lg:grid-cols-2">
            {groups.map(([title, rows]) => (
              <section key={title} className="card p-5 md:p-6">
                <h2 className="mb-3 section-title">{title}</h2>
                <dl className="divide-y divide-line tabular-nums">
                  {rows.filter(([, value]) => value !== 0).map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-4 py-2.5"><dt className="text-muted">{label}</dt><dd>{formatMoney(value)}</dd></div>
                  ))}
                  <div className="flex justify-between gap-4 pt-3 text-lg font-bold"><dt>Saldo do dia</dt><dd>{formatMoney(sum(real.map((e) => e.amount)))}</dd></div>
                </dl>
              </section>
            ))}
          </div>

          {sessions.map((s) => {
            const difference = s.closed_at ? sum([s.counted_amount ?? 0, -(s.expected_amount ?? 0)]) : null;
            return (
              <p key={s.id} className="card mt-5 px-5 py-4">
                Aberto por {s.opened_by} com {formatMoney(s.opening_amount)} de troco, {formatDateTime(s.opened_at)}.{" "}
                {s.closed_at && difference !== null ? (
                  <>
                    Fechado por {s.closed_by} com {formatMoney(s.counted_amount ?? 0)}, {formatDateTime(s.closed_at)}.{" "}
                    <strong className={difference < 0 ? "text-danger" : ""}>
                      {difference === 0 ? "A gaveta bateu." : difference > 0 ? `Sobraram ${formatMoney(difference)}.` : `Faltaram ${formatMoney(-difference)}.`}
                    </strong>
                    {s.note && ` ${s.note}`}
                  </>
                ) : "Ainda está aberto."}
              </p>
            );
          })}

          <h2 className="mb-3 mt-10 section-title">Lançamentos</h2>
          {entries.length === 0 ? <p className="text-muted">Nenhum lançamento ainda.</p> : (
            <Table columns={[{ label: "Lançamento" }, { label: "Pagamento", width: "w-40", wide: true }, { label: "Quem e quando", width: "w-52", wide: true }, { label: "Valor", width: "w-32", right: true }]}>
              {entries.map((e) => {
                const href = e.order_id && e.orders ? `/vendas/${e.order_id}` : e.repair_id && profile.role !== "accountant" ? `/consertos/${e.repair_id}` : e.bill_id && profile.role === "owner" ? `/contas/${e.bill_id}` : null;
                const name = e.order_id && e.orders ? `Pedido ${e.orders.number}` : categoryLabels[e.category];
                return (
                  <Row key={e.id} link={Boolean(href)}>
                    <Cell>
                      {href ? <RowLink href={href}>{name}</RowLink> : <span className="font-medium">{name}</span>}
                      {e.description && <Sub>{e.description}</Sub>}
                      <Sub phone>{methodLabels[e.method]} · {e.actor_name} · {formatDateTime(e.created_at)}</Sub>
                      {profile.role === "owner" && !e.order_id && !e.repair_id && !e.bill_id && !e.reverses_id && !reversed.has(e.id) && (
                        <details>
                          <summary className="inline-flex min-h-11 items-center font-medium text-accent md:min-h-8">Desfazer</summary>
                          <ActionForm action={reverseEntry} submit="Sim, desfazer">
                            <input type="hidden" name="entry" value={e.id} />
                            <p>Entra um lançamento contrário no caixa aberto. Os dois continuam no livro.</p>
                          </ActionForm>
                        </details>
                      )}
                    </Cell>
                    <Cell wide muted>{methodLabels[e.method]}</Cell>
                    <Cell wide>{e.actor_name}<Sub>{formatDateTime(e.created_at)}</Sub></Cell>
                    <Cell right strong><span className={e.amount > 0 ? "text-success" : ""}>{e.amount > 0 ? "+" : "−"}{formatMoney(Math.abs(e.amount))}</span></Cell>
                  </Row>
                );
              })}
            </Table>
          )}
        </>
      )}
    </>
  );
}
