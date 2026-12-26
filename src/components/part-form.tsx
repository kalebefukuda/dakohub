import { savePart } from "@/app/(app)/pecas/actions";
import { ActionForm } from "./action-form";
import { PhotoField } from "./part-photo";
import { Field } from "./ui";

export type PartFormValues = {
  id: string;
  code: string;
  name: string;
  group_name: string | null;
  manufacturer_code: string | null;
  barcode: string | null;
  unit: string;
  price: number | null;
  cost: number | null;
  notes: string | null;
  active: boolean;
};

const decimal = (value: number | null | undefined) => (value == null ? "" : String(value).replace(".", ","));

/** `suggested` fills a new part with what is already known, such as the name on an invoice. */
export function PartForm({ part, groups, suggested }: { part?: PartFormValues; groups: string[]; suggested?: { name: string; barcode: string } }) {
  return (
    <ActionForm action={savePart} submit={part ? "Salvar alterações" : "Cadastrar peça"} className="card grid max-w-4xl gap-6 p-5 md:p-6">
      <input type="hidden" name="id" value={part?.id ?? ""} />
      <div className="grid gap-5 md:grid-cols-6">
        <div className="md:col-span-4">
          <Field label="Nome da peça"><input className="field" name="name" defaultValue={part?.name ?? suggested?.name} required /></Field>
        </div>
        <div className="md:col-span-2">
          <Field label="Código da loja"><input className="field" name="code" defaultValue={part?.code} required /></Field>
        </div>
        <div className="md:col-span-3">
          <Field label="Código do fabricante">
            <input className="field" name="manufacturer_code" defaultValue={part?.manufacturer_code ?? ""} />
          </Field>
        </div>
        <div className="md:col-span-3">
          <Field label="Código de barras">
            <input className="field" name="barcode" inputMode="numeric" defaultValue={part?.barcode ?? suggested?.barcode} />
          </Field>
        </div>
        <div className="md:col-span-4">
          <Field label="Grupo">
            <input className="field" name="group" list="groups" defaultValue={part?.group_name ?? ""} />
          </Field>
          <datalist id="groups">{groups.map((group) => <option key={group} value={group} />)}</datalist>
        </div>
        <div className="md:col-span-2">
          <Field label="Vendida por">
            <input className="field" name="unit" list="units" defaultValue={part?.unit ?? "UN"} />
          </Field>
          <datalist id="units">
            <option value="UN">Unidade</option><option value="M">Metro</option><option value="KG">Quilo</option>
            <option value="PAR">Par</option><option value="KIT">Kit</option>
          </datalist>
        </div>
        <div className="md:col-span-3">
          <Field label="Preço de venda (R$)">
            <input className="field" name="price" inputMode="decimal" defaultValue={decimal(part?.price)} />
          </Field>
        </div>
        <div className="md:col-span-3">
          <Field label="Custo (R$)" hint="Só o administrador vê.">
            <input className="field" name="cost" inputMode="decimal" defaultValue={decimal(part?.cost)} />
          </Field>
        </div>
        <div className="md:col-span-6">
          <Field label="Onde serve e observações">
            <textarea className="field min-h-24 py-3" name="notes" defaultValue={part?.notes ?? ""} />
          </Field>
        </div>
        {!part && (
          <div className="grid content-start gap-1.5 md:col-span-3">
            <span className="text-sm font-medium">Foto</span>
            <PhotoField photo={null} name="peça nova" />
          </div>
        )}
        {part && (
          <label className="flex min-h-11 items-center gap-3 md:col-span-6">
            <input type="checkbox" name="active" defaultChecked={part.active} className="size-5 accent-accent" />
            Peça ativa, aparece na busca e na venda
          </label>
        )}
      </div>
    </ActionForm>
  );
}
