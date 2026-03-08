import { LucideIcon } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

interface ComingSoonToolProps {
  title: string;
  description: string;
  icon: LucideIcon;
  colorClass: string;
}

const ComingSoonTool = ({ title, description, icon, colorClass }: ComingSoonToolProps) => {
  return (
    <ToolPageLayout title={title} description={description} icon={icon} colorClass={colorClass}>
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <p className="text-lg text-muted-foreground">This tool is coming soon!</p>
        <Link to="/">
          <Button variant="outline">Back to all tools</Button>
        </Link>
      </div>
    </ToolPageLayout>
  );
};

export default ComingSoonTool;
