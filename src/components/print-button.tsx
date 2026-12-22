"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button className="btn btn-quiet" onClick={() => window.print()}>
      <Printer size={18} strokeWidth={1.8} aria-hidden /> Imprimir
    </button>
  );
}
