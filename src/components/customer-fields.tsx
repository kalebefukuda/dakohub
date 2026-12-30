import type { CustomerRow } from "@/lib/customers";
import { formatPhone } from "@/lib/repairs";
import { formatDocument } from "@/lib/sales";
import { Field } from "./ui";

export type CustomerStart = { name?: string; phone?: string; document?: string };
export const startFrom = ({ name, phone, document }: CustomerRow): CustomerStart =>
  ({ name, phone: phone ? formatPhone(phone) : "", document: formatDocument(document) });

export function CustomerFields({ start = {}, short }: { start?: CustomerStart; /** Only what the order needs. */ short?: boolean }) {
  return (
    <>
      <Field label="Nome"><input className="field" name="name" autoComplete="off" defaultValue={start.name} required /></Field>
      <Field label="CPF ou CNPJ">
        <input className="field" name="document" autoComplete="off" placeholder="000.000.000-00" defaultValue={start.document} required />
      </Field>
      {!short && (
        <Field label="Telefone com DDD (opcional)">
          <input className="field" name="phone" type="tel" autoComplete="off" placeholder="(65) 90000-0000" defaultValue={start.phone} />
        </Field>
      )}
    </>
  );
}
