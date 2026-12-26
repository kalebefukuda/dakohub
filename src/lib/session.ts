import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Database } from "./supabase/types";

export type Role = Database["public"]["Enums"]["user_role"];
export type Duty = Database["public"]["Enums"]["duty"];
type Access = { role: Role; duty: Duty };
export type Store = { id: number; name: string };

export const STORE_COOKIE = "loja";

const dutyLabels: Record<Duty, string> = { both: "Vendedor e caixa", seller: "Vendedor", cashier: "Caixa" };
export const accessLabel = ({ role, duty }: Access) =>
  role === "owner" ? "Administrador" : role === "accountant" ? "Contador" : dutyLabels[duty];

/** The database checks this again. Here it only decides what to show. */
const allowed = ({ role, duty }: Access, needed: Duty) =>
  role === "owner" || (role === "employee" && (duty === "both" || duty === needed));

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

  return {
    supabase, profile, stores, store,
    email: String(auth.claims.email ?? ""),
    canSell: allowed(profile, "seller"),
    canReceive: allowed(profile, "cashier"),
  };
});

export async function requireOwner() {
  const session = await getSession();
  if (session.profile.role !== "owner") redirect("/pecas");
  return session;
}
