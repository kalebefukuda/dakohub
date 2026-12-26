"use client";

import { Ellipsis, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { signOut } from "@/app/entrar/actions";
import { isCurrent, navItems, navTree, screens, type NavAccess } from "@/lib/nav";
import { ON_PHONE } from "@/lib/nav-shape";

/** The menu on a computer: always narrow, so the screen belongs to the work. A group opens its first screen, and the others are in `Screens`. */
export function SideNav({ access, avatar, name }: { access: NavAccess; avatar: ReactNode; name: string }) {
  const path = usePathname();
  const entries = navTree(access).map((entry) => ("items" in entry ? { ...entry, href: entry.items[0].href } : { ...entry, items: [entry] }));

  const link = ({ href, label, icon: Icon, items }: (typeof entries)[number]) => {
    const current = items.some((item) => isCurrent(path, item.href));
    return (
      <Link
        key={href} href={href} aria-current={current ? "page" : undefined}
        className={`flex h-[50px] min-h-[42px] w-[60px] flex-col items-center justify-center gap-1 rounded-[10px] text-[11px] font-medium leading-none tracking-[-0.01em] transition-colors ${
          current ? "bg-accent-soft text-accent-strong" : "text-muted hover:bg-subtle hover:text-ink"
        }`}
      >
        <Icon size={19} strokeWidth={1.8} aria-hidden /> {label}
      </Link>
    );
  };
  const atFoot = ({ href }: { href: string }) => href === "/ajustes";

  return (
    <aside className="sticky top-0 z-20 hidden h-dvh w-[68px] shrink-0 flex-col items-center border-r border-line bg-surface md:flex print:hidden">
      {/* As tall as the top bar, so one line crosses the whole screen. */}
      <Link href="/" aria-label="DakoHub, início" className="grid h-14 w-full shrink-0 place-items-center border-b border-line -outline-offset-2">
        {/* eslint-disable-next-line @next/next/no-img-element -- a vector needs no optimizing */}
        <img src="/logo-simbolo.svg" alt="" width={45} height={18} />
      </Link>
      <nav aria-label="Principal" className="flex min-h-0 w-full flex-1 flex-col items-center gap-0.5 overflow-y-auto py-2 [scrollbar-width:none]">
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

/** Left side of the top bar. On a phone the same screens are in the bar at the bottom and in "Mais". */
export function Screens({ access }: { access: NavAccess }) {
  const path = usePathname();
  const items = screens(path, access);
  return (
    <nav aria-label="Telas" className="-ml-3 hidden self-stretch md:flex print:hidden">
      {items.map(({ href, label }) => {
        const current = isCurrent(path, href);
        return (
          <Link
            key={href} href={href} aria-current={current ? "page" : undefined}
            className={`-mb-px flex items-center border-b-2 px-3 text-sm -outline-offset-2 transition-colors ${current ? "font-semibold" : "font-medium text-muted hover:text-ink"} ${current && items.length > 1 ? "border-accent" : "border-transparent"}`}
          >
            {label}
          </Link>
        );
      })}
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
