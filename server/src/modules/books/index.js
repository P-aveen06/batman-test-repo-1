import { readId, readText, readWholeNumber, readChoice, readChanges } from "../../shared/validation.js";
import { badRequest, conflict, notFound } from "../../shared/errors.js";

const STATUSES = ["to read", "reading", "finished"];
const BOOK_READERS = {
    title: (body, field) => readText(body, field),
    author: (body, field) => readText(body, field),
    pages: (body, field) => readWholeNumber(body, field, { min: 1 }),
    status: (body, field) => readChoice(body, field, STATUSES),
};

export const tables = `
    CREATE TABLE IF NOT EXISTS books (
        id INTEGER PRIMARY KEY,
        title TEXT NOT NULL,
        author TEXT NOT NULL,
        pages INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'to read'
    )
`;

export function routes(api, db) {
    api.post("/books", (request, response) => {
        const title = readText(request.body, "title");
        const author = readText(request.body, "author");
        const pages = readWholeNumber(request.body, "pages", { min: 1 });
        const status = readChoice(request.body, "status", STATUSES, { fallback: "to read" });
        const duplicate = db.prepare(
            "SELECT id FROM books WHERE lower(title) = lower(?) AND lower(author) = lower(?)",
        ).get(title, author);
        if (duplicate) {
            throw conflict("A book with this title and author already exists");
        }
        const result = db.prepare(
            "INSERT INTO books (title, author, pages, status) VALUES (?, ?, ?, ?)",
        ).run(title, author, pages, status);
        const book = db.prepare(
            "SELECT id, title, author, pages, status FROM books WHERE id = ?",
        ).get(Number(result.lastInsertRowid));
        response.status(201).json({ ...book });
    });

    api.get("/books", (request, response) => {
        const status = request.query.status;
        if (status !== undefined && !STATUSES.includes(status)) {
            throw badRequest("status must be a valid book status");
        }
        const books = status === undefined
            ? db.prepare("SELECT id, title, author, pages, status FROM books ORDER BY title COLLATE NOCASE").all()
            : db.prepare("SELECT id, title, author, pages, status FROM books WHERE status = ? ORDER BY title COLLATE NOCASE").all(status);
        response.json(books.map((book) => ({ ...book })));
    });

    api.patch("/books/:id", (request, response) => {
        const id = readId(request.params, "id");
        const changes = readChanges(request.body, BOOK_READERS);
        const book = db.prepare(
            "SELECT id, title, author, pages, status FROM books WHERE id = ?",
        ).get(id);
        if (!book) {
            throw notFound("Book not found");
        }
        if (Object.keys(changes).length > 0) {
            const columns = Object.keys(changes);
            const assignments = columns.map((column) => `${column} = ?`).join(", ");
            db.prepare("UPDATE books SET " + assignments + " WHERE id = ?")
                .run(...columns.map((column) => changes[column]), id);
        }
        const updated = db.prepare(
            "SELECT id, title, author, pages, status FROM books WHERE id = ?",
        ).get(id);
        response.json({ ...updated });
    });

    api.get("/books/:id", (request, response) => {
        const id = readId(request.params, "id");
        const book = db.prepare(
            "SELECT id, title, author, pages, status FROM books WHERE id = ?",
        ).get(id);
        if (!book) {
            throw notFound("Book not found");
        }
        response.json({ ...book });
    });
}
