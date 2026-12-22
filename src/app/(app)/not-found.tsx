import Link from "next/link";
import { Empty } from "@/components/ui";

export default function NotFound() {
  return (
    <>
      <Empty title="Não encontramos esta página">Ela pode ter sido apagada ou o endereço está errado.</Empty>
      <Link className="btn btn-quiet mt-5" href="/pecas">Ir para Peças</Link>
    </>
  );
}
