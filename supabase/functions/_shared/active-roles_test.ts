import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { rolesWhenActive } from "./active-roles.ts";

Deno.test("a suspended account holds no roles; an active one keeps them", () => {
  const rows = [{ role: "admin" }, { role: "super_admin" }];
  assertEquals(rolesWhenActive(rows, null), rows);
  assertEquals(rolesWhenActive(rows, undefined), rows);
  assertEquals(rolesWhenActive(rows, "2026-12-20T00:00:00Z"), []);
  assertEquals(rolesWhenActive(null, null), []);
});
