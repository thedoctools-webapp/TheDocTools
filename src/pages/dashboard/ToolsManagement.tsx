import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Wrench } from "lucide-react";
import { useState } from "react";

const tools = [
  { name: "Merge PDF", category: "Organize", usage: 1240, errors: 3, status: true },
  { name: "Split PDF", category: "Organize", usage: 890, errors: 1, status: true },
  { name: "Compress PDF", category: "Optimize", usage: 1560, errors: 0, status: true },
  { name: "PDF to Word", category: "Convert", usage: 2100, errors: 5, status: true },
  { name: "OCR PDF", category: "Edit", usage: 670, errors: 12, status: true },
  { name: "Remove Background", category: "Image", usage: 430, errors: 2, status: true },
  { name: "Sign PDF", category: "Security", usage: 310, errors: 0, status: true },
  { name: "Protect PDF", category: "Security", usage: 220, errors: 1, status: false },
];

const ToolsManagement = () => {
  const [toolState, setToolState] = useState(tools);

  const toggleTool = (index: number) => {
    setToolState((prev) =>
      prev.map((t, i) => (i === index ? { ...t, status: !t.status } : t))
    );
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Tools Management</h1>
          <p className="text-muted-foreground">Enable/disable tools and monitor performance</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wrench className="h-4 w-4" /> All Tools
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tool</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Usage</TableHead>
                  <TableHead>Errors</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Enabled</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {toolState.map((tool, i) => (
                  <TableRow key={tool.name}>
                    <TableCell className="font-medium">{tool.name}</TableCell>
                    <TableCell><Badge variant="outline">{tool.category}</Badge></TableCell>
                    <TableCell>{tool.usage.toLocaleString()}</TableCell>
                    <TableCell>
                      <span className={tool.errors > 5 ? "text-destructive font-medium" : "text-muted-foreground"}>
                        {tool.errors}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={tool.status ? "default" : "secondary"}>
                        {tool.status ? "Active" : "Disabled"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Switch checked={tool.status} onCheckedChange={() => toggleTool(i)} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default ToolsManagement;
