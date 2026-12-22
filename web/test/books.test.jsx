import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp } from "./support.jsx";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("../src/api.js", () => ({ request }));

beforeEach(() => request.mockReset());

function setup() {
    const books = [];
    request.mockImplementation(async (method, path, body) => {
        if (method !== "POST") return books;
        if (books.some((book) => book.title.toLowerCase() === body.title.toLowerCase() && book.author.toLowerCase() === body.author.toLowerCase())) {
            throw new Error("A book with this title and author already exists");
        }
        books.push({ id: books.length + 1, ...body });
        return books.at(-1);
    });
    return books;
}

function typeBook() {
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Dune" } });
    fireEvent.change(screen.getByLabelText("Author"), { target: { value: "Frank Herbert" } });
    fireEvent.change(screen.getByLabelText("Pages"), { target: { value: "412" } });
}

async function submitBook() {
    fireEvent.click(screen.getByRole("button", { name: "Add book" }));
}

describe("Books", () => {
    it("opens from the Books menu", async () => {
        setup();
        renderApp("/");
        fireEvent.click(screen.getByRole("link", { name: "Books" }));
        expect(await screen.findByRole("heading", { name: "Books" })).toBeInTheDocument();
    });

    it("shows the empty state and form fields", async () => {
        setup();
        renderApp("/books");
        expect(await screen.findByText("No books yet")).toBeInTheDocument();
        for (const label of ["Title", "Author", "Pages"]) expect(screen.getByLabelText(label)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Add book" })).toBeInTheDocument();
    });

    it("adds and reloads a book", async () => {
        setup();
        renderApp("/books");
        await screen.findByText("No books yet");
        typeBook();
        await submitBook();
        expect(await screen.findByText("Dune")).toBeInTheDocument();
        expect(screen.getByText("Frank Herbert")).toBeInTheDocument();
        expect(screen.getByText("412")).toBeInTheDocument();
        window.dispatchEvent(new Event("popstate"));
        await waitFor(() => expect(request).toHaveBeenCalledWith("GET", "/books"));
    });

    it("reports duplicates and retains entered values", async () => {
        setup();
        renderApp("/books");
        await screen.findByText("No books yet");
        typeBook();
        await submitBook();
        await screen.findByText("Dune");
        typeBook();
        await submitBook();
        expect(await screen.findByRole("alert")).toHaveTextContent("Book already in the list");
        expect(screen.getByLabelText("Title")).toHaveValue("Dune");
        expect(screen.getByLabelText("Author")).toHaveValue("Frank Herbert");
        expect(screen.getByLabelText("Pages")).toHaveValue("412");
    });
});
