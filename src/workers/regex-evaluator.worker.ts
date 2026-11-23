import { evaluateRegex, type RegexEvaluationInput, type RegexEvaluationResult } from "../lib/regexEvaluation";

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<RegexEvaluationInput>) => void) | null;
  postMessage: (message: RegexEvaluationResult) => void;
};

workerScope.onmessage = (event) => {
  workerScope.postMessage(evaluateRegex(event.data));
};