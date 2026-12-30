"use client";

import { Check, ChevronLeft, ChevronRight, Search, UserRound, UserRoundPlus, X } from "lucide-react";
import { useEffect, useRef, useState, useTransition, type FormEvent, type KeyboardEvent } from "react";
import { saveCustomer } from "@/app/(app)/clientes/actions";
import { findCustomers, type CustomerRow } from "@/lib/customers";
import { formatPhone } from "@/lib/repairs";
import { formatDocument, parseDocument } from "@/lib/sales";
import { createClient } from "@/lib/supabase/client";
import { CustomerFields, type CustomerStart } from "./customer-fields";
import { toast } from "./toaster";
import { Initials } from "./ui";

/** Without an id, the name and the document are only for this order. */
export type OrderCustomer = { customerId?: string | null; customerName: string; customerDocument: string };
const nobody: OrderCustomer = { customerId: null, customerName: "", customerDocument: "" };

const Face = ({ name }: { name: string }) => (
  <span className="size-8 shrink-0 overflow-hidden rounded-full">
    {name ? <Initials name={name} /> : <span className="grid size-full place-items-center bg-accent-soft text-accent"><UserRound size={16} aria-hidden /></span>}
  </span>
);

/** Who the order is for, on the order itself. */
export function CustomerButton({ customer, onOpen, onChange }: { customer: OrderCustomer; onOpen: () => void; onChange: (customer: OrderCustomer) => void }) {
  const { customerId, customerName: name, customerDocument: document } = customer;
  if (!name && !document) {
    return (
      <button
        type="button" onClick={onOpen}
        className="flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-dashed border-[#c3c5d6] px-3 text-sm font-medium transition-colors hover:border-accent hover:bg-surface hover:text-accent"
      >
        <UserRoundPlus size={17} strokeWidth={1.9} aria-hidden className="text-accent" /> Colocar cliente
        <span className="ml-auto text-[13px] font-normal text-muted">opcional</span>
      </button>
    );
  }
  return (
    <div className="rise flex items-center rounded-xl border border-line bg-surface">
      <button type="button" onClick={onOpen} aria-label={`Trocar o cliente ${name || document}`} className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2.5 text-left -outline-offset-2 hover:bg-subtle">
        <Face name={name} />
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-sm font-medium">{name || document}</span>
          <span className="block truncate text-xs text-muted">{[name && document, !customerId && "só neste pedido"].filter(Boolean).join(" · ") || "Cliente cadastrado"}</span>
        </span>
      </button>
      <button type="button" aria-label="Tirar o cliente" onClick={() => onChange(nobody)} className="mr-1 grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-ink md:size-9"><X size={16} aria-hidden /></button>
    </div>
  );
}

type SheetProps = {
  open: boolean; chosen?: string | null; onChoose: (customer: OrderCustomer) => void; onClose: () => void;
  /** The register is not on the device, so only a name and a document for this order. */
  offline?: boolean;
};

/** Slides over the order, or over the whole screen of a phone. What is inside starts again each time it opens. */
export function CustomerSheet({ turn, ...props }: SheetProps & { turn: number }) {
  const { open, onClose } = props;
  return (
    <div
      role="dialog" aria-label="Cliente do pedido" inert={!open}
      onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}
      className={`absolute inset-0 z-10 flex flex-col bg-surface duration-[220ms] ease-out max-lg:fixed max-lg:z-40 ${open ? "transition-transform" : "invisible translate-y-full transition-[transform,visibility]"}`}
    >
      {turn > 0 && <SheetBody key={turn} {...props} />}
    </div>
  );
}

function SheetBody({ chosen, offline, onChoose, onClose }: SheetProps) {
  const [query, setQuery] = useState("");
  /** Filled with what was typed in the search. */
  const [form, setForm] = useState<CustomerStart | null>(offline ? {} : null);
  const box = useRef<HTMLDivElement>(null);
  // It is still outside when it gets the focus, and the browser would scroll the order to reach it.
  useEffect(() => box.current?.querySelector("input")?.focus({ preventScroll: true }), [form]);

  return (
    <div ref={box} className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-14 shrink-0 items-center gap-1 px-4 pt-1">
        {form && !offline && <button type="button" aria-label="Voltar para a busca" onClick={() => setForm(null)} className="-ml-2 grid size-9 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-ink"><ChevronLeft size={20} aria-hidden /></button>}
        <h2 className="section-title flex-1">{form && !offline ? "Novo cliente" : "Cliente"}</h2>
        <button type="button" aria-label="Fechar" onClick={onClose} className="-mr-2 grid size-10 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-ink"><X size={18} aria-hidden /></button>
      </div>
      {form ? <CustomerForm start={form} offline={offline} onChoose={onChoose} /> : <CustomerSearch query={query} onQuery={setQuery} chosen={chosen} onChoose={onChoose} onNew={setForm} />}
    </div>
  );
}

type SearchProps = {
  query: string; onQuery: (query: string) => void; chosen?: string | null;
  onChoose: (customer: OrderCustomer) => void; onNew: (start: CustomerStart) => void;
};

