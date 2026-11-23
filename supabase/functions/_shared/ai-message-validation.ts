export function hasOnlyUserAssistantRoles(value: unknown): boolean {
  return Array.isArray(value) && value.length > 0 && value.every((message) =>
    typeof message === "object" && message !== null &&
    ((message as { role?: unknown }).role === "user" ||
      (message as { role?: unknown }).role === "assistant")
  );
}