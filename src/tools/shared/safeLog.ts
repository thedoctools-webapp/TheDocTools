// What a tool may hand to the app's error reporter, which stores reports on the backend: the place in the code
// where something failed, never the error's own words or any data, because those can quote a file name or a
// piece of the document.
export function safeError(e: unknown): Error | undefined {
  if (!(e instanceof Error)) return undefined;
  const frames = (e.stack ?? "").split("\n").filter((line) => /^\s+at\s/.test(line) || /@.*:\d+:\d+$/.test(line));
  const safe = new Error(e.name);
  safe.name = e.name;
  safe.stack = [e.name, ...frames].join("\n");
  return safe;
}
