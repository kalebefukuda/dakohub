"use client";

import { Ellipsis, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { groups, navItems, type NavAccess } from "@/lib/nav";

/** Phones fit five buttons, so the rest goes behind "Mais". */
const ON_PHONE = 4;

function useCurrent() {
  const path = usePathname();
  // A sale belongs to nobody in the menu, so nothing lights up there.
  return (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
}

export function SideNav(access: NavAccess) {
  const isCurrent = useCurrent();
  const items = navItems(access);
  const item = ({ href, label, icon: Icon }: { href: string; label: string; icon: LucideIcon }) => (
    <Link
      key={href}
      href={href}
      aria-current={isCurrent(href) ? "page" : undefined}
      className={`flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
        isCurrent(href) ? "bg-accent-soft text-accent-strong" : "text-muted hover:bg-[#eeeff4] hover:text-ink"
      }`}
    >
      <Icon size={18} strokeWidth={1.8} aria-hidden /> {label}
    </Link>
  );
  return (
    <nav aria-label="Principal" className="grid gap-5">
      <div className="grid gap-0.5 empty:hidden">{items.filter((i) => !i.group).map(item)}</div>
      {groups.map((group) => {
        // The person's own account is at the foot of the sidebar.
        const inGroup = items.filter((i) => i.group === group && i.href !== "/conta");
        return inGroup.length > 0 && (
          <div key={group} className="grid gap-0.5">
            <p className="px-3 pb-1 text-xs font-medium text-muted">{group}</p>
            {inGroup.map(item)}
          </div>
        );
      })}
    </nav>
  );
}

export function PhoneNav(access: NavAccess) {
  const isCurrent = useCurrent();
  const items = navItems(access);
  const crowded = items.length > ON_PHONE + 1;
  const shown = crowded ? items.slice(0, ON_PHONE) : items;
  const inMore = isCurrent("/mais") || items.slice(shown.length).some((i) => isCurrent(i.href));
  const style = (current: boolean) =>
    `flex min-h-[60px] flex-1 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${current ? "text-accent" : "text-muted"}`;
  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
      {shown.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} aria-current={isCurrent(href) ? "page" : undefined} className={style(isCurrent(href))}>
          <Icon size={20} strokeWidth={1.8} aria-hidden /> {label}
        </Link>
      ))}
      {crowded && <Link href="/mais" className={style(inMore)}><Ellipsis size={20} strokeWidth={1.8} aria-hidden /> Mais</Link>}
    </nav>
  );
}
