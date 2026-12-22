"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatQuantity, hasPrice } from "@/lib/format";
import { addTaxes, readParts, type ImportRow } from "@/lib/import/old-system";
import { createClient } from "@/lib/supabase/client";
import { Field } from "./ui";

const BATCH = 300;
type Result = { created: number; updated: number; kept: number };

/** The files are read here in the browser. Only the parts themselves are sent. */
export function ImportParts() {
  const [parts, setParts] = useState<ImportRow[] | null>(null);
  const [csv, setCsv] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [sent, setSent] = useState<number | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const rows = useMemo(() => (parts && csv ? addTaxes(parts, csv) : parts), [parts, csv]);
  const running = sent !== null && !result && !problem;

  async function choose(file: File | undefined, kind: "parts" | "taxes") {
    setProblem("");
    setResult(null);
    setSent(null);
    if (kind === "parts") setParts(null);
    else setCsv(null);
    if (!file) return;
    try {
      if (kind === "parts") setParts(readParts(await file.arrayBuffer()));
      else {
        const text = await file.text();
        addTaxes([], text);
        setCsv(text);
      }
    } catch {
      setProblem(
        kind === "parts"
          ? "Este não parece ser o arquivo de peças. Escolha o ESTOQUE.DBF."
          : "Este não parece ser o arquivo de impostos. Escolha o de-para-ac-infopoint-matriz.csv.",
      );
    }
  }

  async function send() {
    if (!rows) return;
    setProblem("");
    setResult(null);
    const supabase = createClient();
    const sum: Result = { created: 0, updated: 0, kept: 0 };
    for (let at = 0; at < rows.length; at += BATCH) {
      setSent(at);
      const { data, error } = await supabase.rpc("import_parts", { p_rows: rows.slice(at, at + BATCH) });
      if (error) {
        console.error(error);
        setProblem(`Parou depois de ${formatQuantity(at)} peças. Confira a internet e importe de novo: nada fica repetido.`);
        return;
      }
      const batch = data as Result;
      sum.created += batch.created;
      sum.updated += batch.updated;
      sum.kept += batch.kept;
    }
    setResult(sum);
  }

  const summary: [string, number][] = rows
    ? [
        ["Peças no arquivo", rows.length],
        ["Com estoque", rows.filter((r) => r.quantity > 0).length],
        ["Com estoque negativo", rows.filter((r) => r.quantity < 0).length],
        ["Sem preço", rows.filter((r) => !hasPrice(r.price)).length],
        ["Inativas", rows.filter((r) => !r.active).length],
        ["Com NCM de par seguro", rows.filter((r) => r.ncm && !r.tax_doubtful).length],
        ["Com NCM a confirmar", rows.filter((r) => r.ncm && r.tax_doubtful).length],
      ]
    : [];

  return (
    <div className="grid gap-6">
      <div className="card grid gap-6 p-5 md:grid-cols-2 md:p-8">
        <Field label="1. Peças do sistema antigo" hint="Arquivo ESTOQUE.DBF, copiado da pasta do AC.">
          <input className="field py-2.5" type="file" accept=".dbf,.DBF" disabled={running} onChange={(e) => choose(e.target.files?.[0], "parts")} />
        </Field>
        <Field label="2. Dados de imposto (opcional)" hint="Arquivo de-para-ac-infopoint-matriz.csv.">
          <input className="field py-2.5" type="file" accept=".csv" disabled={running} onChange={(e) => choose(e.target.files?.[0], "taxes")} />
        </Field>
      </div>

      {rows && (
        <section className="card p-5 md:p-8">
          <h2 className="mb-4 text-xl font-semibold">Confira antes de importar</h2>
          <dl className="mb-7 divide-y divide-line">
            {summary.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-2.5">
                <dt className="text-muted">{label}</dt>
                <dd className="font-semibold tabular-nums">{formatQuantity(value)}</dd>
              </div>
            ))}
          </dl>
          {!result && (
            <button className="btn btn-primary" onClick={send} disabled={running}>
              {running ? `Importando ${formatQuantity(sent)} de ${formatQuantity(rows.length)}…` : "Importar para a matriz"}
            </button>
          )}
        </section>
      )}
      <div role="status">
        {problem && <p className="rounded-xl bg-danger-soft px-4 py-3 text-danger">{problem}</p>}
        {result && (
          <div className="card p-5 md:p-8">
            <p className="text-lg font-semibold">Importação terminada</p>
            <p className="mb-5 mt-1 text-muted">
              {formatQuantity(result.created)} novas, {formatQuantity(result.updated)} atualizadas
              {result.kept > 0 && ` e ${formatQuantity(result.kept)} mantidas como você editou`}.
            </p>
            <Link className="btn btn-primary" href="/pecas">Ver peças</Link>
          </div>
        )}
      </div>
    </div>
  );
}
