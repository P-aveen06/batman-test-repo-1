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
    api.post("/books/import", (request, response) => {
        const text = request.body?.text;
        if (typeof text !== "string") {
            return response.status(400).json({ errors: [{ line: 1, error: "text must be text" }] });
        }

        const books = [];
        const errors = [];
        for (const [index, rawLine] of text.split(/\r?\n/).entries()) {
            if (rawLine.trim() === "") {
                continue;
            }
            const values = rawLine.split(";").map((value) => value.trim());
            const line = index + 1;
            if (values.length !== 3) {
                errors.push({ line, error: "line must contain exactly three values" });
                continue;
            }
            const [title, author, rawPages] = values;
            const pages = Number(rawPages);
            if (title === "" || author === "" || !Number.isSafeInteger(pages) || pages < 1) {
                errors.push({ line, error: "title and author are required and pages must be a whole number of at least 1" });
                continue;
            }
            books.push({ title, author, pages, line });
        }

        const existing = db.prepare("SELECT title, author FROM books").all();
        const seen = new Set(existing.map(({ title, author }) => `${title.toLowerCase()}\\u0000${author.toLowerCase()}`));
        for (const book of books) {
            const key = `${book.title.toLowerCase()}\\u0000${book.author.toLowerCase()}`;
            if (seen.has(key)) {
                errors.push({ line: book.line, error: "a book with this title and author already exists" });
            } else {
                seen.add(key);
            }
        }
        if (errors.length > 0) {
            return response.status(400).json({ errors });
        }

        const insert = db.prepare("INSERT INTO books (title, author, pages, status) VALUES (?, ?, ?, ?)");
        for (const book of books) {
            insert.run(book.title, book.author, book.pages, "to read");
        }
        response.status(201).json({ added: books.length });
    });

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

    api.post("/books/status", (request, response) => {
        const ids = request.body?.ids;
        if (!Array.isArray(ids) || ids.length === 0) {
            throw badRequest("ids must be a nonempty array");
        }
        const status = readChoice(request.body, "status", STATUSES);
        const uniqueIds = [...new Set(ids)];
        for (const id of uniqueIds) {
            if (!Number.isSafeInteger(id) || id < 1) {
                throw notFound("Book not found");
            }
            if (!db.prepare("SELECT id FROM books WHERE id = ?").get(id)) {
                throw notFound("Book not found");
            }
        }
        const update = db.prepare("UPDATE books SET status = ? WHERE id = ?");
        db.exec("BEGIN");
        try {
            for (const id of uniqueIds) update.run(status, id);
            db.exec("COMMIT");
        } catch (error) {
            db.exec("ROLLBACK");
            throw error;
        }
        response.json({ changed: uniqueIds.length });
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
