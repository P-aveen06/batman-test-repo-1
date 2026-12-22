import { readDate, readId, readText, readWholeNumber } from "../../shared/validation.js";
import { badRequest, conflict, notFound } from "../../shared/errors.js";

export const tables = `
    CREATE TABLE IF NOT EXISTS loans (
        id INTEGER PRIMARY KEY,
        bookId INTEGER NOT NULL REFERENCES books(id),
        borrower TEXT NOT NULL,
        lentOn TEXT NOT NULL,
        returnedOn TEXT
    )
`;

export function routes(api, db) {
    api.post("/loans", (request, response) => {
        const bookId = readWholeNumber(request.body, "bookId", { min: 1 });
        const borrower = readText(request.body, "borrower");
        const lentOn = readDate(request.body, "lentOn");
        const book = db.prepare("SELECT id FROM books WHERE id = ?").get(bookId);
        if (!book) {
            throw notFound("Book not found");
        }
        const activeLoan = db.prepare("SELECT id FROM loans WHERE bookId = ? AND returnedOn IS NULL").get(bookId);
        if (activeLoan) {
            throw conflict("Book is already lent");
        }
        const result = db.prepare(
            "INSERT INTO loans (bookId, borrower, lentOn, returnedOn) VALUES (?, ?, ?, NULL)",
        ).run(bookId, borrower, lentOn);
        const loan = db.prepare(
            "SELECT id, bookId, borrower, lentOn, returnedOn FROM loans WHERE id = ?",
        ).get(Number(result.lastInsertRowid));
        response.status(201).json({ ...loan });
    });

    api.patch("/loans/:id", (request, response) => {
        const id = readId(request.params, "id");
        const returnedOn = readDate(request.body, "returnedOn");
        const loan = db.prepare(
            "SELECT id, bookId, borrower, lentOn, returnedOn FROM loans WHERE id = ?",
        ).get(id);
        if (!loan) {
            throw notFound("Loan not found");
        }
        if (loan.returnedOn !== null) {
            throw conflict("Book is already returned");
        }
        if (returnedOn < loan.lentOn) {
            throw badRequest("returnedOn must not be before lentOn");
        }
        db.prepare("UPDATE loans SET returnedOn = ? WHERE id = ?").run(returnedOn, id);
        const updated = db.prepare(
            "SELECT id, bookId, borrower, lentOn, returnedOn FROM loans WHERE id = ?",
        ).get(id);
        response.json({ ...updated });
    });

    api.get("/loans", (request, response) => {
        const filter = request.query.open === "true" ? "WHERE loans.returnedOn IS NULL" : "";
        const loans = db.prepare(`
            SELECT loans.id, loans.bookId, loans.borrower, loans.lentOn, loans.returnedOn, books.title AS bookTitle
            FROM loans JOIN books ON books.id = loans.bookId
            ${filter}
            ORDER BY loans.lentOn DESC, loans.id DESC
        `).all();
        response.json(loans.map((loan) => ({ ...loan })));
    });
}
