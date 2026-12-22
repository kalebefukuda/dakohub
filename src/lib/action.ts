export type ActionState = { ok: boolean; message: string } | null;

/** Codes raised on purpose by our database functions, with messages written for people. */
const readable = new Set(["42501", "22023", "P0002", "23505"]);

export function failure(error: { code?: string; message: string }): ActionState {
  if (error.code && readable.has(error.code) && !/violates|permission denied/.test(error.message)) {
    return { ok: false, message: error.message };
  }
  console.error(error);
  return { ok: false, message: "Não deu para salvar. Confira a internet e tente de novo." };
}
