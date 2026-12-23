"use client";

import { FileUp } from "lucide-react";
import { useState } from "react";

type Props = { label: string; hint: string; accept: string; disabled?: boolean; onFile: (file: File) => void };

/** Click to choose or drop the file on it. */
export function FileDrop({ label, hint, accept, disabled, onFile }: Props) {
  const [name, setName] = useState("");
  const [over, setOver] = useState(false);
  function take(file: File | undefined) {
    setOver(false);
    if (!file || disabled) return;
    setName(file.name);
    onFile(file);
  }
  return (
    <label
      className={`relative flex min-h-28 cursor-pointer items-center gap-4 rounded-xl border-2 border-dashed px-5 py-5 transition-colors has-disabled:cursor-default has-disabled:opacity-60 has-focus-visible:outline-2 has-focus-visible:outline-accent ${
        over ? "border-accent bg-accent-soft" : "border-[#cfd1df] bg-subtle hover:border-accent"
      }`}
      onDragOver={(event) => { event.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => { event.preventDefault(); take(event.dataTransfer.files[0]); }}
    >
      <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent"><FileUp size={22} strokeWidth={1.8} /></span>
      <span className="min-w-0">
        <span className="block font-semibold">{label}</span>
        <span className="block text-sm text-muted [overflow-wrap:anywhere]">{name || hint}</span>
      </span>
      {/* Emptied after each choice, so the same file can be sent again. */}
      <input type="file" className="absolute inset-0 cursor-pointer opacity-0" accept={accept} disabled={disabled} onChange={(event) => { take(event.target.files?.[0]); event.target.value = ""; }} />
    </label>
  );
}
