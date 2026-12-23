import { Nav } from "@/components/nav";
import { OfflineKeeper } from "@/components/offline-keeper";
import { StoreSwitch } from "@/components/store-switch";
import { accessLabel, getSession } from "@/lib/session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { profile, stores, store, canSell, canReceive } = await getSession();
  return (
    <div className="mx-auto max-w-[1240px] md:grid md:grid-cols-[232px_minmax(0,1fr)] print:block">
      <div className="print:hidden sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-canvas px-4 py-3 md:h-dvh md:flex-col md:items-stretch md:justify-start md:gap-7 md:border-b-0 md:border-r md:px-5 md:py-8">
        {/* eslint-disable @next/next/no-img-element -- vectors need no optimizing */}
        <p className="flex items-center gap-2.5 md:hidden">
          <img src="/logo-simbolo.svg" alt="" width={60} height={24} />
          <span className="text-lg font-bold tracking-[-0.03em] text-accent">DakoHub</span>
        </p>
        <img src="/logo.svg" alt="Dakopeças" width={154} height={90} className="hidden md:mx-3 md:block" />
        {/* eslint-enable @next/next/no-img-element */}
        <StoreSwitch stores={stores} current={store} fixed={profile.role === "employee"} />
        <Nav role={profile.role} canSell={canSell} canReceive={canReceive} />
        <div className="hidden px-3 text-sm md:mt-auto md:block">
          <p className="font-medium">{profile.full_name}</p>
          <p className="text-muted">{accessLabel(profile)}</p>
        </div>
      </div>
      <main className="min-w-0 px-4 pb-28 pt-7 md:px-10 md:pb-20 md:pt-10">
        <OfflineKeeper access={{ user: profile.full_name, store, stores, canReceive, limited: profile.role === "employee" }} />
        {children}
      </main>
    </div>
  );
}
