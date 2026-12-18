import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const invokeMock = vi.fn();
const insertMock = vi.fn();
const deleteMock = vi.fn();
const toastMock = vi.fn();

const OWNER = "owner-1";
const rows: Record<string, unknown[]> = {
  workspaces: [{ id: "ws-1", name: "Acme", owner_id: OWNER }],
};
let memberRows: unknown[] = [];
let myMembership: unknown[] = [];

function builder(table: string) {
  let filteredByUser = false;
  const b: Record<string, unknown> = {
    select: () => b,
    eq: (col: string) => {
      if (col === "user_id") filteredByUser = true;
      return b;
    },
    order: () => b,
    maybeSingle: () => Promise.resolve({ data: (rows[table] ?? [])[0] ?? null, error: null }),
    insert: (...a: unknown[]) => {
      insertMock(table, ...a);
      return Promise.resolve({ error: null });
    },
    delete: () => ({
      eq: (_c: string, id: string) => {
        deleteMock(table, id);
        return Promise.resolve({ error: null });
      },
    }),
    then: (ok: (v: unknown) => unknown) =>
      Promise.resolve({
        data: table === "workspace_members" ? (filteredByUser ? myMembership : memberRows) : rows[table] ?? [],
        error: null,
      }).then(ok),
  };
  return b;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => builder(table),
    functions: { invoke: (...args: unknown[]) => invokeMock(...args) },
  },
}));
let currentUser = OWNER;
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: currentUser } }) }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: toastMock }) }));

import Team from "../Team";

const open = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Team />
    </QueryClientProvider>,
  );

describe("team page", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    insertMock.mockReset();
    deleteMock.mockReset();
    toastMock.mockReset();
    currentUser = OWNER;
    myMembership = [{ workspace_id: "ws-1", role: "owner", status: "active" }];
    memberRows = [
      { id: "m-owner", user_id: OWNER, role: "owner", status: "active", invited_email: null },
      { id: "m-pending", user_id: null, role: "member", status: "pending", invited_email: "new@example.com" },
      { id: "m-gone", user_id: "u-9", role: "member", status: "removed", invited_email: "gone@example.com" },
    ];
  });

  it("sends an invitation through the invitation handler and never writes a membership itself", async () => {
    invokeMock.mockResolvedValue({ data: { ok: true }, error: null });
    open();
    fireEvent.change(await screen.findByLabelText("Work email"), { target: { value: " Colleague@Company.com " } });
    fireEvent.click(screen.getByRole("button", { name: "Send invite" }));
    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(1));
    expect(invokeMock).toHaveBeenCalledWith("workspace-invite", {
      body: { workspace_id: "ws-1", email: "colleague@company.com", role: "member" },
    });
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("shows the handler's reason when an invitation is refused", async () => {
    invokeMock.mockResolvedValue({
      data: null,
      error: Object.assign(new Error("non-2xx"), {
        context: new Response(JSON.stringify({ detail: "This address already has an unanswered invitation" }), { status: 409 }),
      }),
    });
    open();
    fireEvent.change(await screen.findByLabelText("Work email"), { target: { value: "new@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send invite" }));
    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({ description: "This address already has an unanswered invitation" }),
      ),
    );
  });

  it("does not send a badly formed address", async () => {
    open();
    fireEvent.change(await screen.findByLabelText("Work email"), { target: { value: "not-an-email" } });
    fireEvent.submit(screen.getByLabelText("Work email").closest("form")!);
    await waitFor(() => expect(toastMock).toHaveBeenCalled());
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("lists waiting invitations, hides removed members and offers no way to remove the owner", async () => {
    open();
    expect(await screen.findByText("new@example.com")).toBeInTheDocument();
    expect(screen.getByText("Invite pending")).toBeInTheDocument();
    expect(screen.queryByText("gone@example.com")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove member" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Withdraw invitation" }));
    await waitFor(() => expect(deleteMock).toHaveBeenCalledWith("workspace_members", "m-pending"));
  });

  it("offers no invitation form to an ordinary member", async () => {
    currentUser = "u-2";
    myMembership = [{ workspace_id: "ws-1", role: "member", status: "active" }];
    open();
    expect(await screen.findByText("Only the workspace owner or an admin can invite people.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Work email")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Withdraw invitation" })).not.toBeInTheDocument();
  });
});
