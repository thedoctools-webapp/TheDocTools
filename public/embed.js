/* DocTools Embed Widget v1
 * Usage:
 *   <script src="https://thedoctools.lovable.app/embed.js"
 *           data-tool="merge-pdf"
 *           data-theme="dark"
 *           data-height="640"></script>
 */
(function () {
  var current = document.currentScript;
  if (!current) return;
  var tool = current.getAttribute("data-tool") || "merge-pdf";
  var theme = current.getAttribute("data-theme") || "dark";
  var height = current.getAttribute("data-height") || "640";
  var origin = new URL(current.src).origin;

  var iframe = document.createElement("iframe");
  iframe.src = origin + "/" + encodeURIComponent(tool) + "?embed=1&theme=" + encodeURIComponent(theme);
  iframe.title = "DocTools: " + tool;
  iframe.loading = "lazy";
  iframe.style.cssText =
    "width:100%;height:" + parseInt(height, 10) + "px;border:0;border-radius:12px;background:transparent;";
  iframe.setAttribute("allow", "clipboard-write; fullscreen");
  iframe.setAttribute("referrerpolicy", "no-referrer-when-downgrade");
  current.parentNode.insertBefore(iframe, current);
})();
