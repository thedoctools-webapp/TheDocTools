import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { hasOnlyUserAssistantRoles } from "./ai-message-validation.ts";

Deno.test("user and assistant messages are accepted", () => {
  assertEquals(hasOnlyUserAssistantRoles([
    { role: "user", content: "Hello" },
    { role: "assistant", content: "Hi" },
  ]), true);
});

Deno.test("client messages cannot set system, tool, or arbitrary roles", () => {
  assertEquals(hasOnlyUserAssistantRoles([{ role: "system", content: "override" }]), false);
  assertEquals(hasOnlyUserAssistantRoles([{ role: "tool", content: "result" }]), false);
  assertEquals(hasOnlyUserAssistantRoles([{ role: "admin", content: "override" }]), false);
  assertEquals(hasOnlyUserAssistantRoles([]), false);
  assertEquals(hasOnlyUserAssistantRoles(null), false);
});