import type { Metadata } from "next";
import { OfflineSaleScreen } from "@/components/offline-sale-screen";

export const metadata: Metadata = { title: "Sem internet" };

/** The only page kept on the device. It must stay static: no session and no data from the server. */
export default function OfflinePage() {
  return <div className="min-h-dvh bg-surface"><OfflineSaleScreen /></div>;
}
