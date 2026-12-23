import { cookies } from "next/headers";
import Link from "next/link";
import { PhoneNav, SideNav, Trail } from "@/components/nav";
import { OfflineKeeper } from "@/components/offline-keeper";
import { StoreSwitch } from "@/components/store-switch";
import { Toaster } from "@/components/toaster";
import { MENU_COOKIE } from "@/lib/nav-shape";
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
  const startsOpen = (await cookies()).get(MENU_COOKIE)?.value !== "fechado";
  const avatar = <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent-strong">{initials(profile.full_name)}</span>;
  return (
    <div className="md:flex print:block">
      <SideNav access={access} startsOpen={startsOpen} avatar={avatar} name={profile.full_name} job={accessLabel(profile)} />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-3 border-b border-line bg-surface px-4 md:px-8 print:hidden">
          {/* eslint-disable-next-line @next/next/no-img-element -- a vector needs no optimizing */}
          <img src="/logo-simbolo.svg" alt="DakoHub" width={55} height={22} className="md:hidden" />
          <Trail access={access} />
          <div className="flex items-center gap-2.5">
            {canReceive && (
              <Link href="/caixa" className="hidden h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium transition-colors hover:border-[#a9abc0] sm:flex">
                <span aria-hidden className={`size-2 rounded-full ${cash ? "bg-[#1f9d61]" : "bg-[#b9bbca]"}`} /> {cash ? "Caixa aberto" : "Caixa fechado"}
              </Link>
            )}
            <StoreSwitch stores={stores} current={store} fixed={profile.role === "employee"} />
            <Link href="/conta" aria-label="Minha conta" className="grid size-11 place-items-center md:hidden">{avatar}</Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1280px] px-4 pb-28 pt-5 md:px-8 md:pb-16 md:pt-7 print:p-0">
          <OfflineKeeper access={{ user: profile.full_name, store, stores, canReceive, limited: profile.role === "employee" }} />
          {children}
        </main>
      </div>
      <PhoneNav {...access} />
      <Toaster />
    </div>
  );
}
