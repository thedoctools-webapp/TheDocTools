import { useState, useRef, useCallback } from "react";
import { cn } from "@/lib/utils";

interface ImageCompareProps {
  originalSrc: string;
  processedSrc: string;
  className?: string;
}

const ImageCompare = ({ originalSrc, processedSrc, className }: ImageCompareProps) => {
  const [position, setPosition] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const updatePosition = useCallback((clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    setPosition(x);
  }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    dragging.current = true;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    updatePosition(e.clientX);
  };
  const onPointerMove = (e: React.PointerEvent) => { if (dragging.current) updatePosition(e.clientX); };
  const onPointerUp = () => { dragging.current = false; };

  return (
    <div
      ref={containerRef}
      className={cn("relative select-none overflow-hidden rounded-xl border border-border cursor-col-resize", className)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      style={{ touchAction: "none" }}
    >
      <img src={processedSrc} alt="Processed image result" className="block w-full h-auto" draggable={false} />
      <div className="absolute inset-0 overflow-hidden" style={{ width: `${position}%` }}>
        <img src={originalSrc} alt="Original source image" className="block h-full object-cover" style={{ width: `${100 / (position / 100)}%`, maxWidth: "none" }} draggable={false} />
      </div>
      <div className="absolute top-0 bottom-0" style={{ left: `${position}%`, transform: "translateX(-50%)" }}>
        <div className="h-full w-0.5 bg-primary" />
        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-primary flex items-center justify-center shadow-lg">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-primary-foreground">
            <path d="M5 3L2 8L5 13M11 3L14 8L11 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
      <div className="absolute top-2 left-2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-background/80 text-foreground">Original</div>
      <div className="absolute top-2 right-2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-background/80 text-foreground">Processed</div>
    </div>
  );
};

export default ImageCompare;
