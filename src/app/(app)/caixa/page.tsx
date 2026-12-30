import { ArrowUpDown, Lock, ShoppingCart, Wallet, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { CashEntries } from "@/components/cash-entries";
import { CashEntryForm } from "@/components/cash-entry-form";
import { CloseCashForm } from "@/components/close-cash-form";
import { Dialog } from "@/components/dialog";
import { QueueWatcher } from "@/components/queue-watcher";
import { Badge, Cell, Empty, Field, IconTile, PageHeader, Panel, Row, RowLink, Stats, Sub, Table } from "@/components/ui";
import { formatDateTime, formatMoney, partName } from "@/lib/format";
import { statusLabels, statusTones } from "@/lib/repairs";
import { isDrawerOnly, sum, type PaymentMethod } from "@/lib/sales";
import { getSession } from "@/lib/session";
import { openCash } from "./actions";

export const metadata: Metadata = { title: "Caixa" };
const LATEST = 5;

export default async function CashierPage() {
  const { supabase, profile, store, canReceive } = await getSession();
  if (!canReceive) redirect(profile.role === "accountant" ? "/livro-caixa" : "/vender");
  const [{ data: session, error }, { data: orders, error: ordersError }, { data: repairs, error: repairsError }] = await Promise.all([
    supabase.from("cash_sessions").select("*, cash_entries(*, orders(number))").eq("store_id", store.id).is("closed_at", null).maybeSingle(),
    supabase.from("orders").select("*, order_items(name)").eq("store_id", store.id).eq("status", "open").order("created_at"),
    supabase.from("repairs").select("id, number, status, customer_name, appliance, total").eq("store_id", store.id).in("status", ["ready", "refused"]).order("created_at"),
  ]);
  if (error || ordersError || repairsError) throw error ?? ordersError ?? repairsError;

  if (!session) {
    return (
      <div className="mx-auto max-w-md pt-4 md:pt-14">
        <section className="card rounded-[20px] p-6 md:p-8">
          <span className="mb-5 grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent"><Wallet size={26} strokeWidth={1.7} aria-hidden /></span>
          <h1 className="text-xl font-semibold tracking-[-0.03em]">O caixa da {store.name} está fechado</h1>
          <p className="mb-6 mt-1 text-muted">Conte o dinheiro que está na gaveta e abra o caixa para começar a receber.</p>
          <ActionForm action={openCash} submit="Abrir caixa" block>
            <input type="hidden" name="store" value={store.id} />
            <Field label="Troco na gaveta (R$)" hint="Se a gaveta está vazia, escreva 0.">
              <input className="field" name="amount" inputMode="decimal" autoComplete="off" placeholder="0,00" autoFocus required />
            </Field>
          </ActionForm>
        </section>
        {orders.length > 0 && <p className="mt-4 text-center text-muted">{orders.length === 1 ? "1 pedido esperando." : `${orders.length} pedidos esperando.`} Eles aparecem quando o caixa abrir.</p>}
      </div>
    );
  }

  const entries = [...session.cash_entries].sort((a, b) => b.id - a.id);
  const drawer = sum([session.opening_amount, ...entries.filter((e) => e.method === "cash").map((e) => e.amount)]);
  const real = entries.filter((e) => !isDrawerOnly(e.category));
  const by = (...methods: PaymentMethod[]) => formatMoney(sum(real.filter((e) => methods.includes(e.method)).map((e) => e.amount)));
  const waiting = orders.length + repairs.length;

  return (
    <>
      <QueueWatcher store={store.id} version={orders.map((o) => `${o.id}:${o.total}`).join()} repairs={repairs.map((r) => `${r.id}:${r.total}`).join()} />
      <PageHeader
        title="Caixa" badge={<Badge tone="success">Aberto</Badge>}
        action={
          <>
            <Dialog trigger={<><Lock size={17} aria-hidden /> Fechar caixa</>} title={`Fechar o caixa da ${store.name}`} icon={<Lock size={19} aria-hidden />}>
              <CloseCashForm store={store.id} expected={drawer} />
            </Dialog>
            <Dialog
              trigger={<><ArrowUpDown size={17} aria-hidden /> Entrada ou saída</>} title="Entrada ou saída de dinheiro"
              hint="Para o que não é venda de peça nem conserto do sistema." icon={<ArrowUpDown size={19} aria-hidden />}
            >
              <CashEntryForm store={store.id} />
            </Dialog>
          </>
        }
      >
        Aberto por {session.opened_by} em {formatDateTime(session.opened_at)}.
      </PageHeader>

      <Stats
        items={[
          { label: "Dinheiro na gaveta", value: formatMoney(drawer), hint: `Com ${formatMoney(session.opening_amount)} de troco` },
          { label: "PIX", value: by("pix") },
          { label: "Cartão", value: by("debit", "credit") },
          { label: "Saldo deste caixa", value: by("cash", "pix", "debit", "credit"), hint: "Sem contar o troco" },
        ]}
      />

      <div className="grid gap-5">
        <Panel title="Para receber" hint={waiting ? "Toque em um deles quando o cliente chegar." : undefined}>
          {waiting === 0 ? (
            <Empty icon={<ShoppingCart size={22} strokeWidth={1.8} aria-hidden />} title="Ninguém esperando">Quando o vendedor enviar um pedido, ele aparece aqui sozinho.</Empty>
          ) : (
            <Table columns={[{ label: "O que é" }, { label: "Detalhe", width: "w-56", wide: true }, { label: "Total", width: "w-32", right: true }, { label: "Abrir", width: "w-32", right: true, wide: true, silent: true }]}>
              {orders.map((order) => (
                <Row key={order.id} link>
                  <Cell>
                    <span className="flex items-center gap-3">
                      <span className="hidden sm:block"><IconTile><ShoppingCart size={18} strokeWidth={1.8} /></IconTile></span>
                      <span className="min-w-0">
                        <RowLink href={`/caixa/${order.id}`}>Pedido {order.number}{order.customer_name && ` · ${order.customer_name}`}</RowLink>
                        <Sub>{order.order_items.map((i) => partName(i.name)).join(", ")}</Sub>
                        <Sub phone>{order.seller_name}</Sub>
                      </span>
                    </span>
                  </Cell>
                  <Cell wide>{order.seller_name}<Sub>{formatDateTime(order.created_at)}</Sub></Cell>
                  <Cell right strong><span className="text-base">{formatMoney(order.total)}</span></Cell>
                  <Cell wide right><span aria-hidden className="btn btn-primary btn-small">Receber</span></Cell>
                </Row>
              ))}
              {repairs.map((repair) => (
                <Row key={repair.id} link>
                  <Cell>
                    <span className="flex items-center gap-3">
                      <span className="hidden sm:block"><IconTile tone="success"><Wrench size={18} strokeWidth={1.8} /></IconTile></span>
                      <span className="min-w-0">
                        <RowLink href={`/consertos/${repair.id}`}>Conserto {repair.number} · {repair.customer_name}</RowLink>
                        <Sub>{repair.appliance}</Sub>
                        <Sub phone><Badge tone={statusTones[repair.status]}>{statusLabels[repair.status]}</Badge></Sub>
                      </span>
                    </span>
                  </Cell>
                  <Cell wide><Badge tone={statusTones[repair.status]}>{statusLabels[repair.status]}</Badge></Cell>
                  <Cell right strong><span className="text-base">{formatMoney(repair.total)}</span></Cell>
                  <Cell wide right><span aria-hidden className="btn btn-quiet btn-small">Entregar</span></Cell>
                </Row>
              ))}
            </Table>
          )}
        </Panel>

        {entries.length > 0 && (
          <Panel title="Últimos lançamentos" action={<Link href="/livro-caixa" className="link">Ver o livro caixa</Link>}>
            <CashEntries entries={entries.slice(0, LATEST)} role={profile.role} />
          </Panel>
        )}
      </div>
    </>
  );
}
