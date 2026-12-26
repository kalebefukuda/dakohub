"use client";

import { Eye, EyeOff, ShieldCheck, ShoppingCart, Wallet } from "lucide-react";
import { useState } from "react";
import { signIn } from "@/app/entrar/actions";
import { findShared, loginStores, type Job, type readLogin } from "@/lib/shared-access";
import { ActionForm } from "./action-form";
import { Choices, Field } from "./ui";

/** Choose the job and type its password. Whoever has an e-mail of their own can still use it. */
export function LoginForm({ last }: { last: ReturnType<typeof readLogin> }) {
  const [byEmail, setByEmail] = useState(last.byEmail);
  const [job, setJob] = useState<Job>(last.job);
  const [store, setStore] = useState(String(last.store));
  const [visible, setVisible] = useState(false);
  const icon = { size: 20, strokeWidth: 1.8, "aria-hidden": true, className: "shrink-0" } as const;

  return (
    <>
      <ActionForm key={byEmail ? "email" : "job"} action={signIn} submit="Entrar" waiting="Entrando…" block>
        {byEmail ? (
          <Field label="E-mail"><input className="field md:min-h-11" name="email" type="email" autoComplete="username" required autoFocus /></Field>
        ) : (
          <>
            <Choices
              label="Quem vai usar?" name="job" value={job} onChange={setJob} columns="grid-cols-3" stacked
              options={[
                { value: "vendedor", label: "Vendedor", icon: <ShoppingCart {...icon} /> },
                { value: "caixa", label: "Caixa", icon: <Wallet {...icon} /> },
                { value: "administrador", label: "Administrador", icon: <ShieldCheck {...icon} /> },
              ]}
            />
            {job !== "administrador" && (
              <Choices label="Em qual loja?" name="store" value={store} onChange={setStore} options={loginStores.map((s) => ({ value: String(s.id), label: s.name }))} />
            )}
            {/* So the browser keeps one password for each access instead of mixing them. */}
            <input className="hidden" autoComplete="username" value={findShared(job, Number(store))?.name ?? ""} readOnly tabIndex={-1} aria-hidden />
          </>
        )}
        <div className="grid gap-1.5">
          <label htmlFor="password" className="text-sm font-medium">Senha</label>
          <div className="relative">
            <input id="password" className="field pr-12 md:min-h-11" name="password" type={visible ? "text" : "password"} autoComplete="current-password" required autoFocus={!byEmail} />
            <button
              type="button" aria-label={visible ? "Esconder a senha" : "Mostrar a senha"} onClick={() => setVisible(!visible)}
              className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-[10px] text-muted hover:text-ink"
            >
              {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
            </button>
          </div>
        </div>
      </ActionForm>
      <button type="button" className="mx-auto mt-4 flex min-h-11 items-center text-sm font-medium text-accent hover:underline" onClick={() => setByEmail(!byEmail)}>
        {byEmail ? "Entrar como vendedor, caixa ou administrador" : "Entrar com meu e-mail"}
      </button>
    </>
  );
}
