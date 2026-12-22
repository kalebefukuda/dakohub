"use server";

import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/action";
import { createClient } from "@/lib/supabase/server";

export async function signIn(_: ActionState, data: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(data.get("email")).trim(),
    password: String(data.get("password")),
  });
  if (error?.code === "invalid_credentials") {
    return { ok: false, message: "E-mail ou senha não conferem." };
  }
  if (error) {
    console.error(error);
    return { ok: false, message: "Não deu para entrar agora. Tente de novo em um minuto." };
  }
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/entrar");
}
