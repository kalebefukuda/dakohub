"use client";

import { Store as StoreIcon } from "lucide-react";
import { useTransition } from "react";
import { chooseStore } from "@/app/(app)/actions";
import type { Store } from "@/lib/session";

export function StoreSwitch({ stores, current, fixed }: { stores: Store[]; current: Store; fixed: boolean }) {
  const [pending, startTransition] = useTransition();
  if (fixed) {
    return (
      <p className="flex min-h-11 items-center gap-2 rounded-xl bg-accent px-4 font-semibold text-white">
        <StoreIcon size={18} strokeWidth={1.8} aria-hidden /> {current.name}
      </p>
    );
  }
  return (
    <div role="group" aria-label="Loja" className="flex rounded-xl bg-[#e9e9f2] p-1">
      {stores.map((store) => (
        <button
          key={store.id}
          aria-pressed={store.id === current.id}
          disabled={pending}
          onClick={() => startTransition(() => chooseStore(store.id))}
          className={`min-h-11 flex-1 rounded-lg px-4 text-[15px] font-semibold transition-colors ${
            store.id === current.id ? "bg-accent text-white" : "text-muted hover:text-ink"
          }`}
        >
          {store.name}
        </button>
      ))}
    </div>
  );
}
