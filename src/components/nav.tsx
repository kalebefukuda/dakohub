"use client";

import { ArrowLeftRight, ClipboardCheck, House, Package, Settings, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/session";

const items = [
  { href: "/", label: "Início", icon: House, roles: ["owner", "accountant"] },
  { href: "/pecas", label: "Peças", icon: Package, roles: ["owner", "employee", "accountant"] },
  { href: "/contagem", label: "Contagem", icon: ClipboardCheck, roles: ["owner", "employee"] },
  { href: "/movimentos", label: "Histórico", icon: ArrowLeftRight, roles: ["owner", "employee", "accountant"] },
  { href: "/ajustes", label: "Ajustes", icon: Settings, roles: ["owner"] },
  { href: "/conta", label: "Minha conta", icon: UserRound, roles: ["employee", "accountant"] },
] satisfies { href: string; label: string; icon: typeof House; roles: Role[] }[];

export function Nav({ role }: { role: Role }) {
  const path = usePathname();
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:static md:grid md:gap-1 md:border-0 md:bg-transparent md:p-0"
    >
      {items
        .filter((item) => (item.roles as Role[]).includes(role))
        .map(({ href, label, icon: Icon }) => {
          const current = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? "page" : undefined}
              className={`flex min-h-[60px] flex-1 flex-col items-center justify-center gap-1 text-[12px] font-medium transition-colors md:min-h-11 md:flex-row md:justify-start md:gap-3 md:rounded-xl md:px-3 md:text-[15px] ${
                current ? "text-accent md:bg-accent-soft" : "text-muted hover:text-ink"
              }`}
            >
              <Icon size={20} strokeWidth={1.8} aria-hidden />
              {label}
            </Link>
          );
        })}
    </nav>
  );
}
