import Link from "next/link";
import { Empty, Panel } from "@/components/ui";

export default function NotFound() {
  return (
    <Panel>
      <Empty title="Não encontramos esta página" action={<Link className="btn btn-quiet" href="/pecas">Ir para Peças</Link>}>Ela pode ter sido apagada ou o endereço está errado.</Empty>
    </Panel>
  );
}
