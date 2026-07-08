import { useAnnouncement } from "@/lib/toolAnnouncer";

/**
 * Renders an off-screen polite live region. Any tool can call
 * `announce("Done. output.pdf ready to download")` and screen readers
 * will read it without stealing focus.
 */
const ToolAnnouncer = () => {
  const message = useAnnouncement();
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    >
      {message}
    </div>
  );
};

export default ToolAnnouncer;
