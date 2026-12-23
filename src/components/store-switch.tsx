"use client";

import { Store as StoreIcon } from "lucide-react";
import { useTransition } from "react";
import { chooseStore } from "@/app/(app)/actions";
import type { Store } from "@/lib/session";

export function StoreSwitch({ stores, current, fixed }: { stores: Store[]; current: Store; fixed: boolean }) {
  const [pending, startTransition] = useTransition();
  if (fixed) {
    return (
      <p className="flex min-h-10 items-center gap-2 rounded-[10px] border border-line bg-surface px-3 text-sm font-semibold">
        <StoreIcon size={18} strokeWidth={1.8} aria-hidden className="text-accent" /> {current.name}
      </p>
    );
  }
  return (
    <div role="group" aria-label="Loja" className="flex rounded-[10px] bg-[#e9eaf1] p-1">
      {stores.map((store) => (
        <button
          key={store.id}
          aria-pressed={store.id === current.id}
          disabled={pending}
          onClick={() => startTransition(() => chooseStore(store.id))}
          className={`min-h-10 flex-1 rounded-lg px-3 text-sm font-semibold md:min-h-8 transition-colors ${
            store.id === current.id ? "bg-surface text-accent-strong shadow-[0_1px_2px_rgb(23_24_43/0.12)]" : "text-muted hover:text-ink"
          }`}
        >
          {store.name}
        </button>
      ))}
    </div>
  );
}
