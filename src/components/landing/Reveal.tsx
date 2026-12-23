import { ReactNode } from "react";

// Content stays readable immediately. No scroll-triggered hiding or decoration.
const Reveal = ({ children }: { children: ReactNode; delay?: number }) => <>{children}</>;
export default Reveal;
