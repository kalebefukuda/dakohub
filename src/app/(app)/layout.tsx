import Link from "next/link";
import { PhoneNav, Screens, SideNav } from "@/components/nav";
import { OfflineKeeper } from "@/components/offline-keeper";
import { StoreSwitch } from "@/components/store-switch";
import { Toaster } from "@/components/toaster";
import { accessLabel, getSession } from "@/lib/session";

const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return `${words[0]?.[0] ?? ""}${words.length > 1 ? words[words.length - 1][0] : ""}`.toUpperCase();
};

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { supabase, profile, stores, store, canSell, canReceive } = await getSession();
  const access = { role: profile.role, canSell, canReceive };
  const { data: cash } = canReceive
    ? await supabase.from("cash_sessions").select("id").eq("store_id", store.id).is("closed_at", null).maybeSingle()
    : { data: null };
  const avatar = <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent-strong">{initials(profile.full_name)}</span>;
  return (
    <div className="min-h-dvh bg-surface md:flex print:block">
      <SideNav access={access} avatar={avatar} name={`${profile.full_name} · ${accessLabel(profile)}`} />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-3 border-b border-line bg-surface px-4 md:px-5 print:hidden">
          {/* eslint-disable-next-line @next/next/no-img-element -- a vector needs no optimizing */}
          <img src="/logo-simbolo.svg" alt="DakoHub" width={55} height={22} className="md:hidden" />
          <Screens access={access} />
          <div className="flex items-center gap-2.5">
            {canReceive && (
              <Link href="/caixa" className="hidden h-10 items-center gap-2 rounded-full px-3 text-sm font-medium text-muted transition-colors hover:bg-subtle hover:text-ink sm:flex">
                <span aria-hidden className={`size-2 rounded-full ${cash ? "bg-[#1f9d61]" : "bg-[#b9bbca]"}`} /> {cash ? "Caixa aberto" : "Caixa fechado"}
              </Link>
            )}
            <StoreSwitch stores={stores} current={store} fixed={profile.role === "employee"} />
            <Link href="/conta" aria-label="Minha conta" className="grid size-11 place-items-center md:hidden">{avatar}</Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1480px] px-4 pb-28 pt-5 md:px-5 md:pb-16 md:pt-6 print:p-0">
          <OfflineKeeper access={{ user: profile.full_name, store, stores, canReceive, limited: profile.role === "employee" }} />
          {children}
        </main>
      </div>
      <PhoneNav {...access} />
      <Toaster />
    </div>
  );
}
