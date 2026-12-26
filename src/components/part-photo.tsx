"use client";

import { Camera, Package, Trash2 } from "lucide-react";
import { useState } from "react";
import { setPartPhoto } from "@/app/(app)/pecas/actions";
import { dropPhoto, photoUrl, sendPhoto } from "@/lib/photos";
import { toast } from "./toaster";

/** The part's photo, or a quiet mark when there is none. The box around it sets the size. */
export function PartPhoto({ photo, name, small }: { photo: string | null; name: string; small?: boolean }) {
  if (!photo) return <span aria-hidden className="grid size-full place-items-center bg-subtle text-[#a9abc0]"><Package className="h-2/5 max-h-10 w-2/5 max-w-10" strokeWidth={1.5} /></span>;
  // eslint-disable-next-line @next/next/no-img-element -- already sent in the right size
  return <img src={photoUrl(photo, small)} alt={small ? "" : `Foto de ${name}`} loading="lazy" decoding="async" className={`size-full bg-white ${small ? "object-cover" : "object-contain"}`} />;
}

type Props = {
  photo: string | null; name: string;
  /** Without it the part does not exist yet, and the photo goes with the form. */
  part?: string;
  onChange?: (photo: string | null) => void;
};

/** Shows the photo and lets staff take, change or erase it. */
export function PhotoField({ photo: saved, name, part, onChange }: Props) {
  const [photo, setPhoto] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function change(file: File | null) {
    setBusy(true);
    setProblem("");
    try {
      const sent = file ? await sendPhoto(file) : { photo: null };
      if ("problem" in sent) return setProblem(sent.problem);
      if (part) {
        const result = await setPartPhoto(part, sent.photo);
        if (result) {
          if (sent.photo) dropPhoto(sent.photo);
          return setProblem(result.message);
        }
        toast(sent.photo ? "Foto salva." : "Foto apagada.");
      }
      if (photo) dropPhoto(photo);
      setPhoto(sent.photo);
      onChange?.(sent.photo);
    } catch {
      setProblem("Sem conexão. Confira a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {!part && <input type="hidden" name="photo" value={photo ?? ""} />}
      <label
        className={`relative grid aspect-[4/3] cursor-pointer place-items-center overflow-hidden rounded-xl border transition-colors has-disabled:cursor-default has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${
          photo ? "border-line" : "border-2 border-dashed border-[#cfd1df] bg-subtle hover:border-accent"
        } ${busy ? "animate-pulse" : ""}`}
      >
        {photo ? <PartPhoto photo={photo} name={name} /> : (
          <span className="grid justify-items-center gap-1 px-4 text-center">
            <span aria-hidden className="mb-1 grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent"><Camera size={22} strokeWidth={1.8} /></span>
            <span className="font-semibold">{busy ? "Enviando a foto…" : "Colocar foto"}</span>
            {!busy && <span className="text-sm text-muted">Tire na hora pelo celular ou escolha uma pronta.</span>}
          </span>
        )}
        {photo && (
          <span className="absolute bottom-2.5 left-2.5 flex h-9 items-center gap-2 rounded-lg bg-surface/95 px-3 text-sm font-semibold shadow-sm">
            <Camera size={16} aria-hidden /> {busy ? "Enviando…" : "Trocar foto"}
          </span>
        )}
        {/* Emptied after each choice, so the same file can be sent again. */}
        <input
          type="file" accept="image/*" disabled={busy} aria-label={photo ? "Trocar foto" : "Colocar foto"} className="absolute inset-0 cursor-pointer opacity-0"
          onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) change(file); }}
        />
      </label>
      {photo && (
        <button type="button" disabled={busy} onClick={() => change(null)} className="mt-1.5 flex min-h-10 items-center gap-2 text-sm font-medium text-muted hover:text-danger">
          <Trash2 size={15} aria-hidden /> Apagar foto
        </button>
      )}
      {problem && <p role="alert" className="mt-2 text-sm font-medium text-danger">{problem}</p>}
    </div>
  );
}
