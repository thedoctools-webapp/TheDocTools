import { evaluateRegex, type RegexInput, type RegexOutcome } from "../tools/shared/regexRun";

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<RegexInput>) => void) | null;
  postMessage: (message: RegexOutcome) => void;
};

workerScope.onmessage = (event) => {
  workerScope.postMessage(evaluateRegex(event.data));
};
