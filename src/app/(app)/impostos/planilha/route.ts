import { getSession } from "@/lib/session";
import { today } from "@/lib/sales";
import { taxState, writeSheet } from "@/lib/taxes";
import { taxQuery } from "../query";

const BATCH = 1000;

/** Everything still waiting for accounting, in a file that opens in Excel. */
export async function GET() {
  const session = await getSession();
  if (session.profile.role === "employee") return new Response(null, { status: 403 });
  const rows: Parameters<typeof writeSheet>[0] = [];
  for (const filter of ["falta", "duvida", "contador"]) {
    for (let at = 0; ; at += BATCH) {
      const { data, error } = await taxQuery(session, filter, "").range(at, at + BATCH - 1);
      if (error) throw error;
      rows.push(...data.map(({ code, name, group_name, part_taxes: tax }) => ({
        code, name, group: group_name ?? "", ncm: tax!.ncm ?? "", state: taxState(tax!.ncm, tax!.status).label,
      })));
      if (data.length < BATCH) break;
    }
  }
  return new Response(writeSheet(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ncm-para-o-contador-${today()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
