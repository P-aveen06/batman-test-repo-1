import assert from "node:assert/strict";
import test from "node:test";
import { startApp } from "./support.js";

test("POST /api/books creates a book with its default status", async (t) => {
    const request = await startApp(t);

    const result = await request("POST", "/api/books", { title: "The Hobbit", author: "J. R. R. Tolkien", pages: 310 });
    assert.equal(result.status, 201);
    assert.deepEqual(result.body, {
        id: 1,
        title: "The Hobbit",
        author: "J. R. R. Tolkien",
        pages: 310,
        status: "to read",
    });
});

test("GET /api/books lists books by case-insensitive title", async (t) => {
    const request = await startApp(t);
    await request("POST", "/api/books", { title: "zebra", author: "Author One", pages: 1 });
    await request("POST", "/api/books", { title: "Apple", author: "Author Two", pages: 2 });

    const result = await request("GET", "/api/books");
    assert.equal(result.status, 200);
    assert.deepEqual(result.body.map(({ title }) => title), ["Apple", "zebra"]);
});

test("GET /api/books/:id retrieves a book and reports missing IDs", async (t) => {
    const request = await startApp(t);
    const created = await request("POST", "/api/books", { title: "Dune", author: "Frank Herbert", pages: 412 });

    assert.deepEqual(await request("GET", `/api/books/${created.body.id}`), { status: 200, body: created.body });
    const missing = await request("GET", "/api/books/0");
    assert.equal(missing.status, 404);
    assert.equal(typeof missing.body.error, "string");
});

test("POST /api/books rejects missing or blank titles and authors", async (t) => {
    const request = await startApp(t);
    const invalidBooks = [
        { author: "B", pages: 412 },
        { title: "A", pages: 412 },
        { title: " ", author: "B", pages: 412 },
        { title: "A", author: " ", pages: 412 },
    ];

    for (const book of invalidBooks) {
        const result = await request("POST", "/api/books", book);
        assert.equal(result.status, 400);
        assert.equal(typeof result.body.error, "string");
    }
});

test("POST /api/books rejects page counts below one or not whole", async (t) => {
    const request = await startApp(t);

    for (const pages of [0, 1.5]) {
        const result = await request("POST", "/api/books", { title: "A", author: "B", pages });
        assert.equal(result.status, 400);
        assert.equal(typeof result.body.error, "string");
    }
});
