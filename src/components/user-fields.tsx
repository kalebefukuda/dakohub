"use client";

import { useState } from "react";
import type { Duty, Role, Store } from "@/lib/session";
import { Field } from "./ui";

type Access = Duty | Exclude<Role, "employee">;
const options: [Access, string][] = [
  ["seller", "Vendedor: busca peças e monta os pedidos"],
  ["cashier", "Caixa: recebe os pedidos e cuida do livro caixa"],
  ["both", "Vendedor e caixa: faz os dois"],
  ["owner", "Dono: vê e muda tudo nas duas lojas"],
  ["accountant", "Contador: só consulta"],
];

type Props = { stores: Store[]; name?: string; role?: Role; duty?: Duty; store?: number | null };

export function UserFields({ stores, name, role = "employee", duty = "seller", store }: Props) {
  const [access, setAccess] = useState<Access>(role === "employee" ? duty : role);
  return (
    <>
      <Field label="Nome"><input className="field" name="name" defaultValue={name} required /></Field>
      <Field label="Tipo de acesso">
        <select className="field" name="access" value={access} onChange={(e) => setAccess(e.target.value as Access)}>
          {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </Field>
      {access !== "owner" && access !== "accountant" && (
        <Field label="Loja onde trabalha">
          <select className="field" name="store" defaultValue={store ?? stores[0].id}>
            {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
      )}
    </>
  );
}
