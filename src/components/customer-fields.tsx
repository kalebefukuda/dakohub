import type { CustomerRow } from "@/lib/customers";
import { formatPhone } from "@/lib/repairs";
import { formatDocument } from "@/lib/sales";
import { Field } from "./ui";

export type CustomerStart = { name?: string; phone?: string; document?: string };
export const startFrom = ({ name, phone, document }: CustomerRow): CustomerStart =>
  ({ name, phone: phone ? formatPhone(phone) : "", document: document ? formatDocument(document) : "" });

export function CustomerFields({ start = {}, short }: { start?: CustomerStart; /** Only what goes on the order. */ short?: boolean }) {
  return (
    <>
      <Field label="Nome"><input className="field" name="name" autoComplete="off" defaultValue={start.name} required={!short} /></Field>
      {!short && (
        <Field label="Telefone com DDD (opcional)">
          <input className="field" name="phone" type="tel" autoComplete="off" placeholder="(65) 90000-0000" defaultValue={start.phone} />
        </Field>
      )}
      <Field label={short ? "CPF ou CNPJ" : "CPF ou CNPJ (opcional)"}>
        <input className="field" name="document" autoComplete="off" defaultValue={start.document} />
      </Field>
    </>
  );
}
