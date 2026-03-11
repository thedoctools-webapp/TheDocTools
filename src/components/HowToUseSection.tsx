interface HowToUseSectionProps {
  steps?: string[];
}

const HowToUseSection = ({ steps }: HowToUseSectionProps) => {
  const defaultSteps = [
    "Upload your file using drag and drop or click to browse",
    "Configure any processing options if available",
    "Click the process button to start",
    "Download your result when processing is complete",
  ];
  const items = steps || defaultSteps;

  return (
    <div className="mt-12 border-t pt-10">
      <h2 className="font-display text-xl font-bold text-foreground mb-4">How to Use</h2>
      <ol className="space-y-3">
        {items.map((step, i) => (
          <li key={i} className="flex items-start gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{i + 1}</span>
            <span className="text-sm text-muted-foreground pt-0.5">{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};

export default HowToUseSection;
