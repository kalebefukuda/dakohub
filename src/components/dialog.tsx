"use client";

import { X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";

const CloseContext = createContext<(() => void) | null>(null);
/** Inside a dialog, closes it. Anywhere else, null. */
export const useCloseDialog = () => useContext(CloseContext);

type Props = {
  trigger: ReactNode; title: string; children: ReactNode; icon?: ReactNode; hint?: ReactNode;
  className?: string; label?: string; wide?: boolean;
};

/** A button that opens a form over the screen. Clicking outside does not close it, so nothing typed is lost by accident. */
export function Dialog({ trigger, title, children, icon, hint, className = "btn btn-quiet", label, wide }: Props) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  const id = useId();
  const close = useCallback(() => box.current?.close(), []);

  useEffect(() => {
    if (!open) return;
    box.current?.showModal();
    box.current?.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea, button[type=submit]")?.focus();
  }, [open]);

  return (
    <>
      <button type="button" className={className} aria-label={label} onClick={() => setOpen(true)}>{trigger}</button>
      {open && (
        <dialog
          ref={box} aria-labelledby={id} onClose={() => setOpen(false)}
          className={`rise m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] whitespace-normal rounded-2xl bg-surface p-0 text-left text-[15px] font-normal text-ink shadow-2xl ${wide ? "max-w-2xl" : "max-w-lg"}`}
        >
          <div className="flex items-center gap-3 border-b border-line px-5 py-4 md:px-6">
            {icon && <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">{icon}</span>}
            <div className="min-w-0 flex-1">
              <h2 id={id} className="text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{title}</h2>
              {hint && <p className="text-sm text-muted">{hint}</p>}
            </div>
            <button type="button" aria-label="Fechar" className="-mr-2 grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-ink" onClick={close}>
              <X size={18} aria-hidden />
            </button>
          </div>
          <div className="px-5 py-5 md:px-6"><CloseContext value={close}>{children}</CloseContext></div>
        </dialog>
      )}
    </>
  );
}
