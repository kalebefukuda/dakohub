"use client";

import { useActionState, useEffect, useRef, useTransition, type ReactNode } from "react";
import type { ActionState } from "@/lib/action";

type Props = {
  action: (previous: ActionState, data: FormData) => Promise<ActionState>;
  submit: string;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  /** For a step that is not the main one on the screen. */
  quiet?: boolean;
};

/** Form that keeps what was typed when something goes wrong, and always says what happened. */
export function ActionForm({ action, submit, children, className, resetOnSuccess, quiet }: Props) {
  const [state, dispatch] = useActionState(action, null);
  const [pending, startTransition] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok && resetOnSuccess) form.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form
      ref={form}
      className={className ?? "grid gap-4"}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => dispatch(data));
      }}
    >
      {children}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <button className={`btn ${quiet ? "btn-quiet" : "btn-primary"}`} disabled={pending}>
          {pending ? "Salvando…" : submit}
        </button>
        <p role="status" className={`text-sm ${state && !state.ok ? "text-danger" : "text-muted"}`}>
          {!pending && state?.message}
        </p>
      </div>
    </form>
  );
}
