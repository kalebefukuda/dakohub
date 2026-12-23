"use client";

import { useState, useTransition } from "react";
import { countStock } from "@/app/(app)/pecas/actions";
import type { ActionState } from "@/lib/action";
import { formatQuantity } from "@/lib/format";

type Props = { part: { id: string; code: string; name: string; unit: string }; store: number; current: number };

export function CountRow({ part, store, current }: Props) {
  const [state, setState] = useState<ActionState>(null);
  const [pending, startTransition] = useTransition();
  return (
    <li className="px-4 py-3 md:px-5">
      <form
        className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(async () => setState(await countStock(null, data)));
        }}
      >
        <input type="hidden" name="part" value={part.id} />
        <input type="hidden" name="store" value={store} />
        <div className="min-w-0">
          <p className="text-sm font-medium [overflow-wrap:anywhere]">{part.name}</p>
          <p className="text-[13px] text-muted">{part.code} · no sistema: {formatQuantity(current)} {part.unit}</p>
          <p role="status" className={`text-sm ${state?.ok ? "text-success" : "text-danger"}`}>{state?.message}</p>
        </div>
        <div className="flex gap-2">
          <input
            className="field md:w-28"
            name="quantity"
            inputMode="decimal"
            autoComplete="off"
            placeholder="Contei"
            aria-label={`Quantidade contada de ${part.name}`}
            required
          />
          <button className="btn btn-quiet" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</button>
        </div>
      </form>
    </li>
  );
}
