"use client";

import { Ellipsis } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { navItems } from "@/lib/nav";
import type { Role } from "@/lib/session";

/** Phones fit five buttons, so the rest goes behind "Mais". */
const ON_PHONE = 4;

export function Nav({ role }: { role: Role }) {
  const path = usePathname();
  const items = navItems(role);
  const crowded = items.length > ON_PHONE + 1;
  const isCurrent = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const hidden = crowded ? items.slice(ON_PHONE) : [];
  const style = (current: boolean) =>
    `min-h-[60px] flex-1 flex-col items-center justify-center gap-1 text-[12px] font-medium transition-colors md:min-h-11 md:flex-row md:justify-start md:gap-3 md:rounded-xl md:px-3 md:text-[15px] ${
      current ? "text-accent md:bg-accent-soft" : "text-muted hover:text-ink"
    }`;

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:static md:grid md:gap-1 md:border-0 md:bg-transparent md:p-0"
    >
      {items.map(({ href, label, icon: Icon }, index) => (
        <Link
          key={href}
          href={href}
          aria-current={isCurrent(href) ? "page" : undefined}
          className={`${crowded && index >= ON_PHONE ? "hidden md:flex" : "flex"} ${style(isCurrent(href))}`}
        >
          <Icon size={20} strokeWidth={1.8} aria-hidden />
          {label}
        </Link>
      ))}
      {crowded && (
        <Link href="/mais" className={`flex md:hidden ${style(path === "/mais" || hidden.some((i) => isCurrent(i.href)))}`}>
          <Ellipsis size={20} strokeWidth={1.8} aria-hidden />
          Mais
        </Link>
      )}
    </nav>
  );
}
