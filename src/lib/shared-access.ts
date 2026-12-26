import type { Duty, Role } from "./session";

/**
 * Sign-ins shared by whoever does the job, each with one password that the administrator sets in Ajustes → Usuários.
 * The ids are fixed so the sign-in screen, which knows nothing yet, can say who is coming in.
 */
export type SharedAccess = { key: string; name: string; user: string; role: Role; duty: Duty; store: number | null };

const user = (n: number) => `5a1e0000-0000-4000-8000-00000000000${n}`;
/** The same two stores the first migration creates. */
export const loginStores = [{ id: 1, name: "Matriz" }, { id: 2, name: "Filial" }];

export const sharedAccess: SharedAccess[] = [
  { key: "administrador", name: "Administrador", user: user(1), role: "owner", duty: "both", store: null },
  { key: "vendedor-1", name: "Vendedor Matriz", user: user(2), role: "employee", duty: "seller", store: 1 },
  { key: "caixa-1", name: "Caixa Matriz", user: user(3), role: "employee", duty: "cashier", store: 1 },
  { key: "vendedor-2", name: "Vendedor Filial", user: user(4), role: "employee", duty: "seller", store: 2 },
  { key: "caixa-2", name: "Caixa Filial", user: user(5), role: "employee", duty: "cashier", store: 2 },
];

/** Not a real address: ".invalid" never receives mail, so nobody can ask for a new password through it. */
export const sharedEmail = ({ key }: SharedAccess) => `${key}@dakohub.invalid`;
/** Anyone who opens the site sees the administrator's door, so it asks for a longer password. */
export const minPassword = ({ role }: SharedAccess) => (role === "owner" ? 12 : 8);
export const isShared = (id: string) => sharedAccess.some((access) => access.user === id);

export const jobs = ["vendedor", "caixa", "administrador"] as const;
export type Job = (typeof jobs)[number];
export const findShared = (job: string, store: number) =>
  sharedAccess.find(({ key }) => key === (job === "administrador" ? job : `${job}-${store}`));

/** Remembers on the device how the last person came in: a key above, or "email". */
export const LOGIN_COOKIE = "entrada";
export function readLogin(saved: string | undefined): { byEmail: boolean; job: Job; store: number } {
  const [job, store] = (saved ?? "").split("-");
  return {
    byEmail: saved === "email",
    job: jobs.find((j) => j === job) ?? "vendedor",
    store: loginStores.find((s) => s.id === Number(store))?.id ?? loginStores[0].id,
  };
}
