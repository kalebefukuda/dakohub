import { expect, test } from "vitest";
import { findShared, isShared, readLogin, sharedAccess, sharedEmail } from "./shared-access";

test("the job and the store say which sign-in it is", () => {
  expect(findShared("vendedor", 1)?.name).toBe("Vendedor Matriz");
  expect(findShared("caixa", 2)?.name).toBe("Caixa Filial");
  expect(findShared("administrador", 2)?.role).toBe("owner");
  expect(findShared("contador", 1)).toBeUndefined();
  expect(findShared("vendedor", 9)).toBeUndefined();
});

test("each sign-in has its own user and address", () => {
  expect(new Set(sharedAccess.map((a) => a.user)).size).toBe(sharedAccess.length);
  expect(new Set(sharedAccess.map(sharedEmail)).size).toBe(sharedAccess.length);
  expect(isShared(sharedAccess[0].user)).toBe(true);
  expect(isShared("00000000-0000-0000-0000-00000000000a")).toBe(false);
});

test("the device remembers the last way in", () => {
  expect(readLogin(undefined)).toEqual({ byEmail: false, job: "vendedor", store: 1 });
  expect(readLogin("caixa-2")).toEqual({ byEmail: false, job: "caixa", store: 2 });
  expect(readLogin("administrador")).toEqual({ byEmail: false, job: "administrador", store: 1 });
  expect(readLogin("email").byEmail).toBe(true);
  expect(readLogin("anything-7")).toEqual({ byEmail: false, job: "vendedor", store: 1 });
});
