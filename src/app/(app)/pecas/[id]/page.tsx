import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MovementList } from "@/components/movement-list";
import { PartPhoto, PhotoField } from "@/components/part-photo";
import { StockActions } from "@/components/stock-actions";
import { Badge, Empty, Facts, PageHeader, Panel, PanelBody } from "@/components/ui";
import { formatDateTime, formatMoney, formatPrice, formatQuantity, hasPrice, partName } from "@/lib/format";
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
  const details = ([
    ["Código da loja", part.code],
    ["Código do fabricante", part.manufacturer_code],
    ["Código de barras", part.barcode],
    ["Vendida por", part.unit],
    ["Observações", part.notes],
  ] as [string, string | null][]).filter(([, value]) => value);

  const ncm = tax?.ncm
    ? tax.status === "doubtful" ? <>{tax.ncm} <Badge tone="warning">Pode ser de outra peça</Badge></>
      : tax.status === "unreviewed" ? <>{tax.ncm} <Badge>Falta o contador conferir</Badge></> : tax.ncm
    : <Badge tone="danger">Falta preencher</Badge>;

  return (
    <>
      <PageHeader
        title={partName(part.name)} back="/pecas" badge={!part.active && <Badge>Inativa</Badge>}
        action={owner && <Link className="btn btn-quiet" href={`/pecas/${part.id}/editar`}><Pencil size={16} aria-hidden /> Editar</Link>}
      >
        {part.code}{part.group_name && ` · ${partName(part.group_name)}`}
      </PageHeader>

      <section aria-label="Preço e estoque" className="mb-5 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-3">
        <div className="card col-span-2 p-4 md:p-5 lg:col-span-1">
          <p className="text-sm text-muted">Preço de venda</p>
          <p className={`mt-0.5 text-[26px] font-bold leading-tight tracking-[-0.03em] tabular-nums ${hasPrice(part.price) ? "" : "text-muted"}`}>{formatPrice(part.price)}</p>
          {owner && cost != null && (
            <p className="mt-1 text-sm text-muted">
              Custo {formatMoney(cost)}
              {hasPrice(part.price) && ` · margem de ${Math.round((1 - cost / part.price) * 100)}%`}
            </p>
          )}
        </div>
        {stores.map((s) => {
          const line = lines.get(s.id);
          const quantity = line?.quantity ?? 0;
          return (
            <div key={s.id} className="card p-4 md:p-5">
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted">Estoque na {s.name}{s.id === store.id && stores.length > 1 && <Badge tone="accent">Você está aqui</Badge>}</p>
              <p className={`mt-0.5 text-[26px] font-bold leading-tight tracking-[-0.03em] tabular-nums ${quantity < 0 ? "text-danger" : ""}`}>
                {formatQuantity(quantity)} <span className="text-base font-medium tracking-normal text-muted">{part.unit}</span>
              </p>
              <p className="mt-1 text-sm text-muted">
                {quantity < 0
                  ? "Abaixo de zero, precisa contar"
                  : line?.counted_at ? `Contado em ${formatDateTime(line.counted_at)}` : "Ainda não contado"}
              </p>
              {line && line.minimum > 0 && quantity <= line.minimum && (
                <p className="mt-2"><Badge tone="warning">Baixo, mínimo {formatQuantity(line.minimum)}</Badge></p>
              )}
            </div>
          );
        })}
      </section>

      {profile.role !== "accountant" && (
        <Panel title={`Mexer no estoque da ${store.name}`} hint="Para mexer na outra loja, troque lá em cima." className="mb-5">
          <PanelBody>
            <StockActions
              part={part.id}
              unit={part.unit}
              store={store}
              others={stores.filter((s) => s.id !== store.id)}
              owner={owner}
              minimum={lines.get(store.id)?.minimum ?? 0}
            />
          </PanelBody>
        </Panel>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
        <div className="grid gap-5">
          {profile.role !== "accountant" ? (
            <Panel title="Foto"><PanelBody className="max-w-md"><PhotoField photo={part.photo} name={part.name} part={part.id} /></PanelBody></Panel>
          ) : part.photo && <Panel title="Foto"><PanelBody className="max-w-md"><PartPhoto photo={part.photo} name={part.name} /></PanelBody></Panel>}
          <Panel title="Dados da peça"><Facts items={[...details, ["NCM (para a nota)", ncm]]} /></Panel>
        </div>
        <Panel title="Histórico do estoque">
          {movements?.length ? (
            <MovementList movements={movements} storeNames={new Map(stores.map((s) => [s.id, s.name]))} />
          ) : <Empty title="Nada aconteceu com esta peça ainda" />}
        </Panel>
      </div>
    </>
  );
}
