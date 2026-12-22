"use client";

import { useState } from "react";
import type { Role, Store } from "@/lib/session";
import { Field } from "./ui";

const roles: [Role, string][] = [
  ["employee", "Funcionário: vende e conta o estoque da própria loja"],
  ["owner", "Dono: vê e muda tudo nas duas lojas"],
  ["accountant", "Contador: só consulta"],
];

type Props = { stores: Store[]; name?: string; role?: Role; store?: number | null };

export function UserFields({ stores, name, role: initial = "employee", store }: Props) {
  const [role, setRole] = useState<Role>(initial);
  return (
    <>
      <Field label="Nome"><input className="field" name="name" defaultValue={name} required /></Field>
      <Field label="Tipo de acesso">
        <select className="field" name="role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
          {roles.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </Field>
      {role === "employee" && (
        <Field label="Loja onde trabalha">
          <select className="field" name="store" defaultValue={store ?? stores[0].id}>
            {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
      )}
    </>
  );
}
