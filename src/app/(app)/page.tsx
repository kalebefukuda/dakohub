import { BadgeDollarSign, CircleCheck, ClipboardCheck, PackageMinus, Plus, Receipt, ShoppingCart, Truck, Wallet, Wrench, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, Cell, Empty, IconTile, PageHeader, Panel, Row, Stats, Table, type Tone } from "@/components/ui";
import { formatMoney, formatQuantity } from "@/lib/format";
import { addDays, WARNING_DAYS } from "@/lib/purchases";
import { dayRange, sum, today, type CashCategory } from "@/lib/sales";
import { getSession } from "@/lib/session";

const services: CashCategory[] = ["service_appliance", "service_refrigeration", "service_workshop", "service_external"];
type Task = { icon: LucideIcon; tone: Tone; title: string; text: string; href: string; count?: number };

export default async function OverviewPage() {
  const { supabase, profile, store, canSell } = await getSession();
  if (profile.role === "employee") redirect(canSell ? "/vender" : "/caixa");
  const owner = profile.role === "owner";
  const { from, to } = dayRange(today());
  const [summary, entries, sessions, bills, orders, repairs, purchases] = await Promise.all([
    supabase.rpc("store_summary"),
    supabase.from("cash_entries").select("store_id, category, amount").gte("created_at", from).lt("created_at", to),
    supabase.from("cash_sessions").select("store_id").is("closed_at", null),
    // The accountant can read none of these four, so they come back empty.
    supabase.from("bills").select("store_id, due_on, amount").is("paid_on", null).is("cancelled_at", null).lte("due_on", addDays(today(), WARNING_DAYS)),
    supabase.from("orders").select("total").eq("store_id", store.id).eq("status", "open"),
    supabase.from("repairs").select("status").eq("store_id", store.id).in("status", ["received", "ready", "refused"]),
    supabase.from("purchases").select("id").eq("store_id", store.id).eq("status", "draft"),
  ]);
  const error = [summary, entries, sessions, bills, orders, repairs, purchases].find((r) => r.error)?.error;
  if (error) throw error;
  const stores = summary.data!;
  const here = stores.find((s) => s.store_id === store.id);

  if (!here?.active_parts) {
    return (
      <Panel>
        <Empty title="O sistema ainda está sem peças" action={owner && <Link className="btn btn-primary" href="/ajustes/importar">Importar peças</Link>}>
          Traga as peças do sistema antigo da matriz para começar.
        </Empty>
      </Panel>
    );
  }

  const money = (id: number, categories?: CashCategory[]) =>
    sum(entries.data!.filter((e) => e.store_id === id && (!categories || categories.includes(e.category))).map((e) => e.amount));
  const isOpen = (id: number) => sessions.data!.some((s) => s.store_id === id);
  const late = (id: number) => bills.data!.filter((b) => b.store_id === id && b.due_on < today());
  const soon = bills.data!.filter((b) => b.store_id === store.id && b.due_on >= today());
  const inStep = (...list: string[]) => repairs.data!.filter((r) => list.includes(r.status)).length;
  const plural = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${formatQuantity(n)} ${many}`);
  const worth = (list: { amount: number }[]) => formatMoney(sum(list.map((b) => b.amount)));

  // Most urgent first. What is at zero does not show up.
  const tasks: Task[] = !owner ? [] : [
    { icon: Receipt, tone: "danger" as const, title: "Contas vencidas", text: `${plural(late(store.id).length, "conta", "contas")}, ${worth(late(store.id))}`, href: "/contas?filtro=vencidas", count: late(store.id).length },
    { icon: ShoppingCart, tone: "accent" as const, title: "Pedidos para receber", text: `${plural(orders.data!.length, "cliente esperando", "clientes esperando")}, ${formatMoney(sum(orders.data!.map((o) => o.total)))}`, href: "/caixa", count: orders.data!.length },
    { icon: Wallet, tone: "neutral" as const, title: "O caixa está fechado", text: "Abra para começar a receber", href: "/caixa", count: isOpen(store.id) ? 0 : 1 },
    { icon: BadgeDollarSign, tone: "warning" as const, title: `Contas que vencem em ${WARNING_DAYS} dias`, text: `${plural(soon.length, "conta", "contas")}, ${worth(soon)}`, href: "/contas?filtro=semana", count: soon.length },
    { icon: Wrench, tone: "accent" as const, title: "Aparelhos para avaliar", text: `${plural(inStep("received"), "conserto sem orçamento", "consertos sem orçamento")}`, href: "/consertos?filtro=avaliar", count: inStep("received") },
    { icon: Wrench, tone: "success" as const, title: "Aparelhos para o cliente retirar", text: plural(inStep("ready", "refused"), "conserto", "consertos"), href: "/consertos?filtro=retirar", count: inStep("ready", "refused") },
    { icon: Truck, tone: "warning" as const, title: "Compras para conferir", text: `${plural(purchases.data!.length, "compra ainda não entrou", "compras ainda não entraram")} no estoque`, href: "/compras?filtro=conferir", count: purchases.data!.length },
    { icon: ClipboardCheck, tone: "danger" as const, title: "Estoque negativo", text: `${plural(here.negative, "peça precisa", "peças precisam")} ser ${here.negative === 1 ? "contada" : "contadas"}`, href: "/pecas?filtro=negative", count: here.negative },
    { icon: PackageMinus, tone: "warning" as const, title: "Estoque baixo", text: plural(here.low, "peça acabando", "peças acabando"), href: "/pecas?filtro=low", count: here.low },
  ].filter((task) => task.count > 0);

  const rows: [string, (s: (typeof stores)[number]) => React.ReactNode][] = [
    ["Caixa", (s) => (isOpen(s.store_id) ? <Badge tone="success">Aberto</Badge> : <Badge>Fechado</Badge>)],
    ["Peças vendidas hoje", (s) => formatMoney(money(s.store_id, ["part_sale"]))],
    ["Serviços hoje", (s) => formatMoney(money(s.store_id, services))],
    ...(owner ? [["Contas vencidas", (s) => (late(s.store_id).length ? <span className="text-danger">{worth(late(s.store_id))}</span> : "Nenhuma")] as (typeof rows)[number]] : []),
    ["Peças com estoque", (s) => formatQuantity(s.parts_in_stock)],
    ["Peças já contadas", (s) => `${formatQuantity(s.counted)} de ${formatQuantity(s.active_parts)}`],
  ];

  return (
    <>
      <PageHeader
        title={`Olá, ${profile.full_name.split(" ")[0]}`}
        action={owner && (
          <>
            <Link className="btn btn-quiet" href="/consertos/novo"><Wrench size={17} aria-hidden /> Novo conserto</Link>
            <Link className="btn btn-primary" href="/vender"><Plus size={18} aria-hidden /> Nova venda</Link>
          </>
        )}
      >
        Como está a {store.name} hoje.
      </PageHeader>
      <Stats
        items={[
          { label: "Peças vendidas hoje", value: formatMoney(money(store.id, ["part_sale"])) },
          { label: "Serviços hoje", value: formatMoney(money(store.id, services)) },
          { label: "Despesas hoje", value: formatMoney(Math.abs(money(store.id, ["expense"]))) },
        ]}
      />
      <div className={`grid items-start gap-5 ${owner ? "xl:grid-cols-[minmax(0,1fr)_480px]" : ""}`}>
        {owner && (
          <Panel title="Para resolver">
            {tasks.length === 0 ? (
              <Empty icon={<CircleCheck size={22} strokeWidth={1.8} aria-hidden />} title="Tudo em dia">Nada esperando por você na {store.name}.</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {tasks.map(({ icon: Icon, tone, title, text, href }) => (
                  <li key={title}>
                    <Link href={href} className="flex items-center gap-4 px-4 py-3.5 -outline-offset-2 transition-colors hover:bg-subtle md:px-5">
                      <IconTile tone={tone}><Icon size={19} strokeWidth={1.8} /></IconTile>
                      <span className="min-w-0 flex-1"><span className="block font-medium">{title}</span><span className="block text-sm text-muted">{text}</span></span>
                      <span aria-hidden className="shrink-0 text-sm font-medium text-accent">Abrir ›</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
        <Panel title="As duas lojas">
          <Table columns={[{ label: "Hoje" }, ...stores.map((s) => ({ label: s.store_name, width: "w-32", right: true }))]}>
            {rows.map(([label, value]) => (
              <Row key={label}>
                <Cell muted>{label}</Cell>
                {stores.map((s) => <Cell key={s.store_id} right strong>{value(s)}</Cell>)}
              </Row>
            ))}
          </Table>
        </Panel>
      </div>
    </>
  );
}
