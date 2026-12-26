"use client";

import { Check, ChevronDown, Search, type LucideIcon } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { normalize } from "@/lib/format";
import { useDismiss } from "@/lib/use-dismiss";

type Props = {
  label: string; icon: LucideIcon; options: { value: string; label: string }[];
  chosen: string[]; onChange: (chosen: string[]) => void;
  /** More than one at a time, and the list stays open. */
  multiple?: boolean;
  /** The choice that filters nothing, such as the usual order. There is always one chosen. */
  normal?: string;
  /** Only the icon where space is short. */
  short?: boolean;
};

/** A filter in a single button, which says what is chosen. On a phone the list takes the width of the nearest positioned box. */
export function FilterMenu({ label, icon: Icon, options, chosen, onChange, multiple, normal, short }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);
  useDismiss(box, open, close);

  const active = chosen.some((value) => value !== normal);
  const text = chosen.length === 0 ? label
    : chosen.length === 1 ? options.find((option) => option.value === chosen[0])?.label ?? label
    : `${label} · ${chosen.length}`;
  const shown = options.filter((option) => normalize(option.label).includes(normalize(query.trim())));

  function choose(value: string) {
    const without = chosen.filter((other) => other !== value);
    if (multiple) return onChange(without.length < chosen.length ? without : [...chosen, value]);
    onChange(without.length < chosen.length && normal === undefined ? [] : [value]);
    close();
    button.current?.focus();
  }

  return (
    <div ref={box} className={`min-w-0 sm:relative ${short ? "shrink-0" : "max-sm:flex-1"}`} onKeyDown={(event) => { if (event.key === "Escape") button.current?.focus(); }}>
      <button
        ref={button} type="button" title={label} aria-label={text === label ? label : `${label}: ${text}`} aria-expanded={open} onClick={() => (open ? close() : setOpen(true))}
        className={`flex h-11 w-full items-center gap-2 rounded-[10px] border px-3 text-sm font-medium transition-colors md:h-10 ${
          active ? "border-accent/35 bg-accent-soft text-accent-strong hover:border-accent" : `bg-surface hover:border-[#a9abc0] ${open ? "border-[#a9abc0]" : "border-[#d3d4e0]"}`
        }`}
      >
        <Icon size={16} strokeWidth={1.9} aria-hidden className={`shrink-0 ${active ? "" : "text-muted"}`} />
        <span className={`max-w-44 truncate max-sm:flex-1 max-sm:text-left ${short ? "max-sm:hidden lg:max-xl:hidden" : ""}`}>{text}</span>
        <ChevronDown size={15} aria-hidden className={`shrink-0 transition-transform ${active ? "max-sm:hidden" : short ? "text-muted max-sm:hidden" : "text-muted"} ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="rise card absolute inset-x-4 top-full z-30 mt-1.5 overflow-hidden shadow-xl sm:left-auto sm:right-0 sm:w-64">
          {options.length > 8 && (
            <div className="relative border-b border-line">
              <Search size={16} aria-hidden className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input
                className="h-11 w-full bg-transparent pl-10 pr-3 text-[16px] outline-none placeholder:text-[#73758a] md:text-sm" autoFocus={window.matchMedia("(pointer: fine)").matches}
                autoComplete="off" aria-label={`Buscar em ${label}`} placeholder="Buscar" value={query} onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          )}
          <div role="group" aria-label={label} className="max-h-[min(340px,40dvh)] overflow-y-auto p-1.5">
            {shown.map((option) => {
              const on = chosen.includes(option.value);
              return (
                <button
                  key={option.value} type="button" aria-pressed={on} onClick={() => choose(option.value)}
                  className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm transition-colors hover:bg-subtle md:min-h-9"
                >
                  {multiple && <span aria-hidden className={`grid size-4 shrink-0 place-items-center rounded-[5px] border ${on ? "border-accent bg-accent text-white" : "border-[#b9bbca]"}`}>{on && <Check size={12} strokeWidth={3} />}</span>}
                  <span className={`min-w-0 flex-1 ${on ? "font-semibold" : ""}`}>{option.label}</span>
                  {!multiple && on && <Check size={16} aria-hidden className="text-accent" />}
                </button>
              );
            })}
            {shown.length === 0 && <p className="px-2.5 py-3 text-sm text-muted">Nada com esse nome.</p>}
          </div>
          {multiple && active && (
            <button type="button" onClick={() => onChange([])} className="min-h-11 w-full border-t border-line px-4 text-left text-sm font-medium text-muted hover:bg-subtle hover:text-ink md:min-h-10">Desmarcar tudo</button>
          )}
        </div>
      )}
    </div>
  );
}
