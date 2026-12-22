"use client";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className="card px-6 py-14 text-center">
      <p className="text-lg font-semibold">Esta tela não carregou</p>
      <p className="mx-auto mb-6 mt-1.5 max-w-[46ch] text-muted">
        Confira a internet e tente de novo. Nada do que já estava salvo foi perdido.
      </p>
      <button className="btn btn-primary" onClick={retry}>Tentar de novo</button>
    </div>
  );
}
