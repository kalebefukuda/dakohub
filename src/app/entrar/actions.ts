"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/action";
import { findShared, LOGIN_COOKIE, sharedEmail } from "@/lib/shared-access";
import { createClient } from "@/lib/supabase/server";

export async function signIn(_: ActionState, data: FormData): Promise<ActionState> {
  const job = data.get("job");
  const shared = job === null ? undefined : findShared(String(job), Number(data.get("store") ?? 0));
  if (job !== null && !shared) return { ok: false, message: "Escolha quem vai usar." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: shared ? sharedEmail(shared) : String(data.get("email")).trim(),
    password: String(data.get("password")),
  });
  if (error?.code === "invalid_credentials") {
    return { ok: false, message: shared ? `Esta não é a senha de ${shared.name}.` : "E-mail ou senha não conferem." };
  }
  if (error) {
    console.error(error);
    return { ok: false, message: "Não deu para entrar agora. Tente de novo em um minuto." };
  }
  (await cookies()).set(LOGIN_COOKIE, shared?.key ?? "email", { path: "/", maxAge: 31536000, httpOnly: true, sameSite: "lax" });
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/entrar");
}
