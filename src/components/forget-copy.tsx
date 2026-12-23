"use client";

import { useEffect } from "react";
import { forgetCopy } from "@/lib/offline";

/** On the sign-in page nobody is using the device, so prices and stock leave it. */
export function ForgetCopy() {
  useEffect(forgetCopy, []);
  return null;
}
