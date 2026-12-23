"use client";

import { useSyncExternalStore } from "react";
import { formatDateTime, formatMoney } from "@/lib/format";
import { dropSale, readSales, salesVersion, watchSales } from "@/lib/offline";

export const useSavedSales = () => {
  const version = useSyncExternalStore(watchSales, salesVersion, () => "");
  return version ? readSales() : [];
};

/** Sales still on this device, waiting for the internet or for someone to fix a problem. */
export function SavedSales() {
  const sales = useSavedSales();
  if (sales.length === 0) return null;
  return (
    <section className="mt-12">
      <h2 className="mb-4 text-xl font-semibold">Guardadas neste aparelho</h2>
      <ul className="card divide-y divide-line">
        {sales.map((sale) => (
          <li key={sale.id} className="px-4 py-4 md:px-6">
            <p className="flex justify-between gap-4 font-semibold">
              <span>{formatDateTime(sale.soldAt)}{sale.customerName && ` · ${sale.customerName}`}</span>
              <span className="tabular-nums">{formatMoney(sale.total)}</span>
            </p>
            <p className={`text-sm ${sale.problem ? "text-danger" : "text-muted"}`}>
              {sale.problem ?? "Vai para o sistema sozinha quando a internet voltar."}
            </p>
            {sale.problem && (
              <details className="mt-1 text-sm">
                <summary className="inline-flex min-h-11 items-center font-medium text-accent">Apagar esta venda</summary>
                <p>Ela não vai entrar no caixa nem baixar o estoque. Anote o que foi vendido antes de apagar.</p>
                <button className="btn btn-quiet mt-3" onClick={() => dropSale(sale.id)}>Sim, apagar</button>
              </details>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
