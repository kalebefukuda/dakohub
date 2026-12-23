import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { IconTile, PageHeader, Panel } from "@/components/ui";
import { accountItem, navItems } from "@/lib/nav";
import { ON_PHONE } from "@/lib/nav-shape";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Mais" };

export default async function MorePage() {
  const { profile, canSell, canReceive } = await getSession();
  return (
    <>
      <PageHeader title="Mais" />
      <Panel>
        <ul className="divide-y divide-line">
          {[...navItems({ role: profile.role, canSell, canReceive }).slice(ON_PHONE), accountItem].map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} className="flex min-h-16 items-center gap-4 px-4 font-medium -outline-offset-2">
                <IconTile><Icon size={19} strokeWidth={1.8} /></IconTile>
                <span className="flex-1">{label}</span>
                <ChevronRight size={18} aria-hidden className="text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
