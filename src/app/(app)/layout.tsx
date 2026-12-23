import Link from "next/link";
import { PhoneNav, SideNav } from "@/components/nav";
import { OfflineKeeper } from "@/components/offline-keeper";
import { StoreSwitch } from "@/components/store-switch";
import { accessLabel, getSession } from "@/lib/session";

const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return `${words[0]?.[0] ?? ""}${words.length > 1 ? words[words.length - 1][0] : ""}`.toUpperCase();
};

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { profile, stores, store, canSell, canReceive } = await getSession();
  const access = { role: profile.role, canSell, canReceive };
  const storeSwitch = <StoreSwitch stores={stores} current={store} fixed={profile.role === "employee"} />;
  const avatar = <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-[13px] font-semibold text-white">{initials(profile.full_name)}</span>;
  return (
    <div className="md:grid md:grid-cols-[240px_minmax(0,1fr)] print:block">
      {/* eslint-disable @next/next/no-img-element -- vectors need no optimizing */}
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2 md:hidden print:hidden">
        <img src="/logo-simbolo.svg" alt="DakoHub" width={55} height={22} />
        <div className="flex items-center gap-3">
          {storeSwitch}
          <Link href="/conta" aria-label="Minha conta" className="grid size-11 place-items-center">{avatar}</Link>
        </div>
      </header>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-5 overflow-y-auto border-r border-line bg-subtle px-3 py-5 md:flex print:hidden">
        <img src="/logo.svg" alt="Dakopeças" width={120} height={70} className="mx-3" />
        {storeSwitch}
        <SideNav {...access} />
        <Link href="/conta" className="mt-auto flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-[#eeeff4]">
          {avatar}
          <span className="min-w-0 text-sm">
            <span className="block truncate font-medium">{profile.full_name}</span>
            <span className="block text-[13px] text-muted">{accessLabel(profile)}</span>
          </span>
        </Link>
      </aside>
      {/* eslint-enable @next/next/no-img-element */}
      <main className="mx-auto w-full min-w-0 max-w-[1240px] px-4 pb-28 pt-6 md:px-8 md:pb-16 md:pt-8 print:p-0">
        <OfflineKeeper access={{ user: profile.full_name, store, stores, canReceive, limited: profile.role === "employee" }} />
        {children}
      </main>
      <PhoneNav {...access} />
    </div>
  );
}
