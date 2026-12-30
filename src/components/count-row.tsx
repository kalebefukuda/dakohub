"use client";

import { useState, useTransition } from "react";
import { countStock } from "@/app/(app)/pecas/actions";
import type { ActionState } from "@/lib/action";
import { formatQuantity, partName } from "@/lib/format";
import { PartPhoto } from "./part-photo";
import { Lead } from "./ui";

type Props = { part: { id: string; code: string; name: string; unit: string; photo: string | null; group: string | null }; store: number; current: number };

export function CountRow({ part, store, current }: Props) {
  const [state, setState] = useState<ActionState>(null);
  const [pending, startTransition] = useTransition();
  return (
    <li className="px-4 py-3 lg:py-1.5">
      <form
        className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center md:gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(async () => setState(await countStock(null, data)));
        }}
      >
        <input type="hidden" name="part" value={part.id} />
        <input type="hidden" name="store" value={store} />
        <Lead code={part.code} picture={<PartPhoto photo={part.photo} name={part.name} group={part.group} small />}>
          <p className="text-sm font-medium [overflow-wrap:anywhere] lg:text-[13px]">{partName(part.name)}</p>
          <p className="text-[13px] text-muted lg:hidden">{part.code}</p>
          <p role="status" className={`text-[13px] ${state?.ok ? "text-success" : "text-danger"}`}>{state?.message}</p>
        </Lead>
        <p className="text-[13px] text-muted">No sistema: <span className={`font-medium tabular-nums ${current < 0 ? "text-danger" : "text-ink"}`}>{formatQuantity(current)} {part.unit}</span></p>
        <div className="flex gap-2">
          <input
            className="field control md:w-28"
            name="quantity"
            inputMode="decimal"
            autoComplete="off"
            placeholder="Contei"
            aria-label={`Quantidade contada de ${partName(part.name)}`}
            required
          />
          <button className="btn btn-quiet btn-small max-md:min-h-11" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</button>
        </div>
      </form>
    </li>
  );
}
