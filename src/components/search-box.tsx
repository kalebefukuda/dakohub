"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

export function SearchBox({ placeholder }: { placeholder: string }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [pending, startTransition] = useTransition();
  useEffect(() => () => clearTimeout(timer.current), []);

  function search(value: string) {
    const next = new URLSearchParams(params);
    next.delete("pagina");
    if (value.trim()) next.set("q", value.trim());
    else next.delete("q");
    startTransition(() => router.replace(`${path}?${next}`, { scroll: false }));
  }

  return (
    <form
      role="search"
      className="relative"
      onSubmit={(event) => {
        event.preventDefault();
        clearTimeout(timer.current);
        search(String(new FormData(event.currentTarget).get("q")));
      }}
    >
      <Search size={20} strokeWidth={1.8} aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
      <input
        className="field min-h-[52px] pl-12"
        type="search"
        name="q"
        aria-label={placeholder}
        placeholder={placeholder}
        defaultValue={params.get("q") ?? ""}
        autoComplete="off"
        onChange={(event) => {
          const { value } = event.currentTarget;
          clearTimeout(timer.current);
          timer.current = setTimeout(() => search(value), 250);
        }}
      />
      <span role="status" className="sr-only">{pending ? "Buscando" : ""}</span>
    </form>
  );
}
