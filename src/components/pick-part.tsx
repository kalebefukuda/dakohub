"use client";

import { PackageSearch } from "lucide-react";
import type { ReactNode } from "react";
import type { PartRow } from "@/lib/parts";
import type { Store } from "@/lib/session";
import { Dialog, useCloseDialog } from "./dialog";
import { PartPicker } from "./order-builder";

type Props = { trigger: ReactNode; title: string; hint?: string; className?: string; store: Store; stores: Store[]; onPick: (part: PartRow) => void };

/** Searches a part over the screen and closes when one is chosen. */
export function PickPart({ trigger, title, hint, className, ...picker }: Props) {
  return (
    <Dialog trigger={trigger} title={title} hint={hint} className={className} icon={<PackageSearch size={19} aria-hidden />} wide>
      <Picker {...picker} />
    </Dialog>
  );
}

function Picker({ store, stores, onPick }: Pick<Props, "store" | "stores" | "onPick">) {
  const close = useCloseDialog();
  return <PartPicker store={store} stores={stores} onPick={(part) => { onPick(part); close?.(); }} />;
}
