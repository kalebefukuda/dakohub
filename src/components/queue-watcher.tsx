"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

const EVERY = 5000;

/** Asks the database for new or changed orders and redraws the page only when there is something new. */
export function QueueWatcher({ store, version }: { store: number; version: string }) {
  const router = useRouter();
  useEffect(() => {
    const supabase = createClient();
    const timer = setInterval(async () => {
      if (document.hidden) return;
      const { data } = await supabase.from("orders").select("id, total").eq("store_id", store).eq("status", "open").order("created_at");
      if (data && data.map((o) => `${o.id}:${o.total}`).join() !== version) router.refresh();
    }, EVERY);
    return () => clearInterval(timer);
  }, [router, store, version]);
  return null;
}
