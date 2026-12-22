import assert from "node:assert/strict";
import test from "node:test";
import { startApp } from "./support.js";

async function createBook(request, title = "Loan book") {
    return (await request("POST", "/api/books", { title, author: "Author", pages: 100 })).body;
}

test("POST /api/loans creates a loan and GET lists loans with titles newest first", async (t) => {
    const request = await startApp(t);
    const first = await createBook(request, "First book");
    const second = await createBook(request, "Second book");

    const created = await request("POST", "/api/loans", { bookId: first.id, borrower: "Asha", lentOn: "2027-01-10" });
    assert.equal(created.status, 201);
    assert.deepEqual(created.body, {
        id: 1, bookId: first.id, borrower: "Asha", lentOn: "2027-01-10", returnedOn: null,
    });
    await request("POST", "/api/loans", { bookId: second.id, borrower: "Mina", lentOn: "2027-01-11" });
    const listed = await request("GET", "/api/loans");
    assert.equal(listed.status, 200);
    assert.deepEqual(listed.body.map(({ bookTitle }) => bookTitle), ["Second book", "First book"]);
});

test("POST /api/loans rejects missing books and duplicate active loans", async (t) => {
    const request = await startApp(t);
    const missing = await request("POST", "/api/loans", { bookId: 987654321, borrower: "Asha", lentOn: "2027-01-10" });
    assert.equal(missing.status, 404);
    assert.equal(typeof missing.body.error, "string");

    const book = await createBook(request);
    await request("POST", "/api/loans", { bookId: book.id, borrower: "Asha", lentOn: "2027-01-10" });
    const duplicate = await request("POST", "/api/loans", { bookId: book.id, borrower: "Mina", lentOn: "2027-01-11" });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.body.error, "Book is already lent");
});

test("POST /api/loans validates borrower and real lentOn date", async (t) => {
    const request = await startApp(t);
    const book = await createBook(request);
    for (const body of [
        { bookId: book.id, lentOn: "2027-01-10" },
        { bookId: book.id, borrower: " ", lentOn: "2027-01-10" },
        { bookId: book.id, borrower: "Asha", lentOn: "2027-02-30" },
    ]) {
        const result = await request("POST", "/api/loans", body);
        assert.equal(result.status, 400);
        assert.equal(typeof result.body.error, "string");
    }
});
