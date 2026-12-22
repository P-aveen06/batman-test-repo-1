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

test("PATCH /api/loans returns a loan and prevents repeated returns", async (t) => {
    const request = await startApp(t);
    const book = await createBook(request);
    const created = await request("POST", "/api/loans", { bookId: book.id, borrower: "Asha", lentOn: "2027-01-10" });
    const returned = await request("PATCH", `/api/loans/${created.body.id}`, { returnedOn: "2027-01-20" });
    assert.equal(returned.status, 200);
    assert.deepEqual(returned.body, { ...created.body, returnedOn: "2027-01-20" });
    const repeated = await request("PATCH", `/api/loans/${created.body.id}`, { returnedOn: "2027-01-21" });
    assert.equal(repeated.status, 409);
    assert.equal(repeated.body.error, "Book is already returned");
    assert.equal((await request("PATCH", "/api/loans/987654321", { returnedOn: "2027-01-20" })).status, 404);
});

test("PATCH return dates are validated without mutating the loan", async (t) => {
    const request = await startApp(t);
    const book = await createBook(request);
    const created = await request("POST", "/api/loans", { bookId: book.id, borrower: "Asha", lentOn: "2027-01-10" });
    for (const returnedOn of ["2027-01-09", "2027-02-30"]) {
        const result = await request("PATCH", `/api/loans/${created.body.id}`, { returnedOn });
        assert.equal(result.status, 400);
        assert.equal(typeof result.body.error, "string");
        const listing = await request("GET", "/api/loans");
        assert.equal(listing.body[0].returnedOn, null);
    }
});

test("open loan filtering preserves full listing and permits relending returned books", async (t) => {
    const request = await startApp(t);
    const closedBook = await createBook(request, "Closed");
    const openBook = await createBook(request, "Open");
    const closed = await request("POST", "/api/loans", { bookId: closedBook.id, borrower: "Asha", lentOn: "2027-01-10" });
    await request("POST", "/api/loans", { bookId: openBook.id, borrower: "Mina", lentOn: "2027-01-11" });
    await request("PATCH", `/api/loans/${closed.body.id}`, { returnedOn: "2027-01-20" });
    const open = await request("GET", "/api/loans?open=true");
    assert.deepEqual(open.body.map(({ bookTitle }) => bookTitle), ["Open"]);
    const all = await request("GET", "/api/loans");
    assert.equal(all.body.length, 2);
    const duplicate = await request("POST", "/api/loans", { bookId: openBook.id, borrower: "Eli", lentOn: "2027-01-21" });
    assert.equal(duplicate.status, 409);
    const relended = await request("POST", "/api/loans", { bookId: closedBook.id, borrower: "Eli", lentOn: "2027-01-21" });
    assert.equal(relended.status, 201);
});
