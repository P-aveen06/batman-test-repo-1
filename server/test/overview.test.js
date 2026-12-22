import assert from "node:assert/strict";
import test from "node:test";
import { startApp } from "./support.js";

test("GET /api/overview returns books, totals, and workflow-ordered status counts", async (t) => {
    const request = await startApp(t);
    for (const book of [
        { title: "Amber Field", author: "Mira Vale", pages: 121, status: "to read" },
        { title: "Copper Atlas", author: "Nia Rowan", pages: 177, status: "reading" },
        { title: "Silver Map", author: "Oren Lake", pages: 212, status: "finished" },
    ]) {
        await request("POST", "/api/books", book);
    }

    const result = await request("GET", "/api/overview");
    assert.equal(result.status, 200);
    assert.deepEqual(result.body, {
        books: [
            { id: 1, title: "Amber Field", author: "Mira Vale", pages: 121, status: "to read" },
            { id: 2, title: "Copper Atlas", author: "Nia Rowan", pages: 177, status: "reading" },
            { id: 3, title: "Silver Map", author: "Oren Lake", pages: 212, status: "finished" },
        ],
        totalBooks: 3,
        totalPages: 510,
        byStatus: [
            { status: "to read", count: 1 },
            { status: "reading", count: 1 },
            { status: "finished", count: 1 },
        ],
    });
});

test("GET /api/overview returns zero totals and every status when empty", async (t) => {
    const request = await startApp(t);
    const result = await request("GET", "/api/overview");
    assert.equal(result.status, 200);
    assert.deepEqual(result.body, {
        books: [],
        totalBooks: 0,
        totalPages: 0,
        byStatus: [
            { status: "to read", count: 0 },
            { status: "reading", count: 0 },
            { status: "finished", count: 0 },
        ],
    });
});
