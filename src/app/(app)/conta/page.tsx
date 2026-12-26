import { LogOut } from "lucide-react";
import type { Metadata } from "next";
import { signOut } from "@/app/entrar/actions";
import { ActionForm } from "@/components/action-form";
import { Field, PageHeader, Panel, PanelBody } from "@/components/ui";
import { accessLabel, getSession } from "@/lib/session";
import { isShared } from "@/lib/shared-access";
import { changePassword } from "./actions";

export const metadata: Metadata = { title: "Minha conta" };

export default async function AccountPage() {
  const { profile, email } = await getSession();
  const shared = isShared(profile.user_id);
  return (
    <>
      <PageHeader title="Minha conta" action={<form action={signOut}><button className="btn btn-quiet"><LogOut size={17} aria-hidden /> Sair do sistema</button></form>}>
        {shared ? profile.full_name : `${profile.full_name} · ${accessLabel(profile)} · ${email}`}
      </PageHeader>
      <Panel title="Trocar a senha" className="max-w-xl">
        <PanelBody>
          {shared ? <p>Esta entrada é usada por mais de uma pessoa. Quem troca a senha é o administrador, em Ajustes, Usuários.</p> : <ActionForm action={changePassword} submit="Trocar senha" resetOnSuccess>
            <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
            <Field label="Senha atual">
              <input className="field" name="current" type="password" autoComplete="current-password" required />
            </Field>
            <Field label="Nova senha" hint="Pelo menos 8 letras ou números.">
              <input className="field" name="password" type="password" autoComplete="new-password" minLength={8} required />
            </Field>
          </ActionForm>}
        </PanelBody>
      </Panel>
    </>
  );
}
