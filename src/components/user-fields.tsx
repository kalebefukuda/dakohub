"use client";

import { useState } from "react";
import type { Duty, Role, Store } from "@/lib/session";
import { Choices, Field } from "./ui";

type Access = Duty | Exclude<Role, "employee">;
const options: [Access, string, string][] = [
  ["seller", "Vendedor", "Busca peças e monta os pedidos"],
  ["cashier", "Caixa", "Recebe os pedidos e cuida do livro caixa"],
  ["both", "Vendedor e caixa", "Faz os dois"],
  ["owner", "Administrador", "Vê e muda tudo nas duas lojas"],
  ["accountant", "Contador", "Só consulta"],
];

type Props = { stores: Store[]; name?: string; role?: Role; duty?: Duty; store?: number | null };

export function UserFields({ stores, name, role = "employee", duty = "seller", store }: Props) {
  const [access, setAccess] = useState<Access>(role === "employee" ? duty : role);
  return (
    <>
      <Field label="Nome"><input className="field" name="name" defaultValue={name} required /></Field>
      <Choices label="O que a pessoa faz" name="access" value={access} onChange={setAccess} columns="sm:grid-cols-2" options={options.map(([value, label, hint]) => ({ value, label, hint }))} />
      {access !== "owner" && access !== "accountant" && (
        <Choices label="Loja onde trabalha" name="store" defaultValue={String(store ?? stores[0].id)} options={stores.map((s) => ({ value: String(s.id), label: s.name }))} />
      )}
    </>
  );
}
