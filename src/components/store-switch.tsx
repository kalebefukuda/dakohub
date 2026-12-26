"use client";

import { Check, ChevronDown } from "lucide-react";
import { useCallback, useRef, useState, useTransition } from "react";
import { chooseStore } from "@/app/(app)/actions";
import type { Store } from "@/lib/session";
import { useDismiss } from "@/lib/use-dismiss";
import { toast } from "./toaster";

const Mark = ({ name }: { name: string }) => (
  <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-white">{name[0]}</span>
);
const pill = "flex h-10 items-center gap-2 rounded-full border border-line bg-surface pl-1.5 text-sm font-semibold";

const tile = "flex w-[60px] flex-col items-center gap-1 rounded-[10px] py-1.5 text-[11px] font-semibold leading-none";

/** The store everything on the screen is about. Employees have only their own. With `rail`, it fits the side menu. */
export function StoreSwitch({ stores, current, fixed, rail }: { stores: Store[]; current: Store; fixed: boolean; rail?: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  useDismiss(box, open, useCallback(() => setOpen(false), []));

  if (fixed) return <p className={rail ? `${tile} mb-1.5` : `${pill} pr-4`}><span className="sr-only">Loja</span><Mark name={current.name} /> {current.name}</p>;

  function choose(store: Store) {
    setOpen(false);
    if (store.id === current.id) return;
    startTransition(async () => {
      await chooseStore(store.id);
      toast(`Agora você está na loja ${store.name}.`);
    });
  }

  return (
    <div ref={box} className={`relative ${rail ? "mb-1.5" : ""}`}>
      <button
        type="button" aria-label={`Loja ${current.name}. Trocar de loja`} aria-expanded={open} disabled={pending} onClick={() => setOpen(!open)}
        className={`transition-colors disabled:opacity-60 ${rail ? `${tile} ${open ? "bg-subtle" : "hover:bg-subtle"}` : `${pill} pr-3 hover:border-[#a9abc0]`}`}
      >
        <Mark name={current.name} />
        <span className={rail ? "flex max-w-full items-center gap-0.5" : ""}><span className="truncate">{current.name}</span>{rail && <ChevronDown size={11} strokeWidth={2.5} aria-hidden className="shrink-0 -rotate-90 text-muted" />}</span>
        {!rail && <ChevronDown size={16} aria-hidden className={`text-muted transition-transform ${open ? "rotate-180" : ""}`} />}
      </button>
      {open && (
        <div className={`rise card absolute z-30 w-64 p-2 shadow-xl ${rail ? "left-full top-0 ml-2.5" : "right-0 top-full mt-2"}`}>
          <p className="px-2 pb-2 pt-1 text-[13px] text-muted">Vendas, caixa e estoque mudam para a loja escolhida.</p>
          {stores.map((store) => (
            <button
              key={store.id} type="button" aria-current={store.id === current.id ? "true" : undefined} onClick={() => choose(store)}
              className={`flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm font-medium ${store.id === current.id ? "bg-accent-soft text-accent-strong" : "hover:bg-subtle"}`}
            >
              <Mark name={store.name} /> <span className="flex-1">{store.name}</span>
              {store.id === current.id && <Check size={16} aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
