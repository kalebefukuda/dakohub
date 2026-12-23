import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { ForgetCopy } from "@/components/forget-copy";
import { Field } from "@/components/ui";
import { signIn } from "./actions";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/entrar">) {
  const { motivo } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col justify-center px-4 py-12">
      <ForgetCopy />
      <div className="card p-6 md:p-9">
      {/* eslint-disable-next-line @next/next/no-img-element -- a vector needs no optimizing */}
      <img src="/logo.svg" alt="Dakopeças, o técnico da família" width={155} height={90} />
      <h1 className="mb-6 mt-7 text-2xl font-semibold tracking-[-0.03em] leading-tight">Entrar no sistema</h1>
      {motivo === "sem-acesso" && (
        <p className="mb-6 rounded-[10px] bg-danger-soft px-4 py-3 text-danger">
          Seu usuário está sem acesso. Peça para o dono liberar.
        </p>
      )}
      <ActionForm action={signIn} submit="Entrar" block>
        <Field label="E-mail">
          <input className="field" name="email" type="email" autoComplete="username" required autoFocus />
        </Field>
        <Field label="Senha">
          <input className="field" name="password" type="password" autoComplete="current-password" required />
        </Field>
      </ActionForm>
      </div>
      <p className="mt-5 text-center text-sm text-muted">Esqueceu a senha? O dono da loja pode criar uma nova para você.</p>
    </main>
  );
}
