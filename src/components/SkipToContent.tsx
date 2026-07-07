/**
 * Accessible "skip to content" link. Hidden until keyboard focus, then jumps
 * screen-reader and keyboard users past the header nav to <main id="main">.
 */
const SkipToContent = () => (
  <a
    href="#main"
    className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring"
  >
    Skip to main content
  </a>
);

export default SkipToContent;
