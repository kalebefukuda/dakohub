"use client";

import { Store as StoreIcon } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { chooseStore } from "@/app/(app)/actions";
import type { Store } from "@/lib/session";
import { toast } from "./toaster";

const box = "flex h-10 items-center rounded-full border border-line";

/** The store everything on the screen is about, with the others one click away. Employees have only their own. */
export function StoreSwitch({ stores, current, fixed }: { stores: Store[]; current: Store; fixed: boolean }) {
  const [chosen, setChosen] = useOptimistic(current.id);
  const [pending, startTransition] = useTransition();
  const icon = <StoreIcon size={16} strokeWidth={1.9} aria-hidden />;

  if (fixed) return <p className={`${box} gap-2 px-4 text-sm font-semibold text-accent-strong`}>{icon}<span className="sr-only">Loja</span> {current.name}</p>;

  function choose(store: Store) {
    startTransition(async () => {
      setChosen(store.id);
      await chooseStore(store.id);
      toast(`Agora você está na loja ${store.name}.`);
    });
  }

  return (
    <div role="group" aria-label="Loja" className={`${box} bg-canvas p-[3px]`}>
      {stores.map((store) => (
        <button
          key={store.id} type="button" aria-pressed={store.id === chosen} disabled={pending} onClick={() => store.id !== current.id && choose(store)}
          className={`relative flex h-full items-center gap-1.5 rounded-full px-3 text-sm transition-colors after:absolute after:-inset-y-1.5 after:inset-x-0 md:px-3.5 ${store.id === chosen ? "bg-accent font-semibold text-white" : "font-medium text-muted hover:text-ink"}`}
        >
          {store.id === chosen && icon} {store.name}
        </button>
      ))}
    </div>
  );
}
