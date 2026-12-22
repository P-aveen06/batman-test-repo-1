import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp } from "./support.jsx";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("../src/api.js", () => ({ request }));

beforeEach(() => request.mockReset());

function setup() {
    const books = [];
    request.mockImplementation(async (method, path, body) => {
        if (method === "GET") return books;
        if (method === "POST" && path === "/books/status") {
            for (const id of body.ids) Object.assign(books.find((item) => item.id === id), { status: body.status });
            return { changed: body.ids.length };
        }
        if (method === "PATCH") {
            const book = books.find((item) => item.id === Number(path.split("/").at(-1)));
            Object.assign(book, body);
            return book;
        }
        if (method !== "POST") return books;
        if (books.some((book) => book.title.toLowerCase() === body.title.toLowerCase() && book.author.toLowerCase() === body.author.toLowerCase())) {
            throw new Error("A book with this title and author already exists");
        }
        books.push({ id: books.length + 1, status: "to read", ...body });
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
        expect(screen.getByText("to read")).toBeInTheDocument();
        window.dispatchEvent(new Event("popstate"));
        await waitFor(() => expect(request).toHaveBeenCalledWith("GET", "/books"));
    });

    it("selects multiple books, finishes them, and clears the selection", async () => {
        setup();
        renderApp("/books");
        await screen.findByText("No books yet");
        for (const [title, author, pages] of [["Dune", "Frank Herbert", "412"], ["Emma", "Jane Austen", "320"]]) {
            fireEvent.change(screen.getByLabelText("Title"), { target: { value: title } });
            fireEvent.change(screen.getByLabelText("Author"), { target: { value: author } });
            fireEvent.change(screen.getByLabelText("Pages"), { target: { value: pages } });
            await submitBook();
            await screen.findByText(title);
        }
        const action = screen.getByRole("button", { name: "Mark as finished" });
        expect(action).toBeDisabled();
        for (const title of ["Dune", "Emma"]) {
            const checkbox = screen.getByRole("checkbox", { name: `Select ${title}` });
            fireEvent.click(checkbox);
            expect(checkbox).toBeChecked();
        }
        expect(action).toBeEnabled();
        fireEvent.click(action);
        expect(await screen.findAllByText("finished")).toHaveLength(2);
        await waitFor(() => expect(screen.getByRole("checkbox", { name: "Select Dune" })).not.toBeChecked());
        expect(request).toHaveBeenCalledWith("POST", "/books/status", { ids: [1, 2], status: "finished" });
    });

    it("transitions a book from to read to reading and finished", async () => {
        setup();
        renderApp("/books");
        await screen.findByText("No books yet");
        typeBook();
        await submitBook();
        await screen.findByText("Dune");
        fireEvent.click(screen.getByRole("button", { name: "Start Dune" }));
        expect(await screen.findByText("reading")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Finish Dune" }));
        expect(await screen.findByText("finished")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Finish Dune" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Start Dune" })).not.toBeInTheDocument();
    });

    it("searches books by title and author", async () => {
        setup();
        renderApp("/books");
        await screen.findByText("No books yet");
        for (const [title, author, pages] of [["Dune", "Frank Herbert", "412"], ["Emma", "Jane Austen", "320"]]) {
            fireEvent.change(screen.getByLabelText("Title"), { target: { value: title } });
            fireEvent.change(screen.getByLabelText("Author"), { target: { value: author } });
            fireEvent.change(screen.getByLabelText("Pages"), { target: { value: pages } });
            await submitBook();
            await screen.findByText(title);
        }
        const search = screen.getByLabelText("Search books");
        fireEvent.change(search, { target: { value: "jAnE" } });
        expect(screen.getByText("Emma")).toBeInTheDocument();
        expect(screen.queryByText("Dune")).not.toBeInTheDocument();
        fireEvent.change(search, { target: { value: "Dune" } });
        expect(screen.getByText("Dune")).toBeInTheDocument();
        expect(screen.queryByText("Emma")).not.toBeInTheDocument();
    });

    it("filters books by status and displays the filtered empty state", async () => {
        setup();
        renderApp("/books");
        await screen.findByText("No books yet");
        for (const label of ["All", "To read", "Reading", "Finished"]) expect(screen.getByRole("radio", { name: label })).toBeInTheDocument();
        expect(screen.getByRole("radio", { name: "All" })).toBeChecked();
        typeBook();
        await submitBook();
        await screen.findByText("Dune");
        fireEvent.click(screen.getByRole("radio", { name: "Reading" }));
        expect(await screen.findByText("No books with this status")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("radio", { name: "To read" }));
        expect(await screen.findByText("Dune")).toBeInTheDocument();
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
