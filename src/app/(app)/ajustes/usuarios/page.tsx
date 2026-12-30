import { KeyRound, UserPlus, UserRound } from "lucide-react";
import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { Dialog } from "@/components/dialog";
import { Badge, Cell, Field, Initials, Lead, PageHeader, Panel, Row, Sub, Table } from "@/components/ui";
import { UserFields } from "@/components/user-fields";
import { accessLabel, requireOwner } from "@/lib/session";
import { isShared, minPassword, sharedAccess } from "@/lib/shared-access";
import { createUser, setSharedPassword, updateUser } from "./actions";

export const metadata: Metadata = { title: "Usuários" };

export default async function UsersPage() {
  const { supabase, stores, profile: me } = await requireOwner();
  const { data: users, error } = await supabase.from("profiles").select("*").order("active", { ascending: false }).order("full_name");
  if (error) throw error;
  const ready = new Set(users.map((user) => user.user_id));
  const people = users.filter((user) => !isShared(user.user_id));

  return (
    <>
      <PageHeader
        title="Usuários" back="/ajustes"
        action={
          <Dialog className="btn btn-primary" trigger={<><UserPlus size={17} aria-hidden /> Novo usuário</>} title="Novo usuário" icon={<UserPlus size={19} aria-hidden />}>
            <ActionForm action={createUser} submit="Criar usuário">
              <UserFields stores={stores} />
              <Field label="E-mail" hint="É o que a pessoa digita para entrar.">
                <input className="field" name="email" type="email" autoComplete="off" required />
              </Field>
              <Field label="Senha" hint="Pelo menos 8 letras ou números. A pessoa pode trocar depois.">
                <input className="field" name="password" type="password" autoComplete="new-password" minLength={8} required />
              </Field>
            </ActionForm>
          </Dialog>
        }
      >
        Quem pode entrar no sistema, e com qual senha.
      </PageHeader>
      <Panel title="Senhas da loja" hint="Uma senha para cada função. Ao trocar, quem estiver usando precisa entrar de novo em até uma hora." className="mb-5">
        <Table columns={[{ label: "Entrada" }, { label: "Situação", width: "w-40", wide: true }, { label: "Senha", width: "w-36", right: true, silent: true }]}>
          {sharedAccess.map((access) => {
            const created = ready.has(access.user);
            const state = created ? <Badge tone="success">Funcionando</Badge> : <Badge tone="warning">Falta a senha</Badge>;
            const label = created ? "Trocar senha" : "Criar senha";
            return (
              <Row key={access.key}>
                <Cell><span className="font-medium">{access.name}</span><Sub phone>{state}</Sub></Cell>
                <Cell wide>{state}</Cell>
                <Cell right>
                  <Dialog className="btn btn-quiet btn-small" trigger={label} label={`${label} de ${access.name}`} title={`Senha de ${access.name}`} icon={<KeyRound size={19} aria-hidden />}>
                    <ActionForm action={setSharedPassword} submit="Salvar senha">
                      <input type="hidden" name="access" value={access.key} />
                      <Field label="Nova senha" hint={`Pelo menos ${minPassword(access)} letras ou números.${access.role === "owner" ? " Esta abre tudo, até o custo: escolha uma difícil e diferente das outras." : ""}`}>
                        <input className="field" name="password" autoComplete="off" minLength={minPassword(access)} required />
                      </Field>
                    </ActionForm>
                  </Dialog>
                </Cell>
              </Row>
            );
          })}
        </Table>
      </Panel>
      <Panel title="Pessoas com e-mail próprio" hint="Com um para cada pessoa, o histórico mostra o nome de quem fez cada coisa.">
        <Table columns={[{ label: "Nome" }, { label: "Acesso", width: "w-48", wide: true }, { label: "Loja", width: "w-32", wide: true }, { label: "Editar", width: "w-28", right: true, silent: true }]}>
          {people.map((user) => {
            const store = stores.find((s) => s.id === user.store_id)?.name ?? "As duas";
            return (
              <Row key={user.user_id}>
                <Cell>
                  <Lead picture={<Initials name={user.full_name} />}>
                    <span className="font-medium">{user.full_name}{user.user_id === me.user_id && " (você)"}</span> {!user.active && <Badge tone="danger">Sem acesso</Badge>}
                    <Sub phone>{accessLabel(user)} · {store}</Sub>
                  </Lead>
                </Cell>
                <Cell wide>{accessLabel(user)}</Cell>
                <Cell wide>{store}</Cell>
                <Cell right>
                  <Dialog className="btn btn-quiet btn-small" trigger="Editar" label={`Editar ${user.full_name}`} title={user.full_name} icon={<UserRound size={19} aria-hidden />}>
                    <ActionForm action={updateUser} submit="Salvar">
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
                  </Dialog>
                </Cell>
              </Row>
            );
          })}
        </Table>
      </Panel>
    </>
  );
}
