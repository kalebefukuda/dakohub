"use client";

import { ChevronDown, ChevronLeft, ChevronRight, Ellipsis, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { signOut } from "@/app/entrar/actions";
import { isCurrent, navItems, navTree, trail, type NavAccess, type NavItem } from "@/lib/nav";
import { MENU_COOKIE, ON_PHONE } from "@/lib/nav-shape";
import { useDismiss } from "@/lib/use-dismiss";

const line = "flex h-11 w-full items-center justify-center gap-3 rounded-[10px] px-3 text-sm font-medium transition-colors full:justify-start";
const tone = (current: boolean) => (current ? "bg-accent-soft text-accent-strong" : "text-muted hover:bg-subtle hover:text-ink");
/** Selling needs the space, so there the menu starts closed whatever was chosen for the other screens. */
const FOCUSED = "/vender";
/** With the menu closed only the icon shows, but the name is still read out loud. */
const word = "sr-only full:not-sr-only full:flex-1 full:truncate full:text-left";

type Props = { access: NavAccess; startsOpen: boolean; avatar: ReactNode; name: string; job: string };

export function SideNav({ access, startsOpen, avatar, name, job }: Props) {
  const path = usePathname();
  const [chosen, setChosen] = useState(startsOpen);
  const [openInFocus, setOpenInFocus] = useState(false);
  const focused = path === FOCUSED;
  const open = focused ? openInFocus : chosen;
  const [group, setGroup] = useState<string | null>(null);
  const box = useRef<HTMLElement>(null);
  useDismiss(box, group !== null, useCallback(() => setGroup(null), []));

  function toggle() {
    setGroup(null);
    if (focused) return setOpenInFocus(!open);
    setChosen(!open);
    document.cookie = `${MENU_COOKIE}=${open ? "fechado" : "aberto"}; path=/; max-age=31536000; samesite=lax`;
  }

  const link = ({ href, label, icon: Icon }: NavItem) => {
    const current = isCurrent(path, href);
    return (
      <Link key={href} href={href} title={label} aria-current={current ? "page" : undefined} className={`${line} ${tone(current)}`} onClick={() => setGroup(null)}>
        <Icon size={19} strokeWidth={1.8} aria-hidden className="shrink-0" /> <span className={word}>{label}</span>
      </Link>
    );
  };

  return (
    <aside ref={box} data-menu={open ? "open" : "closed"} className="sticky top-0 z-20 hidden h-dvh w-[72px] shrink-0 border-r border-line bg-surface transition-[width] duration-200 data-[menu=open]:lg:w-[248px] md:block print:hidden">
      <button
        type="button" onClick={toggle} aria-label={open ? "Fechar o menu" : "Abrir o menu"}
        className="absolute -right-3.5 top-[72px] z-10 hidden size-7 place-items-center rounded-full border border-line bg-surface text-muted hover:text-ink lg:grid"
      >
        <ChevronLeft size={16} aria-hidden className={`transition-transform ${open ? "" : "rotate-180"}`} />
      </button>
      {/* Its items change with the state above, so the whole column lives under one marker. */}
      <div className="flex h-full flex-col">
        <Link href="/" className="flex h-16 shrink-0 items-center justify-center gap-2.5 px-3 full:justify-start full:px-5">
          {/* eslint-disable-next-line @next/next/no-img-element -- a vector needs no optimizing */}
          <img src="/logo-simbolo.svg" alt="" width={50} height={20} />
          <span className="sr-only text-lg font-bold tracking-[-0.03em] full:not-sr-only">DakoHub</span>
        </Link>
        <nav aria-label="Principal" className="grid flex-1 content-start gap-1 px-3 pt-3">
          {navTree(access).map((entry) => {
            if (!("items" in entry)) return link(entry);
            const { label, icon: Icon, items } = entry;
            const current = items.some((i) => isCurrent(path, i.href));
            const shown = group === label;
            return (
              <div key={label} className="relative">
                <button type="button" title={label} aria-expanded={shown || (open && current)} className={`${line} ${current ? "bg-accent-soft text-accent-strong full:bg-transparent full:text-ink" : tone(false)}`} onClick={() => setGroup(shown ? null : label)}>
                  <Icon size={19} strokeWidth={1.8} aria-hidden className="shrink-0" /> <span className={word}>{label}</span>
                  <ChevronDown size={16} aria-hidden className={`hidden shrink-0 transition-transform full:block ${shown || current ? "rotate-180" : ""}`} />
                </button>
                {/* Under the group when the menu is open. Beside it, over the page, when it is closed. */}
                <div
                  className={`absolute left-full top-0 z-30 ml-3 w-52 gap-0.5 rounded-card border border-line bg-surface p-2 shadow-xl full:static full:ml-[21px] full:mt-1 full:w-auto full:rounded-none full:border-0 full:border-l full:p-0 full:pl-3 full:shadow-none ${shown ? "grid" : current ? "hidden full:grid" : "hidden"}`}
                >
                  {items.map((item) => (
                    <Link
                      key={item.href} href={item.href} aria-current={isCurrent(path, item.href) ? "page" : undefined} onClick={() => setGroup(null)}
                      className={`flex h-10 items-center rounded-lg px-3 text-sm font-medium transition-colors ${tone(isCurrent(path, item.href))}`}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>
        <div className="grid gap-1 border-t border-line p-3 full:flex full:items-center">
          <Link href="/conta" title="Minha conta" className="flex min-w-0 items-center justify-center gap-3 rounded-[10px] p-1 transition-colors hover:bg-subtle full:flex-1 full:justify-start">
            {avatar}
            <span className="sr-only min-w-0 text-sm full:not-sr-only full:flex-1">
              <span className="block truncate font-medium">{name}</span>
              <span className="block truncate text-[13px] text-muted">{job}</span>
            </span>
          </Link>
          <form action={signOut} className="grid place-items-center">
            <button title="Sair" aria-label="Sair do sistema" className="grid size-10 place-items-center rounded-[10px] text-muted transition-colors hover:bg-danger-soft hover:text-danger"><LogOut size={18} strokeWidth={1.8} aria-hidden /></button>
          </form>
        </div>
      </div>
    </aside>
  );
}

export function Trail({ access }: { access: NavAccess }) {
  const steps = trail(usePathname(), access);
  return (
    <nav aria-label="Onde você está" className="hidden min-w-0 items-center gap-1.5 text-sm md:flex">
      {steps.map(({ label, href }, index) => (
        <span key={label} className="flex min-w-0 items-center gap-1.5">
          {index > 0 && <ChevronRight size={14} aria-hidden className="shrink-0 text-muted" />}
          {index === steps.length - 1 ? <span aria-current="page" className="truncate font-semibold">{label}</span>
            : href ? <Link href={href} className="truncate text-muted hover:text-ink">{label}</Link>
            : <span className="truncate text-muted">{label}</span>}
        </span>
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
