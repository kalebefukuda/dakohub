"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { STORE_COOKIE } from "@/lib/session";

/** Only changes what is on screen. The database still checks every store on its own. */
export async function chooseStore(id: number) {
  (await cookies()).set(STORE_COOKIE, String(id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath("/", "layout");
}
