import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ForgetCopy } from "@/components/forget-copy";
import { LoginForm } from "@/components/login-form";
import { LoginShowcase } from "@/components/login-showcase";
import { Notice } from "@/components/ui";
import { LOGIN_COOKIE, readLogin } from "@/lib/shared-access";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/entrar">) {
  const { motivo } = await searchParams;
  const last = readLogin((await cookies()).get(LOGIN_COOKIE)?.value);
  return (
    <div className="flex min-h-dvh md:p-4">
      <ForgetCopy />
      <div className="grid flex-1 bg-surface md:rounded-[28px] md:border md:border-line md:p-3 lg:grid-cols-2">
        <div className="flex flex-col px-5 py-7 sm:px-10">
          {/* eslint-disable-next-line @next/next/no-img-element -- a vector needs no optimizing */}
          <img src="/logo.svg" alt="Dakopeças, o técnico da família" width={131} height={76} />
          <main className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-6">
            <h1 className="mb-7 text-[28px] font-semibold leading-tight tracking-[-0.035em]">Entrar no sistema</h1>
            {motivo === "sem-acesso" && <div className="mb-6"><Notice tone="danger">Este acesso está desligado. Peça para o administrador liberar.</Notice></div>}
            <LoginForm last={last} />
          </main>
          <p className="mx-auto w-full max-w-[420px] text-sm text-muted">Esqueceu a senha? O administrador cria outra em Ajustes, Usuários.</p>
        </div>
        <LoginShowcase />
      </div>
    </div>
  );
}
