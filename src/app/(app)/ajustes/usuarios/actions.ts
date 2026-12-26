"use server";

import { revalidatePath } from "next/cache";
import { failure, type ActionState } from "@/lib/action";
import { requireOwner, type Duty, type Role } from "@/lib/session";
import { minPassword, sharedAccess, sharedEmail } from "@/lib/shared-access";
import { createAdminClient } from "@/lib/supabase/admin";

const roles: Role[] = ["owner", "accountant"];
const duties: Duty[] = ["both", "seller", "cashier"];
const MIN_PASSWORD = 8;

function readUser(data: FormData) {
  const duty = duties.find((d) => d === data.get("access"));
  const role = duty ? "employee" : roles.find((r) => r === data.get("access"));
  const name = String(data.get("name") ?? "").trim();
  if (!role || !name) return null;
  return { role, duty: duty ?? "both", name, store: role === "employee" ? Number(data.get("store")) : null };
}

export async function createUser(_: ActionState, data: FormData): Promise<ActionState> {
  await requireOwner();
  const user = readUser(data);
  const password = String(data.get("password"));
  if (!user) return { ok: false, message: "Preencha o nome e o tipo de acesso." };
  if (password.length < MIN_PASSWORD) return { ok: false, message: `A senha precisa ter pelo menos ${MIN_PASSWORD} letras ou números.` };

  const admin = createAdminClient();
  const { data: created, error } = await admin.auth.admin.createUser({
    email: String(data.get("email")).trim(),
    password,
    email_confirm: true,
  });
  if (error?.code === "email_exists") return { ok: false, message: "Já existe um usuário com esse e-mail." };
  if (error) return failure(error);

  const { error: profileError } = await admin.from("profiles").insert({
    user_id: created.user.id,
    full_name: user.name,
    role: user.role,
    duty: user.duty,
    store_id: user.store,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return failure(profileError);
  }
  revalidatePath("/ajustes/usuarios");
  return { ok: true, message: `${user.name} já pode entrar.` };
}

export async function updateUser(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await requireOwner();
  const user = readUser(data);
  if (!user) return { ok: false, message: "Preencha o nome e o tipo de acesso." };
  const id = String(data.get("user"));
  const password = String(data.get("password") ?? "");
  if (password && password.length < MIN_PASSWORD) {
    return { ok: false, message: `A senha precisa ter pelo menos ${MIN_PASSWORD} letras ou números.` };
  }
  const { error } = await supabase.rpc("update_user", {
    p_user: id,
    p_name: user.name,
    p_role: user.role,
    p_store: user.store as number,
    p_active: data.get("active") === "on",
  });
  if (error) return failure(error);
  const { error: dutyError } = await supabase.rpc("set_duty", { p_user: id, p_duty: user.duty });
  if (dutyError) return failure(dutyError);
  if (password) {
    const { error: passwordError } = await createAdminClient().auth.admin.updateUserById(id, { password });
    if (passwordError) return failure(passwordError);
  }
  revalidatePath("/ajustes/usuarios");
  return { ok: true, message: "Alterações salvas." };
}

/** Creates the shared sign-in the first time and changes its password afterwards. Whoever is using it has to sign in again within an hour. */
export async function setSharedPassword(_: ActionState, data: FormData): Promise<ActionState> {
  await requireOwner();
  const shared = sharedAccess.find((access) => access.key === data.get("access"));
  const password = String(data.get("password"));
  if (!shared) return { ok: false, message: "Escolha uma entrada da lista." };
  if (password.length < minPassword(shared)) return { ok: false, message: `A senha precisa ter pelo menos ${minPassword(shared)} letras ou números.` };

  const admin = createAdminClient();
  let { error } = await admin.auth.admin.updateUserById(shared.user, { password });
  if (error?.code === "user_not_found") {
    ({ error } = await admin.auth.admin.createUser({ id: shared.user, email: sharedEmail(shared), password, email_confirm: true }));
  }
  if (error) return failure(error);
  const { error: profileError } = await admin.from("profiles").upsert(
    { user_id: shared.user, full_name: shared.name, role: shared.role, duty: shared.duty, store_id: shared.store },
    { ignoreDuplicates: true },
  );
  if (profileError) return failure(profileError);
  revalidatePath("/ajustes/usuarios");
  return { ok: true, message: `Senha de ${shared.name} salva.` };
}
