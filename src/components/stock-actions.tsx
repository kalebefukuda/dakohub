import { ArrowUpDown, BellRing, ClipboardCheck, Store as StoreIcon } from "lucide-react";
import { adjustStock, countStock, setMinimum, transferStock } from "@/app/(app)/pecas/actions";
import type { Store } from "@/lib/session";
import { ActionForm } from "./action-form";
import { Dialog } from "./dialog";
import { Choices, Field } from "./ui";

type Props = { part: string; unit: string; store: Store; others: Store[]; owner: boolean; minimum: number };

/** One button for each thing that changes the stock of the store in use. */
export function StockActions({ part, unit, store, others, owner, minimum }: Props) {
  const hidden = (
    <>
      <input type="hidden" name="part" value={part} />
      <input type="hidden" name="store" value={store.id} />
    </>
  );
  const quantity = (label: string) => (
    <Field label={`${label} (${unit})`}>
      <input className="field max-w-44" name="quantity" inputMode="decimal" autoComplete="off" required />
    </Field>
  );

  return (
    <div className="flex flex-wrap gap-2.5">
      <Dialog className="btn btn-primary" trigger={<><ClipboardCheck size={17} aria-hidden /> Contar</>} title={`Contar na ${store.name}`} icon={<ClipboardCheck size={19} aria-hidden />}>
        <ActionForm action={countStock} submit="Salvar contagem">{hidden}{quantity("Quantas tem na prateleira")}</ActionForm>
      </Dialog>
      {others[0] && (
        <Dialog trigger={<><StoreIcon size={17} aria-hidden /> Trazer da {others[0].name}</>} title={`Trazer da ${others[0].name}`} icon={<StoreIcon size={19} aria-hidden />}>
          <ActionForm action={transferStock} submit={`Trazer para ${store.name}`}>
            {hidden}
            <input type="hidden" name="from" value={others[0].id} />
            <p>Sai do estoque da {others[0].name} e entra na {store.name}.</p>
            {quantity("Quantidade")}
          </ActionForm>
        </Dialog>
      )}
      {owner && (
        <>
          <Dialog trigger={<><ArrowUpDown size={17} aria-hidden /> Entrada ou saída</>} title={`Entrada ou saída na ${store.name}`} icon={<ArrowUpDown size={19} aria-hidden />}>
            <ActionForm action={adjustStock} submit="Salvar">
              {hidden}
              <Choices label="A peça entrou ou saiu?" name="direction" defaultValue="in" options={[{ value: "in", label: "Entrou" }, { value: "out", label: "Saiu" }]} />
              {quantity("Quantidade")}
              <Field label="Motivo"><input className="field" name="note" placeholder="Perda, defeito, uso na loja…" autoComplete="off" required /></Field>
            </ActionForm>
          </Dialog>
          <Dialog trigger={<><BellRing size={17} aria-hidden /> Estoque mínimo</>} title={`Estoque mínimo na ${store.name}`} icon={<BellRing size={19} aria-hidden />}>
            <ActionForm action={setMinimum} submit="Salvar mínimo">
              {hidden}
              <Field label={`Avisar quando chegar a (${unit})`} hint="Use 0 para não avisar.">
                <input className="field max-w-44" name="minimum" inputMode="decimal" defaultValue={String(minimum).replace(".", ",")} required />
              </Field>
            </ActionForm>
          </Dialog>
        </>
      )}
    </div>
  );
}
