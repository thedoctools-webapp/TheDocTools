// Phase 4 | Users & roles. Server-side search and pagination; role changes and
// suspensions go through audited database functions.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { PageHeading, EmptyState } from "../dashUi";

type AppRole = Database["public"]["Enums"]["app_role"];

const ROLES: AppRole[] = [
  "admin",
  "content_editor",
  "seo_specialist",
  "support",
  "growth_marketing",
  "developer_partner",
  "subscriber_free",
  "subscriber_pro",
  "subscriber_team",
];

const PAGE = 25;

const AdminUsers = () => {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const qc = useQueryClient();

  const key = ["admin-users", search, page];
  const { data, isLoading } = useQuery({
    queryKey: key,
    queryFn: async () => {
      let q = supabase
        .from("profiles")
        .select("id, email, full_name, created_at, last_login_at, suspended_at, plan_id", {
          count: "exact",
        })
        .order("created_at", { ascending: false })
        .range(page * PAGE, page * PAGE + PAGE - 1);
      if (search.trim()) q = q.ilike("email", `%${search.trim()}%`);
      const { data: rows, count } = await q;
      const ids = (rows ?? []).map((r) => r.id);
      const { data: roleRows } = ids.length
        ? await supabase.from("user_roles").select("user_id, role").in("user_id", ids)
        : { data: [] };
      const byUser = new Map<string, string[]>();
      (roleRows ?? []).forEach((r) => {
        byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), String(r.role)]);
      });
      return {
        rows: (rows ?? []).map((r) => ({ ...r, roles: byUser.get(r.id) ?? [] })),
        total: count ?? 0,
      };
    },
  });

  const setRole = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: AppRole }) => {
      const { error } = await supabase.rpc("admin_set_user_role", {
        _user_id: userId,
        _role: role,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Role updated and recorded in the audit log");
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (e: Error) => toast.error("Could not change the role", { description: e.message }),
  });

  const suspend = useMutation({
    mutationFn: async ({ userId, value }: { userId: string; value: boolean }) => {
      const { error } = await supabase.rpc("admin_set_user_suspended", {
        _user_id: userId,
        _suspended: value,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Account updated");
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (e: Error) => toast.error("Could not update the account", { description: e.message }),
  });

  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <>
      <PageHeading title="Users & roles" description={`${total} accounts`} />

      <Input
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(0);
        }}
        placeholder="Search by email"
        aria-label="Search accounts by email"
        className="mb-4 max-w-sm"
      />

      {isLoading ? null : (data?.rows.length ?? 0) === 0 ? (
        <EmptyState title="No accounts match" />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data!.rows.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="max-w-[16rem] truncate">{u.email}</TableCell>
                  <TableCell>
                    <Select
                      value={u.roles[0] ?? "subscriber_free"}
                      onValueChange={(v) => setRole.mutate({ userId: u.id, role: v as AppRole })}
                    >
                      <SelectTrigger className="w-[11rem]" aria-label={`Role for ${u.email}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLES.map((r) => (
                          <SelectItem key={r} value={r}>
                            {r}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {new Date(u.created_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-xs">
                    {u.suspended_at ? "Suspended" : "Active"}
                  </TableCell>
                  <TableCell className="text-right">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="outline" size="sm">
                          {u.suspended_at ? "Restore" : "Suspend"}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>
                            {u.suspended_at ? "Restore this account?" : "Suspend this account?"}
                          </AlertDialogTitle>
                          <AlertDialogDescription>
                            {u.email} | this action is recorded in the audit log.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() =>
                              suspend.mutate({ userId: u.id, value: !u.suspended_at })
                            }
                          >
                            Confirm
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">
          Page {page + 1} of {pages}
        </span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page + 1 >= pages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </>
  );
};

export default AdminUsers;
