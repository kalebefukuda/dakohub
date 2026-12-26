"use client";

import { useActionState, useEffect, useRef, useTransition, type ReactNode } from "react";
import type { ActionState } from "@/lib/action";
import { useCloseDialog } from "./dialog";
import { toast } from "./toaster";

type Props = {
  action: (previous: ActionState, data: FormData) => Promise<ActionState>;
  submit: string;
  /** On the button while it works. */
  waiting?: string;
  children?: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  /** For a step that is not the main one on the screen. */
  quiet?: boolean;
  /** For what cancels or undoes something. */
  danger?: boolean;
  /** The button takes the whole width. */
  block?: boolean;
};

/** Form that keeps what was typed when something goes wrong, and always says what happened. In a dialog, it closes when it works. */
export function ActionForm({ action, submit, waiting = "Salvando…", children, className = "grid gap-5", resetOnSuccess, quiet, danger, block }: Props) {
  const close = useCloseDialog();
  const [state, dispatch] = useActionState(async (previous: ActionState, data: FormData) => {
    const result = await action(previous, data);
    if (result?.ok) {
      if (result.message) toast(result.message);
      close?.();
    }
    return result;
  }, null);
  const [pending, startTransition] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok && resetOnSuccess) form.current?.reset();
  }, [state, resetOnSuccess]);

  const button = (
    <button type="submit" className={`btn ${danger ? "btn-danger" : quiet ? "btn-quiet" : "btn-primary"} ${block ? "w-full" : ""}`} disabled={pending}>
      {pending ? waiting : submit}
    </button>
  );
  return (
    <form
      ref={form}
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => dispatch(data));
      }}
    >
      {children}
      <p role="alert" className="text-sm font-medium text-danger empty:hidden">{!pending && state && !state.ok && state.message}</p>
      {close ? (
        <div className="-mx-5 -mb-5 mt-1 flex justify-end gap-3 border-t border-line bg-subtle px-5 py-4 md:-mx-6 md:px-6">
          <button type="button" className="btn btn-quiet" onClick={close}>{danger ? "Voltar" : "Cancelar"}</button>
          {button}
        </div>
      ) : block ? button : <div>{button}</div>}
    </form>
  );
}
