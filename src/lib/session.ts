import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Database } from "./supabase/types";

export type Role = Database["public"]["Enums"]["user_role"];
export type Store = { id: number; name: string };

export const STORE_COOKIE = "loja";

export const roleLabels: Record<Role, string> = {
  owner: "Dono",
  employee: "Funcionário",
  accountant: "Contador",
};

/** Who is signed in and which store they are looking at. Redirects when there is no access. */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/entrar");

  const [{ data: profile }, { data: stores }] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", auth.claims.sub).maybeSingle(),
    supabase.from("stores").select("id, name").order("id"),
  ]);
  if (!profile?.active || !stores?.length) redirect("/entrar?motivo=sem-acesso");

  const chosen =
    profile.role === "employee"
      ? profile.store_id
      : Number((await cookies()).get(STORE_COOKIE)?.value);
  const store = stores.find((s) => s.id === chosen) ?? stores[0];

  return { supabase, profile, stores, store, email: String(auth.claims.email ?? "") };
});

export async function requireOwner() {
  const session = await getSession();
  if (session.profile.role !== "owner") redirect("/pecas");
  return session;
}
