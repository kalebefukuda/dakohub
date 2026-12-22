import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MovementList } from "@/components/movement-list";
import { StockActions } from "@/components/stock-actions";
import { formatDateTime, formatMoney, formatPrice, formatQuantity, hasPrice } from "@/lib/format";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Peça" };

export default async function PartPage({ params }: PageProps<"/pecas/[id]">) {
  const { id } = await params;
  const { supabase, profile, stores, store } = await getSession();
  const [{ data: part }, { data: movements }] = await Promise.all([
    supabase.from("parts").select("*, stock(*), part_costs(cost), part_taxes(*)").eq("id", id).maybeSingle(),
    supabase.from("stock_movements").select("*").eq("part_id", id).order("id", { ascending: false }).limit(20),
  ]);
  if (!part) notFound();

  const owner = profile.role === "owner";
  const lines = new Map(part.stock.map((line) => [line.store_id, line]));
  const cost = part.part_costs?.cost;
  const tax = part.part_taxes;
  const details = [
    ["Código da loja", part.code],
    ["Código do fabricante", part.manufacturer_code],
    ["Código de barras", part.barcode],
    ["Grupo", part.group_name],
    ["Vendida por", part.unit],
    ["Observações", part.notes],
  ].filter(([, value]) => value);

  return (
    <>
      <Link href="/pecas" className="mb-4 inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-ink">← Peças</Link>
      <header className="mb-8 flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="min-w-0 max-w-[34ch]">
          <h1 className="text-[26px] font-bold leading-tight [overflow-wrap:anywhere] md:text-[32px]">{part.name}</h1>
          {!part.active && <p className="mt-2 text-muted">Peça inativa</p>}
        </div>
        <div className="md:text-right">
          <p className={`text-[28px] font-bold tracking-[-0.03em] tabular-nums md:text-[32px] ${hasPrice(part.price) ? "" : "text-muted"}`}>
            {formatPrice(part.price)}
          </p>
          {owner && cost != null && (
            <p className="text-sm text-muted">
              Custo {formatMoney(cost)}
              {hasPrice(part.price) && ` · margem de ${Math.round((1 - cost / part.price) * 100)}%`}
            </p>
          )}
        </div>
      </header>

      <section aria-label="Estoque" className="mb-6 grid grid-cols-2 gap-3 md:gap-5">
        {stores.map((s) => {
          const line = lines.get(s.id);
          const quantity = line?.quantity ?? 0;
          return (
            <div key={s.id} className={`card p-4 md:p-6 ${s.id === store.id ? "border-accent" : ""}`}>
              <p className="text-sm font-medium text-muted">{s.name}</p>
              <p className={`mt-1 text-[32px] font-bold leading-tight tracking-[-0.03em] tabular-nums ${quantity < 0 ? "text-danger" : ""}`}>
                {formatQuantity(quantity)} <span className="text-base font-medium tracking-normal text-muted">{part.unit}</span>
              </p>
              <p className="mt-1 text-sm text-muted">
                {quantity < 0
                  ? "Abaixo de zero, precisa contar"
                  : line?.counted_at ? `Contado em ${formatDateTime(line.counted_at)}` : "Ainda não contado"}
              </p>
              {line && line.minimum > 0 && quantity <= line.minimum && (
                <p className="mt-1 text-sm font-medium">Estoque baixo, mínimo {formatQuantity(line.minimum)}</p>
              )}
            </div>
          );
        })}
      </section>

      {profile.role !== "accountant" && (
        <StockActions
          key={store.id}
          part={part.id}
          unit={part.unit}
          store={store}
          others={stores.filter((s) => s.id !== store.id)}
          owner={owner}
          minimum={lines.get(store.id)?.minimum ?? 0}
        />
      )}

      <section className="mt-12">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold">Dados da peça</h2>
          {owner && <Link className="btn btn-quiet" href={`/pecas/${part.id}/editar`}>Editar</Link>}
        </div>
        <dl className="card divide-y divide-line">
          {details.map(([label, value]) => (
            <div key={label} className="grid gap-x-6 px-4 py-3 md:grid-cols-[200px_1fr] md:px-5">
              <dt className="text-sm text-muted md:text-base">{label}</dt>
              <dd className="[overflow-wrap:anywhere]">{value}</dd>
            </div>
          ))}
          <div className="grid gap-x-6 px-4 py-3 md:grid-cols-[200px_1fr] md:px-5">
            <dt className="text-sm text-muted md:text-base">NCM (para a nota)</dt>
            <dd>
              {tax?.ncm ?? "Falta preencher"}
              {tax?.ncm && tax.status === "doubtful" && (
                <span className="text-danger"> · pode ser de outra peça, falta alguém confirmar</span>
              )}
              {tax?.ncm && tax.status === "unreviewed" && <span className="text-muted"> · falta o contador conferir</span>}
            </dd>
          </div>
        </dl>
      </section>

      <section className="mt-12">
        <h2 className="mb-4 text-xl font-semibold">Histórico do estoque</h2>
        {movements?.length ? (
          <MovementList movements={movements} storeNames={new Map(stores.map((s) => [s.id, s.name]))} />
        ) : (
          <p className="text-muted">Nada aconteceu com esta peça ainda.</p>
        )}
      </section>
    </>
  );
}
