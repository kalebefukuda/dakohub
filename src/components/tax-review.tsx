"use client";

import { Download } from "lucide-react";
import { useState, useTransition } from "react";
import { importNcm, setNcm } from "@/app/(app)/impostos/actions";
import { formatQuantity } from "@/lib/format";
import { formatNcm, readSheet, taxState, type TaxStatus } from "@/lib/taxes";
import { Badge, Cell, Field, Row, Sub, Table } from "./ui";

type Part = { id: string; code: string; name: string; group: string | null; ncm: string | null; status: TaxStatus };
const BATCH = 300;

/** Choose the parts, then give all of them the same NCM or confirm the one each has. */
export function TaxReview({ parts, accountant }: { parts: Part[]; accountant: boolean }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [ncm, setValue] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();
  // Saved parts leave the list, so only the ones still here count.
  const selected = parts.filter((p) => chosen.includes(p.id));
  const canConfirm = selected.length > 0 && selected.every((p) => p.ncm);

  function toggle(id: string) {
    setMessage(null);
    setChosen((list) => (list.includes(id) ? list.filter((other) => other !== id) : [...list, id]));
  }

  function save(value: string) {
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await setNcm(selected.map((p) => p.id), value, reviewed);
        setMessage(result);
        if (result?.ok) {
          setChosen([]);
          setValue("");
        }
      } catch {
        setMessage({ ok: false, message: "Sem conexão. Confira a internet e tente de novo." });
      }
    });
  }

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-x-5">
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input
            type="checkbox" className="size-5 accent-accent" checked={selected.length === parts.length}
            onChange={(e) => { setMessage(null); setChosen(e.target.checked ? parts.map((p) => p.id) : []); }}
          />
          Marcar todas desta página
        </label>
      </div>
      <Table columns={[{ label: "Peça" }, { label: "Grupo", width: "w-48", wide: true }, { label: "NCM", width: "w-28" }, { label: "Situação", width: "w-56", wide: true }]}>
        {parts.map((part) => {
          const state = taxState(part.ncm, part.status);
          return (
            <Row key={part.id}>
              <Cell>
                <label className="flex min-h-11 cursor-pointer items-center gap-3">
                  <input type="checkbox" className="size-5 shrink-0 accent-accent" checked={chosen.includes(part.id)} onChange={() => toggle(part.id)} />
                  <span className="min-w-0"><span className="font-medium">{part.name}</span><Sub>{part.code}</Sub></span>
                </label>
                <Sub phone><Badge tone={state.tone}>{state.label}</Badge></Sub>
              </Cell>
              <Cell wide muted>{part.group}</Cell>
              <Cell>{part.ncm ? formatNcm(part.ncm) : <span className="text-muted">Falta</span>}</Cell>
              <Cell wide><Badge tone={state.tone}>{state.label}</Badge></Cell>
            </Row>
          );
        })}
      </Table>

      {/* Sits above the phone menu, and stays in sight in a long list. */}
      <div className="sticky bottom-[calc(76px+env(safe-area-inset-bottom))] z-10 mt-4 md:bottom-4">
        {selected.length > 0 && (
          <form
            className="card grid gap-3 p-4 shadow-lg"
            onSubmit={(event) => { event.preventDefault(); save(ncm); }}
          >
            <p className="font-semibold">{selected.length === 1 ? "1 peça marcada" : `${selected.length} peças marcadas`}</p>
            <div className="flex flex-wrap items-center gap-3">
              <input
                className="field w-36" inputMode="numeric" autoComplete="off" aria-label="NCM" placeholder="8 números" maxLength={10}
                value={ncm} onChange={(e) => setValue(e.target.value)}
              />
              <button className="btn btn-primary" disabled={pending || !ncm.trim()}>{pending ? "Salvando…" : "Salvar NCM"}</button>
              {canConfirm && !ncm.trim() && (
                <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => save("")}>O NCM atual está certo</button>
              )}
              {!accountant && (
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" className="size-5 accent-accent" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} />
                  O contador confirmou
                </label>
              )}
            </div>
          </form>
        )}
        <p role="status" className={`card mt-2 px-4 py-3 text-sm font-medium empty:hidden ${message?.ok ? "text-success" : "text-danger"}`}>{message?.message}</p>
      </div>
    </>
  );
}

/** The list goes to accounting as a file and comes back filled in. */
export function TaxSheet() {
  const [message, setMessage] = useState<{ ok: boolean; message: string } | null>(null);
  const [refused, setRefused] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  function open(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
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
        setMessage({ ok: !left.length, message: `${formatQuantity(saved)} ${saved === 1 ? "peça salva" : "peças salvas"} como conferidas.${left.length ? ` ${left.length === 1 ? "1 não entrou" : `${formatQuantity(left.length)} não entraram`}:` : ""}` });
      } catch {
        setMessage({ ok: false, message: `Sem conexão. ${formatQuantity(saved)} peças já foram salvas. Envie a planilha de novo: nada fica repetido.` });
      } finally {
        input.value = "";
      }
    });
  }

  return (
    <details className="card mb-6">
      <summary className="flex min-h-14 cursor-pointer items-center px-5 font-semibold">Fazer por planilha, com o contador</summary>
      <div className="grid gap-6 border-t border-line p-5 md:grid-cols-2">
        <div className="grid content-start justify-items-start gap-3">
          <p><strong>1.</strong> Baixe a planilha e mande para o contador. Ele preenche só a última coluna, <strong>NCM certo</strong>, no Excel, e salva em CSV.</p>
          <a className="btn btn-quiet" href="/impostos/planilha" download><Download size={18} aria-hidden /> Baixar planilha</a>
        </div>
        <Field label="2. Traga a planilha preenchida" hint="Só entra o que foi preenchido. O resto continua igual.">
          <input className="field py-2.5" type="file" accept=".csv,text/csv" disabled={pending} onChange={(e) => open(e.target)} />
        </Field>
        <div role="status" className="empty:hidden md:col-span-2">
          {pending && <p className="text-muted">Lendo a planilha…</p>}
          {message && <p className={message.ok ? "text-success" : "text-danger"}>{message.message}</p>}
          {refused.length > 0 && (
            <>
              <ul className="mt-2 max-h-48 overflow-y-auto text-sm">{refused.map((name, i) => <li key={i}>{name}</li>)}</ul>
              <p className="mt-2 text-sm text-muted">Confira se o NCM tem 8 números e se o nome e o código não foram mudados na planilha.</p>
            </>
          )}
        </div>
      </div>
    </details>
  );
}
