"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { formatDateTime, formatMoney, formatQuantity } from "@/lib/format";
import {
  isOnline, keepSale, readAccess, readCopy, searchCopy, sendSales, watchConnection, type Access, type Copy, type OfflineSale,
} from "@/lib/offline";
import { parseDocument, percentOf } from "@/lib/sales";
import { forgetDraft, OrderBuilder, PartPicker, type OrderToSend } from "./order-builder";
import { PaymentForm } from "./payment-form";
import { SavedSales, useSavedSales } from "./saved-sales";
import { Empty, PageHeader, Panel } from "./ui";

type Device = { access: Access; copy: Copy };

export function OfflineSaleScreen() {
  const online = useSyncExternalStore(watchConnection, isOnline, () => false);
  const waiting = useSavedSales();
  const [device, setDevice] = useState<Device | null | undefined>(undefined);

  useEffect(() => {
    const access = readAccess();
    const copy = readCopy();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage only exists in the browser
    setDevice(access && copy ? { access, copy } : null);
    sendSales();
    window.addEventListener("online", sendSales);
    return () => window.removeEventListener("online", sendSales);
  }, []);

  return (
    <main className="mx-auto max-w-[1040px] px-4 pb-20 pt-6 md:px-10 md:pt-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- a vector needs no optimizing */}
        <img src="/logo.svg" alt="Dakopeças" width={123} height={72} />
        {/* A full page load, so the copy on the device gives way to the system. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className={`btn ${online && waiting.length === 0 ? "btn-primary" : "btn-quiet"}`} href="/">
          {online ? "Voltar ao sistema" : "Tentar conectar de novo"}
        </a>
      </div>
      {device === undefined ? <div className="card h-80 animate-pulse" aria-label="Carregando" />
        : device === null ? (
          <Panel>
            <Empty title="Sem internet">
              Este aparelho ainda não tem a cópia das peças. Entre no sistema uma vez com internet para poder vender sem ela.
            </Empty>
          </Panel>
        )
        : device.access.canReceive ? <Sell {...device} />
        : <Lookup {...device} />}
      <SavedSales />
    </main>
  );
}

const search = (copy: Copy) => async (query: string) => searchCopy(copy.parts, query);

/** A seller alone cannot reach the cashier, so here it only answers prices. */
function Lookup({ access, copy }: Device) {
  const [find] = useState(() => search(copy));
  return (
    <>
      <PageHeader title="Consultar peças sem internet">
        Preços e estoque de {formatDateTime(copy.savedAt)}. Fale a venda para o caixa, que registra no aparelho dele.
      </PageHeader>
      <PartPicker store={access.store} stores={access.stores} search={find} />
    </>
  );
}

function Sell({ access, copy }: Device) {
  const { store, stores } = access;
  const [find] = useState(() => search(copy));
  const [unpaid, setUnpaid] = useState<{ order: OrderToSend; total: number } | null>(null);
  const [saved, setSaved] = useState<{ id: string; total: number } | null>(null);

  /** The checks the database makes when there is internet. Returns what is wrong, or nothing. */
  function receive(order: OrderToSend, subtotal: number, total: number) {
    if (order.items.some((i) => i.quantity <= 0)) return "Confira as quantidades do pedido.";
    if (order.items.some((i) => !i.unit_price || i.unit_price <= 0)) return "Informe o preço de todas as peças.";
    if (order.discount < 0 || total <= 0) return "O desconto não pode ser maior que o pedido.";
    const limit = order.technician ? Math.max(copy.employeeLimit, copy.technicianDiscount) : copy.employeeLimit;
    if (access.limited && order.discount > percentOf(subtotal, limit)) return `O desconto máximo é de ${formatQuantity(limit)}%.`;
    const document = order.customerDocument.trim() ? parseDocument(order.customerDocument) : "";
    if (document === null) return "O CPF ou CNPJ não confere. Corrija ou deixe em branco.";
    setUnpaid({ order: { ...order, customerDocument: document }, total });
    return "";
  }

  async function finish(payments: OfflineSale["payments"]) {
    const { order, total } = unpaid!;
    try {
      keepSale({ ...order, total, payments, soldAt: new Date().toISOString(), soldBy: access.user });
    } catch {
      return { ok: false, message: "Não coube no aparelho. Anote esta venda no papel." };
    }
    forgetDraft(store.id);
    setSaved({ id: order.id, total });
    setUnpaid(null);
    sendSales();
    return null;
  }

  if (unpaid) {
    return (
      <>
        <PageHeader title={`Receber ${formatMoney(unpaid.total)}`}>Confira o pagamento na maquininha antes de confirmar.</PageHeader>
        <div className="max-w-xl">
          <PaymentForm total={unpaid.total} pay={finish} />
          <button className="btn btn-quiet mt-6" onClick={() => setUnpaid(null)}>Alterar pedido</button>
        </div>
      </>
    );
  }
  return (
    <>
      <PageHeader title="Vender sem internet">
        Loja {store.name}. Preços e estoque de {formatDateTime(copy.savedAt)}. A venda fica neste aparelho e vai para o sistema quando a internet voltar.
      </PageHeader>
      {saved && (
        <p role="status" className="mb-6 rounded-[10px] bg-accent-soft px-4 py-3 font-medium text-accent-strong">
          Venda de {formatMoney(saved.total)} guardada. Pode fazer a próxima.
        </p>
      )}
      <OrderBuilder
        key={saved?.id ?? "first"} store={store} stores={stores} technicianDiscount={copy.technicianDiscount} after="/"
        offline={{ search: find, receive }}
      />
      <p className="mt-6 max-w-[65ch] text-sm text-muted">
        Se o vendedor já tinha enviado este pedido, cancele o antigo quando a internet voltar. Assim ele não é cobrado duas vezes.
      </p>
    </>
  );
}
