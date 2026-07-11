import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Files, Upload, Download, Trash2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

const FilesManagement = () => {
  const { user } = useAuth();

  const { data: files = [] } = useQuery({
    queryKey: ["user-files", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_files" as any)
        .select("*")
        .order("created_at", { ascending: false });
      return data || [];
    },
    enabled: !!user?.id,
  });

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Files Management</h1>
            <p className="text-muted-foreground">View and manage your processed files</p>
          </div>
          <Button className="gap-2">
            <Upload className="h-4 w-4" /> Upload File
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Files className="h-4 w-4" /> Your Files
            </CardTitle>
          </CardHeader>
          <CardContent>
            {files.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Files className="h-12 w-12 text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground">No files yet. Process a document to get started.</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>File Name</TableHead>
                    <TableHead>Tool Used</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {files.map((file: any) => (
                    <TableRow key={file.id}>
                      <TableCell className="font-medium">{file.file_name}</TableCell>
                      <TableCell>{file.tool_used || "-"}</TableCell>
                      <TableCell>{(file.file_size / 1024).toFixed(1)} KB</TableCell>
                      <TableCell>
                        <Badge variant={file.status === "completed" ? "default" : "secondary"}>
                          {file.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{new Date(file.created_at).toLocaleDateString()}</TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="ghost" size="icon" aria-label="Download file"><Download className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" aria-label="Delete file"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default FilesManagement;
