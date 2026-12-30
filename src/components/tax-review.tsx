"use client";

import { Download, Shapes, Tag } from "lucide-react";
import { useState, useTransition } from "react";
import { importNcm, setNcm } from "@/app/(app)/impostos/actions";
import { formatQuantity, partName } from "@/lib/format";
import { formatNcm, readSheet, taxState, type TaxStatus } from "@/lib/taxes";
import { FileDrop } from "./file-drop";
import { toast } from "./toaster";
import { Badge, Cell, Code, Notice, Row, Sub, Table } from "./ui";

type Part = { id: string; code: string; name: string; group: string | null; ncm: string | null; status: TaxStatus };
const BATCH = 300;

/** Choose the parts, then give all of them the same NCM or confirm the one each has. */
export function TaxReview({ parts, accountant }: { parts: Part[]; accountant: boolean }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [ncm, setValue] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  // Saved parts leave the list, so only the ones still here count.
  const selected = parts.filter((p) => chosen.includes(p.id));
  const canConfirm = selected.length > 0 && selected.every((p) => p.ncm);

  function toggle(id: string) {
    setMessage("");
    setChosen((list) => (list.includes(id) ? list.filter((other) => other !== id) : [...list, id]));
  }

  function save(value: string) {
    setMessage("");
    startTransition(async () => {
      try {
        const result = await setNcm(selected.map((p) => p.id), value, reviewed);
        if (!result?.ok) return setMessage(result?.message ?? "");
        toast(result.message ?? "NCM salvo.");
        setChosen([]);
        setValue("");
      } catch {
        setMessage("Sem conexão. Confira a internet e tente de novo.");
      }
    });
  }

  return (
    <>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-line px-4 text-sm font-medium lg:text-[13px]">
        <input
          type="checkbox" className="size-5 accent-accent lg:size-4" checked={selected.length === parts.length}
          onChange={(e) => { setMessage(""); setChosen(e.target.checked ? parts.map((p) => p.id) : []); }}
        />
        Marcar todas desta página
      </label>
      <Table columns={[{ label: "Código / Peça" }, { label: "Grupo", width: "w-60", wide: true, icon: Shapes }, { label: "NCM", width: "w-28", icon: Tag }, { label: "Situação", width: "w-56", wide: true }]}>
        {parts.map((part) => {
          const state = taxState(part.ncm, part.status);
          return (
            <Row key={part.id}>
              <Cell>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 lg:min-h-7">
                  <input type="checkbox" className="size-5 shrink-0 accent-accent lg:size-4" checked={chosen.includes(part.id)} onChange={() => toggle(part.id)} />
                  <span className="hidden shrink-0 lg:flex"><Code>{part.code}</Code></span>
                  <span className="min-w-0"><span className="font-medium">{partName(part.name)}</span><Sub phone>{part.code}</Sub></span>
                </label>
                <Sub phone><Badge tone={state.tone}>{state.label}</Badge></Sub>
              </Cell>
              <Cell wide>{part.group ? partName(part.group) : "—"}</Cell>
              <Cell>{part.ncm ? formatNcm(part.ncm) : <span className="text-muted">Falta</span>}</Cell>
              <Cell wide><Badge tone={state.tone}>{state.label}</Badge></Cell>
            </Row>
          );
        })}
      </Table>

      {/* Sits above the phone menu, and stays in sight in a long list. */}
      {selected.length > 0 && (
        <form
          className="sticky bottom-[calc(60px+env(safe-area-inset-bottom))] z-[5] flex flex-wrap items-center gap-3 border-t border-accent bg-accent-soft px-4 py-3 md:bottom-0"
          onSubmit={(event) => { event.preventDefault(); save(ncm); }}
        >
          <p className="w-full font-semibold text-accent-strong md:mr-auto md:w-auto">{selected.length === 1 ? "1 peça marcada" : `${selected.length} peças marcadas`}</p>
          {!accountant && (
            <label className="flex min-h-11 items-center gap-2 text-sm font-medium max-md:order-last md:min-h-9">
              <input type="checkbox" className="size-5 accent-accent" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} />
              O contador confirmou
            </label>
          )}
          {canConfirm && !ncm.trim() && (
            <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => save("")}>O NCM atual está certo</button>
          )}
          <input
            className="field w-36" inputMode="numeric" autoComplete="off" aria-label="NCM" placeholder="8 números" maxLength={10}
            value={ncm} onChange={(e) => setValue(e.target.value)}
          />
          <button className="btn btn-primary" disabled={pending || !ncm.trim()}>{pending ? "Salvando…" : "Salvar NCM"}</button>
          <p role="alert" className="w-full text-sm font-medium text-danger empty:hidden">{message}</p>
        </form>
      )}
    </>
  );
}

/** The list goes to accounting as a file and comes back filled in. */
export function TaxSheet() {
  const [message, setMessage] = useState<{ ok: boolean; message: string } | null>(null);
  const [refused, setRefused] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  function open(file: File) {
    setMessage(null);
    setRefused([]);
    startTransition(async () => {
      let rows;
      try {
        rows = readSheet(await file.arrayBuffer());
      } catch {
        return setMessage({ ok: false, message: "Não é a planilha baixada aqui. Se ela foi salva no Excel, salve de novo no formato CSV." });
      }
      if (!rows.length) return setMessage({ ok: false, message: "A coluna NCM certo está vazia. É nela que o contador escreve." });
      const left: string[] = [];
      let saved = 0;
      try {
        for (let at = 0; at < rows.length; at += BATCH) {
          const result = await importNcm(rows.slice(at, at + BATCH));
          if ("problem" in result) return setMessage({ ok: false, message: `${result.problem} ${formatQuantity(saved)} peças já foram salvas.` });
          saved += result.saved;
          left.push(...result.refused);
        }
        setRefused(left);
        setMessage({ ok: !left.length, message: `${formatQuantity(saved)} ${saved === 1 ? "peça salva como conferida" : "peças salvas como conferidas"}.${left.length ? ` ${left.length === 1 ? "1 não entrou" : `${formatQuantity(left.length)} não entraram`}:` : ""}` });
      } catch {
        setMessage({ ok: false, message: `Sem conexão. ${formatQuantity(saved)} peças já foram salvas. Envie a planilha de novo: nada fica repetido.` });
      }
    });
  }

  return (
    <div className="grid gap-6">
      <section className="grid justify-items-start gap-3">
        <h3 className="font-semibold">1. Mande para o contador</h3>
        <p className="text-muted">Ele preenche só a última coluna, <strong className="text-ink">NCM certo</strong>, no Excel, e salva em CSV.</p>
        <a className="btn btn-quiet" href="/impostos/planilha" download><Download size={18} aria-hidden /> Baixar planilha</a>
      </section>
      <section className="grid gap-3">
        <h3 className="font-semibold">2. Traga ela de volta</h3>
        <FileDrop label="Planilha preenchida" hint="Só entra o que foi preenchido. O resto continua igual." accept=".csv,text/csv" disabled={pending} onFile={open} />
      </section>
      <div role="status" className="empty:hidden">
        {pending && <p className="text-muted">Lendo a planilha…</p>}
        {message && <Notice tone={message.ok ? "success" : "danger"}>{message.message}</Notice>}
        {refused.length > 0 && (
          <>
            <ul className="mt-3 max-h-48 overflow-y-auto text-sm">{refused.map((name, i) => <li key={i}>{name}</li>)}</ul>
            <p className="mt-2 text-sm text-muted">Confira se o NCM tem 8 números e se o nome e o código não foram mudados na planilha.</p>
          </>
        )}
      </div>
    </div>
  );
}
