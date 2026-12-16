import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn() }));

import ShortLink, { encodeShortLink } from "../ShortLink";

function openShortLink(destination: string) {
  const shortUrl = new URL(encodeShortLink(destination));
  render(
    <MemoryRouter initialEntries={[shortUrl.pathname]}>
      <Routes>
        <Route path="/s/:code" element={<ShortLink />} />
        <Route path="/share/:token" element={<div>Shared file destination</div>} />
        <Route path="/licences" element={<div>Licences destination</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("short links", () => {
  it("keeps /s/ links working for an ordinary page", async () => {
    openShortLink("/licences");
    expect(await screen.findByText("Licences destination")).toBeInTheDocument();
  });

  it("can redirect to the dedicated shared-file route", async () => {
    openShortLink("/share/abc123");
    expect(await screen.findByText("Shared file destination")).toBeInTheDocument();
  });
});
