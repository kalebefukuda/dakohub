"use server";

import { failure, type ActionState } from "@/lib/action";
import { getSession } from "@/lib/session";
import { isShared } from "@/lib/shared-access";

export async function changePassword(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase, profile, email } = await getSession();
  if (isShared(profile.user_id)) return { ok: false, message: "Só o administrador troca a senha desta entrada." };
  const password = String(data.get("password"));
  if (password.length < 8) return { ok: false, message: "A nova senha precisa ter pelo menos 8 letras ou números." };
  const { error: wrong } = await supabase.auth.signInWithPassword({ email, password: String(data.get("current")) });
  if (wrong) return { ok: false, message: "A senha atual não confere." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error?.code === "same_password") return { ok: false, message: "Escolha uma senha diferente da atual." };
  if (error) return failure(error);
  return { ok: true, message: "Senha trocada." };
}
