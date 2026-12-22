import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp } from "./support.jsx";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("../src/api.js", () => ({ request }));

beforeEach(() => request.mockReset());

describe("Overview", () => {
    it("opens from the Overview menu", async () => {
        request.mockResolvedValue({ totalBooks: 0, totalPages: 0, byStatus: [] });
        renderApp("/");
        fireEvent.click(screen.getByRole("link", { name: "Overview" }));
        expect(await screen.findByRole("heading", { name: "Overview" })).toBeInTheDocument();
    });

    it("shows the totals and labelled status chart", async () => {
        request.mockResolvedValue({
            totalBooks: 2,
            totalPages: 732,
            byStatus: [
                { status: "to read", count: 1 },
                { status: "reading", count: 1 },
                { status: "finished", count: 0 },
            ],
        });
        renderApp("/overview");
        expect(await screen.findByText("2 books, 732 pages")).toBeInTheDocument();
        expect(screen.getByRole("list", { name: "Books by status" })).toBeInTheDocument();
    });
});
