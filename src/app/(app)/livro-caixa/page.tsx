import { BookOpen } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CashEntries } from "@/components/cash-entries";
import { DayPicker } from "@/components/day-picker";
import { Empty, Facts, PageHeader, Panel, Stats } from "@/components/ui";
import { formatDateTime, formatMoney } from "@/lib/format";
import { formatDay } from "@/lib/purchases";
import { categoryLabels, dayRange, isDrawerOnly, methodLabels, sum, today, type CashCategory, type PaymentMethod } from "@/lib/sales";
import { getSession } from "@/lib/session";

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
  const totalOf = (list: typeof real) => sum(list.map((e) => e.amount));
  const groups: [string, [string, number][]][] = [
    ["Por tipo", (Object.keys(categoryLabels) as CashCategory[]).filter((c) => !isDrawerOnly(c)).map((c) => [categoryLabels[c], totalOf(real.filter((e) => e.category === c))])],
    ["Por forma de pagamento", (Object.keys(methodLabels) as PaymentMethod[]).map((m) => [methodLabels[m], totalOf(real.filter((e) => e.method === m))])],
  ];
  // An undone sale is a negative entry of the same type, so it lowers what came in.
  const spent = totalOf(real.filter((e) => e.category === "expense"));

  return (
    <>
      <PageHeader title="Livro caixa" action={<DayPicker path="/livro-caixa" day={day} last={today()} />}>
        Tudo que entrou e saiu {day === today() ? "hoje" : `em ${formatDay(day)}`} na {store.name}.
      </PageHeader>
      {entries.length === 0 && sessions.length === 0 ? (
        <Panel><Empty icon={<BookOpen size={22} strokeWidth={1.8} aria-hidden />} title="Nada neste dia">As vendas e os lançamentos do caixa aparecem aqui.</Empty></Panel>
      ) : (
        <>
          <Stats
            items={[
              { label: "Entrou", value: formatMoney(sum([totalOf(real), -spent])) },
              { label: "Despesas", value: formatMoney(Math.abs(spent)) },
              { label: "Saldo do dia", value: formatMoney(totalOf(real)), tone: totalOf(real) < 0 ? "danger" : undefined },
            ]}
          />
          <div className="grid gap-5">
            {real.length > 0 && (
              <div className="grid items-start gap-5 lg:grid-cols-2">
                {groups.map(([title, rows]) => (
                  <Panel key={title} title={title}>
                    <Facts items={rows.filter(([, value]) => value !== 0).map(([label, value]) => [label, <span key={label} className="tabular-nums">{formatMoney(value)}</span>])} />
                  </Panel>
                ))}
              </div>
            )}
            {sessions.length > 0 && (
              <Panel title="Abertura e fechamento">
                <ul className="divide-y divide-line">
                  {sessions.map((s) => {
                    const difference = s.closed_at ? sum([s.counted_amount ?? 0, -(s.expected_amount ?? 0)]) : null;
                    return (
                      <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3.5 md:px-5">
                        <p>
                          Aberto por {s.opened_by} em {formatDateTime(s.opened_at)}, com {formatMoney(s.opening_amount)} de troco.
                          <span className="block text-muted">
                            {s.closed_at ? `Fechado por ${s.closed_by} em ${formatDateTime(s.closed_at)}, com ${formatMoney(s.counted_amount ?? 0)}.` : "Ainda está aberto."}
                            {s.note && ` ${s.note}`}
                          </span>
                        </p>
                        {difference !== null && (
                          <p className={`font-semibold ${difference < 0 ? "text-danger" : difference === 0 ? "text-success" : ""}`}>
                            {difference === 0 ? "A gaveta bateu" : difference > 0 ? `Sobraram ${formatMoney(difference)}` : `Faltaram ${formatMoney(-difference)}`}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Panel>
            )}
            <Panel title="Lançamentos">
              {entries.length === 0 ? <Empty title="Nenhum lançamento ainda" /> : <CashEntries entries={entries} role={profile.role} undo />}
            </Panel>
          </div>
        </>
      )}
    </>
  );
}
