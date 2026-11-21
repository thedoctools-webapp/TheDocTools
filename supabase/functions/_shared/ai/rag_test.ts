import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { canReadKnowledgeCollection } from "./rag.ts";

Deno.test("knowledge collections are limited to global, creator-owned, or platform-admin access", () => {
  const member = { userId: "user-a", isPlatformAdmin: false };
  assertEquals(canReadKnowledgeCollection({ tenant_id: null, created_by: "user-b" }, member), true);
  assertEquals(canReadKnowledgeCollection({ tenant_id: "tenant-a", created_by: "user-a" }, member), true);
  assertEquals(canReadKnowledgeCollection({ tenant_id: "tenant-a", created_by: "user-b" }, member), false);
  assertEquals(canReadKnowledgeCollection(
    { tenant_id: "tenant-a", created_by: "user-b" },
    { userId: "admin-a", isPlatformAdmin: true },
  ), true);
});