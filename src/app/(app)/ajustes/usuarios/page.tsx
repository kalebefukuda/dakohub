import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { BackLink, Field, PageHeader } from "@/components/ui";
import { UserFields } from "@/components/user-fields";
import { accessLabel, requireOwner } from "@/lib/session";
import { createUser, updateUser } from "./actions";

export const metadata: Metadata = { title: "Usuários" };

export default async function UsersPage() {
  const { supabase, stores, profile: me } = await requireOwner();
  const { data: users, error } = await supabase.from("profiles").select("*").order("active", { ascending: false }).order("full_name");
  if (error) throw error;

  return (
    <>
      <BackLink href="/ajustes">Ajustes</BackLink>
      <PageHeader title="Usuários">Crie um usuário para cada pessoa. Assim o histórico mostra quem fez cada mudança.</PageHeader>
      <ul className="card divide-y divide-line">
        {users.map((user) => (
          <li key={user.user_id}>
            <details className="group">
              <summary className="flex min-h-[68px] items-center justify-between gap-4 px-4 py-3 -outline-offset-2 md:px-6">
                <span>
                  <span className="block font-semibold">{user.full_name}{user.user_id === me.user_id && " (você)"}</span>
                  <span className="text-sm text-muted">
                    {accessLabel(user)}
                    {user.store_id && ` · ${stores.find((s) => s.id === user.store_id)?.name}`}
                    {!user.active && " · sem acesso"}
                  </span>
                </span>
                <span className="text-sm font-medium text-accent group-open:hidden">Editar</span>
              </summary>
              <div className="px-4 pb-6 pt-2 md:px-6">
                <ActionForm action={updateUser} submit="Salvar" className="grid max-w-xl gap-5">
                  <input type="hidden" name="user" value={user.user_id} />
                  <UserFields stores={stores} name={user.full_name} role={user.role} duty={user.duty} store={user.store_id} />
                  <Field label="Nova senha" hint="Deixe em branco para manter a atual.">
                    <input className="field" name="password" type="password" autoComplete="new-password" minLength={8} />
                  </Field>
                  <label className="flex min-h-11 items-center gap-3">
                    <input type="checkbox" name="active" defaultChecked={user.active} className="size-5 accent-accent" />
                    Pode entrar no sistema
                  </label>
                </ActionForm>
              </div>
            </details>
          </li>
        ))}
      </ul>

      <section className="mt-10">
        <h2 className="mb-3 section-title">Novo usuário</h2>
        <div className="card p-5 md:p-6">
          <ActionForm action={createUser} submit="Criar usuário" className="grid max-w-xl gap-5" resetOnSuccess>
            <UserFields stores={stores} />
            <Field label="E-mail" hint="É o que a pessoa digita para entrar.">
              <input className="field" name="email" type="email" autoComplete="off" required />
            </Field>
            <Field label="Senha" hint="Pelo menos 8 letras ou números. A pessoa pode trocar depois.">
              <input className="field" name="password" type="password" autoComplete="new-password" minLength={8} required />
            </Field>
          </ActionForm>
        </div>
      </section>
    </>
  );
}
