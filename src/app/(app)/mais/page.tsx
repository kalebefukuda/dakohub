import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { navItems } from "@/lib/nav";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Mais" };

export default async function MorePage() {
  const { profile, canSell, canReceive } = await getSession();
  return (
    <>
      <PageHeader title="Mais" />
      <ul className="card divide-y divide-line overflow-hidden">
        {navItems({ role: profile.role, canSell, canReceive }).slice(4).map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="flex min-h-16 items-center gap-4 px-4 font-semibold -outline-offset-2">
              <Icon size={20} strokeWidth={1.8} aria-hidden className="text-muted" />
              <span className="flex-1">{label}</span>
              <ChevronRight size={20} aria-hidden className="text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