function CustomerSearch({ query, onQuery, chosen, onChoose, onNew }: SearchProps) {
  const text = query.trim();
  const [found, setFound] = useState<{ text: string; rows: CustomerRow[] | null } | null>(null);
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const loading = found?.text !== text;
  const rows = found?.rows ?? [];

  useEffect(() => {
    let current = true;
    const timer = setTimeout(async () => {
      const next = await findCustomers(createClient(), text);
      if (!current) return;
      setFound({ text, rows: next });
      setActive(0);
    }, text ? 150 : 0);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [text]);

  const pick = ({ id, name, document }: CustomerRow) => onChoose({ customerId: id, customerName: name, customerDocument: document ? formatDocument(document) : "" });
  function move(index: number) {
    setActive(index);
    list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }
  function onKeyDown(event: KeyboardEvent) {
    // Enter must not pick a result of the previous search.
    if (event.key === "Enter") { if (!loading && rows[active]) pick(rows[active]); }
    else if (event.key === "ArrowDown") move(Math.min(active + 1, rows.length - 1));
    else if (event.key === "ArrowUp") move(Math.max(active - 1, 0));
    else return;
    event.preventDefault();
  }

  const document = parseDocument(text);
  const isName = /\p{L}/u.test(text) && !document;
  const typed: CustomerStart = document ? { document: formatDocument(document) } : isName ? { name: text } : { phone: text };
  return (
    <>
      <div className="relative shrink-0 px-4 pb-3 pt-1">
        <Search size={16} strokeWidth={1.9} aria-hidden className="absolute left-7 top-1/2 -translate-y-[calc(50%+4px)] text-muted" />
        <input
          type="search" className="field pl-9" autoComplete="off" aria-label="Nome, telefone ou CPF do cliente" placeholder="Nome, telefone ou CPF"
          value={query} onChange={(event) => onQuery(event.target.value)} onKeyDown={onKeyDown}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto border-t border-line px-2 py-2" aria-busy={loading}>
        {rows.length > 0 && (
          <>
            {!found?.text && <p className="px-2.5 pb-1 pt-1.5 text-xs font-medium text-muted">Últimos clientes</p>}
            <ul ref={list} className={`transition-opacity ${loading ? "opacity-60" : ""}`}>
              {rows.map((row, index) => (
                <li key={row.id}>
                  <button
                    type="button" onClick={() => pick(row)} aria-current={row.id === chosen ? "true" : undefined}
                    className={`flex min-h-13 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left -outline-offset-2 transition-colors ${text && index === active ? "bg-accent-soft" : "hover:bg-subtle"}`}
                  >
                    <Face name={row.name} />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate text-sm font-medium">{row.name}</span>
                      <span className="block truncate text-xs text-muted">{[row.phone && formatPhone(row.phone), row.document && formatDocument(row.document)].filter(Boolean).join(" · ") || "Sem telefone nem CPF"}</span>
                    </span>
                    {row.id === chosen && <Check size={16} aria-hidden className="text-accent" />}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {rows.length === 0 && (
          <p className="px-4 py-10 text-center text-sm text-muted">
            {!found ? "Buscando…" : !found.rows ? "A busca falhou. Confira a internet." : found.text ? "Nenhum cliente encontrado." : "Os clientes cadastrados aparecem aqui."}
          </p>
        )}
      </div>
      <div className="grid shrink-0 gap-1 border-t border-line bg-canvas p-3 max-lg:pb-[calc(12px+env(safe-area-inset-bottom))]">
        <button type="button" className={`btn w-full ${text && !loading && rows.length === 0 ? "btn-primary" : "btn-quiet"}`} onClick={() => onNew(text ? typed : {})}>
          <UserRoundPlus size={17} aria-hidden /> <span className="truncate">{isName ? `Cadastrar “${text}”` : "Cadastrar novo cliente"}</span>
        </button>
        {(isName || document) && (
          <button
            type="button" onClick={() => onChoose({ ...nobody, customerName: typed.name ?? "", customerDocument: typed.document ?? "" })}
            className="flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-lg px-3 text-[13px] font-medium text-muted hover:text-ink md:min-h-9"
          >
            <span className="truncate">Usar {typed.name ? `“${typed.name}”` : typed.document} só neste pedido</span> <ChevronRight size={14} aria-hidden className="shrink-0" />
          </button>
        )}
      </div>
    </>
  );
}

function CustomerForm({ start, offline, onChoose }: { start: CustomerStart; offline?: boolean; onChoose: (customer: OrderCustomer) => void }) {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setMessage("");
    if (offline) {
      const typed = String(data.get("document")).trim();
      const document = typed ? parseDocument(typed) : "";
      if (document === null) return setMessage("O CPF ou CNPJ não confere. Corrija ou deixe em branco.");
      return onChoose({ ...nobody, customerName: String(data.get("name")).trim(), customerDocument: formatDocument(document) });
    }
    startTransition(async () => {
      try {
        const { ok, message, customer } = await saveCustomer(null, data);
        if (!ok || !customer) return setMessage(message);
        toast("Cliente cadastrado.");
        onChoose({ customerId: customer.id, customerName: customer.name, customerDocument: customer.document ? formatDocument(customer.document) : "" });
      } catch {
        setMessage("Sem conexão. Confira a internet e tente de novo.");
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto border-t border-line p-4">
        <CustomerFields start={start} short={offline} />
        <p role="alert" className="text-sm font-medium text-danger empty:hidden">{message}</p>
      </div>
      <div className="shrink-0 border-t border-line bg-canvas p-3 max-lg:pb-[calc(12px+env(safe-area-inset-bottom))]">
        <button type="submit" className="btn btn-primary w-full" disabled={pending}>{offline ? "Usar neste pedido" : pending ? "Salvando…" : "Cadastrar e usar no pedido"}</button>
      </div>
    </form>
  );
}
