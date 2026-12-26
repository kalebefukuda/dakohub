"use client";

import { Ellipsis, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { signOut } from "@/app/entrar/actions";
import { besides, isCurrent, navItems, navTree, type NavAccess, type NavItem } from "@/lib/nav";
import { ON_PHONE } from "@/lib/nav-shape";

type Props = {
  access: NavAccess; avatar: ReactNode; name: string; store: ReactNode;
  /** Whether the store's cash is open. Left out for who does not receive. */
  cashOpen?: boolean;
};

/** The menu on a computer: always narrow, so the screen belongs to the work. A group opens its first screen, and the others are in `Besides`. */
export function SideNav({ access, avatar, name, store, cashOpen }: Props) {
  const path = usePathname();
  const entries = navTree(access).map((entry) => ("items" in entry ? { ...entry, href: entry.items[0].href } : { ...entry, items: [entry] }));

  const link = ({ href, label, icon: Icon, items }: (typeof entries)[number]) => {
    const current = items.some((item) => isCurrent(path, item.href));
    const cash = href === "/caixa" && cashOpen !== undefined ? (cashOpen ? "Caixa aberto" : "Caixa fechado") : undefined;
    return (
      <Link
        key={href} href={href} title={cash} aria-current={current ? "page" : undefined}
        className={`flex h-[50px] min-h-[42px] w-[60px] flex-col items-center justify-center gap-1 rounded-[10px] text-[11px] font-medium leading-none tracking-[-0.01em] transition-colors ${
          current ? "bg-accent-soft text-accent-strong" : "text-muted hover:bg-subtle hover:text-ink"
        }`}
      >
        <span className="relative">
          <Icon size={19} strokeWidth={1.8} aria-hidden />
          {cash && <span aria-hidden className={`absolute -right-1.5 -top-1 size-2.5 rounded-full border-2 border-surface ${cashOpen ? "bg-[#1f9d61]" : "bg-[#b9bbca]"}`} />}
        </span>
        {label}{cash && <span className="sr-only">{cashOpen ? "aberto" : "fechado"}</span>}
      </Link>
    );
  };
  const atFoot = ({ href }: { href: string }) => href === "/ajustes";

  return (
    <aside className="sticky top-0 z-20 hidden h-dvh w-[68px] shrink-0 flex-col items-center border-r border-line bg-surface md:flex print:hidden">
      <Link href="/" aria-label="DakoHub, início" className="grid h-12 w-full shrink-0 place-items-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- a vector needs no optimizing */}
        <img src="/logo-simbolo.svg" alt="" width={45} height={18} />
      </Link>
      {store}
      <nav aria-label="Principal" className="flex min-h-0 w-full flex-1 flex-col items-center gap-0.5 overflow-y-auto border-t border-line py-2 [scrollbar-width:none]">
        {entries.filter((entry) => !atFoot(entry)).map(link)}
      </nav>
      <div className="flex w-full shrink-0 flex-col items-center gap-1 pb-2 pt-1">
        {entries.filter(atFoot).map(link)}
        <Link href="/conta" title={name} aria-label="Minha conta" className="rounded-full p-0.5 transition-shadow hover:ring-2 hover:ring-line">{avatar}</Link>
        <form action={signOut}>
          <button title="Sair" aria-label="Sair do sistema" className="grid size-9 place-items-center rounded-[10px] text-muted transition-colors hover:bg-danger-soft hover:text-danger"><LogOut size={17} strokeWidth={1.8} aria-hidden /></button>
        </form>
      </div>
    </aside>
  );
}

/** The screens of the same group, over the page. On a phone they are in the bar at the bottom and in "Mais". */
export function Besides({ access }: { access: NavAccess }) {
  const path = usePathname();
  const items: NavItem[] = besides(path, access);
  if (items.length === 0) return null;
  return (
    <nav aria-label="Telas do grupo" className="mb-4 hidden w-fit overflow-hidden rounded-[10px] border border-line bg-surface md:flex print:hidden">
      {items.map(({ href, label }) => (
        <Link
          key={href} href={href} aria-current={href === path ? "page" : undefined}
          className={`flex h-9 items-center border-l border-line px-3.5 text-sm font-medium -outline-offset-2 transition-colors first:border-l-0 ${href === path ? "bg-accent-soft text-accent-strong" : "text-muted hover:bg-subtle hover:text-ink"}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function PhoneNav(access: NavAccess) {
  const path = usePathname();
  const items = navItems(access);
  const shown = items.slice(0, ON_PHONE);
  const inMore = !shown.some((i) => isCurrent(path, i.href)) && !path.startsWith("/vendas/");
  const style = (current: boolean) =>
    `flex min-h-[60px] flex-1 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${current ? "text-accent" : "text-muted"}`;
  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
      {shown.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} aria-current={isCurrent(path, href) ? "page" : undefined} className={style(isCurrent(path, href))}>
          <Icon size={20} strokeWidth={1.8} aria-hidden /> {label}
        </Link>
      ))}
      <Link href="/mais" className={style(inMore)}><Ellipsis size={20} strokeWidth={1.8} aria-hidden /> Mais</Link>
    </nav>
  );
}
