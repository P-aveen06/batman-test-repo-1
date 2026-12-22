const STATUSES = ["to read", "reading", "finished"];

export function routes(api, db) {
    api.get("/overview", (_request, response) => {
        const books = db.prepare(
            "SELECT id, title, author, pages, status FROM books ORDER BY title COLLATE NOCASE",
        ).all().map((book) => ({ ...book }));
        const statusCounts = db.prepare(
            "SELECT status, COUNT(*) AS count FROM books GROUP BY status",
        ).all();
        const counts = new Map(statusCounts.map(({ status, count }) => [status, count]));
        response.json({
            books,
            totalBooks: books.length,
            totalPages: books.reduce((total, book) => total + book.pages, 0),
            byStatus: STATUSES.map((status) => ({ status, count: counts.get(status) ?? 0 })),
        });
    });
}
