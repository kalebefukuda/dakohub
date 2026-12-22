export default function Loading() {
  return (
    <div aria-label="Carregando" className="animate-pulse">
      <div className="mb-9 h-9 w-52 rounded-lg bg-line" />
      <div className="mb-4 h-12 rounded-xl bg-line" />
      <div className="card h-96" />
    </div>
  );
}
