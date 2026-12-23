"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

const EVERY = 5000;

const signature = (rows: { id: string; total: number }[]) => rows.map((r) => `${r.id}:${r.total}`).join();

/** Asks the database for new or changed orders and redraws the page only when there is something new. */
export function QueueWatcher({ store, version, repairs }: { store: number; version: string; /** Repairs to be paid, for the cashier. */ repairs?: string }) {
  const router = useRouter();
  useEffect(() => {
    const supabase = createClient();
    const timer = setInterval(async () => {
      if (document.hidden) return;
      const { data } = await supabase.from("orders").select("id, total").eq("store_id", store).eq("status", "open").order("created_at");
      if (data && signature(data) !== version) return router.refresh();
      if (repairs === undefined) return;
      const { data: waiting } = await supabase
        .from("repairs").select("id, total").eq("store_id", store).in("status", ["ready", "refused"]).order("created_at");
      if (waiting && signature(waiting) !== repairs) router.refresh();
    }, EVERY);
    return () => clearInterval(timer);
  }, [router, store, version, repairs]);
  return null;
}
