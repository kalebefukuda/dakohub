"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { isOnline, refreshCopy, saveAccess, sendSales, watchConnection, type Access } from "@/lib/offline";
import { useSavedSales } from "./saved-sales";

const EVERY = 30_000;

/** Runs on every screen: keeps the copy for selling without internet up to date and sends the sales left behind. */
export function OfflineKeeper({ access }: { access: Access }) {
  const router = useRouter();
  const online = useSyncExternalStore(watchConnection, isOnline, () => true);
  const waiting = useSavedSales();
  const key = JSON.stringify(access);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(console.error);
    navigator.serviceWorker.ready.then((worker) => worker.active?.postMessage("refresh"));
    navigator.storage?.persist?.();
  }, []);

  useEffect(() => {
    async function keep() {
      if (document.hidden || !navigator.onLine) return;
      try {
        saveAccess(JSON.parse(key));
        await refreshCopy();
      } catch (error) {
        console.error(error); // A full or blocked storage must not break the screen.
      }
      if ((await sendSales()) > 0) router.refresh();
    }
    keep();
    const timer = setInterval(keep, EVERY);
    window.addEventListener("online", keep);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", keep);
    };
  }, [key, router]);

  if (online && waiting.length === 0) return null;
  const problem = waiting.find((sale) => sale.problem)?.problem;
  return (
    <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-[10px] bg-danger-soft px-4 py-3 print:hidden">
      <p>
        <strong className="block font-semibold text-danger">
          {!online ? "Sem internet" : waiting.length === 1 ? "1 venda ainda não foi enviada" : `${waiting.length} vendas ainda não foram enviadas`}
        </strong>
        {!online ? "Dá para continuar vendendo neste aparelho." : problem ?? "Enviando agora."}
      </p>
      {/* A full page load, so the copy kept on the device opens. */}
      <a className="btn btn-quiet" href="/sem-internet">{online ? "Ver vendas" : "Vender sem internet"}</a>
    </div>
  );
}
