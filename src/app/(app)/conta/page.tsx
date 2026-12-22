import type { Metadata } from "next";
import { signOut } from "@/app/entrar/actions";
import { ActionForm } from "@/components/action-form";
import { Field, PageHeader } from "@/components/ui";
import { getSession, roleLabels } from "@/lib/session";
import { changePassword } from "./actions";

export const metadata: Metadata = { title: "Minha conta" };

export default async function AccountPage() {
  const { profile, email } = await getSession();
  return (
    <>
      <PageHeader title={profile.full_name}>{roleLabels[profile.role]} · {email}</PageHeader>
      <section className="card p-5 md:p-8">
        <h2 className="mb-5 text-xl font-semibold">Trocar a senha</h2>
        <ActionForm action={changePassword} submit="Trocar senha" className="grid max-w-md gap-5" resetOnSuccess>
          <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
          <Field label="Senha atual">
            <input className="field" name="current" type="password" autoComplete="current-password" required />
          </Field>
          <Field label="Nova senha" hint="Pelo menos 8 letras ou números.">
            <input className="field" name="password" type="password" autoComplete="new-password" minLength={8} required />
          </Field>
        </ActionForm>
      </section>
      <form action={signOut} className="mt-8">
        <button className="btn btn-quiet">Sair do sistema</button>
      </form>
    </>
  );
}
