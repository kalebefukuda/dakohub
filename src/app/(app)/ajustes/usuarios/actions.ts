"use server";

import { revalidatePath } from "next/cache";
import { failure, type ActionState } from "@/lib/action";
import { requireOwner, type Role } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

const roles: Role[] = ["employee", "owner", "accountant"];
const MIN_PASSWORD = 8;

function readUser(data: FormData) {
  const role = roles.find((r) => r === data.get("role"));
  const name = String(data.get("name") ?? "").trim();
  if (!role || !name) return null;
  return { role, name, store: role === "employee" ? Number(data.get("store")) : null };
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
  if (password) {
    const { error: passwordError } = await createAdminClient().auth.admin.updateUserById(id, { password });
    if (passwordError) return failure(passwordError);
  }
  revalidatePath("/ajustes/usuarios");
  return { ok: true, message: "Alterações salvas." };
}
