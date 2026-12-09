import { Repeat } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { CheckOption } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_PALINDROME_OPTIONS, type PalindromeOptions } from "./engine";

export default function PalindromeCheckerTool() {
  return (
    <TextToolShell<PalindromeOptions>
      config={config}
      icon={Repeat}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_PALINDROME_OPTIONS}
      actionLabel="Check palindrome"
      renderOptions={(options, setOptions) => (
        <div className="flex flex-wrap gap-x-6" role="group" aria-label="What to ignore">
          <CheckOption label="Ignore case" checked={options.ignoreCase} onChange={(ignoreCase) => setOptions({ ...options, ignoreCase })} />
          <CheckOption label="Ignore spaces" checked={options.ignoreSpaces} onChange={(ignoreSpaces) => setOptions({ ...options, ignoreSpaces })} />
          <CheckOption label="Ignore punctuation" checked={options.ignorePunctuation} onChange={(ignorePunctuation) => setOptions({ ...options, ignorePunctuation })} />
        </div>
      )}
      specs={{ input: "Text", output: "Result" }}
    />
  );
}
