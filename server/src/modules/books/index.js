import { readId, readText, readWholeNumber } from "../../shared/validation.js";
import { notFound } from "../../shared/errors.js";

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
        const result = db.prepare(
            "INSERT INTO books (title, author, pages) VALUES (?, ?, ?)",
        ).run(title, author, pages);
        const book = db.prepare(
            "SELECT id, title, author, pages, status FROM books WHERE id = ?",
        ).get(Number(result.lastInsertRowid));
        response.status(201).json({ ...book });
    });

    api.get("/books", (_request, response) => {
        const books = db.prepare(
            "SELECT id, title, author, pages, status FROM books ORDER BY title COLLATE NOCASE",
        ).all();
        response.json(books.map((book) => ({ ...book })));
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
