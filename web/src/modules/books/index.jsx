import { useState } from "react";
import { useLoad } from "../../hooks/use-load.js";
import { request } from "../../api.js";
import ActionButton from "../../components/ActionButton.jsx";
import ChoiceField from "../../components/ChoiceField.jsx";
import DataTable from "../../components/DataTable.jsx";
import Field from "../../components/Field.jsx";
import Form from "../../components/Form.jsx";

function BooksPage() {
    const { data: books = [], reload } = useLoad(() => request("GET", "/books"), []);
    const [statusFilter, setStatusFilter] = useState("all");
    const [searchText, setSearchText] = useState("");
    const [selectedIds, setSelectedIds] = useState([]);

    async function addBook(values) {
        try {
            await request("POST", "/books", { ...values, pages: Number(values.pages), status: "to read" });
        } catch (error) {
            if (error.message === "A book with this title and author already exists") {
                throw new Error("Book already in the list", { cause: error });
            }
            throw error;
        }
        reload();
    }

    async function changeStatus(book, status) {
        await request("PATCH", `/books/${book.id}`, { status });
        reload();
    }

    async function finishSelected() {
        await request("POST", "/books/status", { ids: selectedIds, status: "finished" });
        setSelectedIds([]);
        reload();
    }

    const query = searchText.trim().toLowerCase();
    const visibleBooks = books.filter((book) =>
        (statusFilter === "all" || book.status === statusFilter)
        && (!query || book.title.toLowerCase().includes(query) || book.author.toLowerCase().includes(query))
    );

    function statusAction(book) {
        if (book.status === "to read") {
            return <ActionButton onClick={() => changeStatus(book, "reading")} onError={() => {}}>Start {book.title}</ActionButton>;
        }
        if (book.status === "reading") {
            return <ActionButton onClick={() => changeStatus(book, "finished")} onError={() => {}}>Finish {book.title}</ActionButton>;
        }
        return null;
    }

    return (
        <section>
            <h2>Books</h2>
            <Field label="Search books" name="search-books" value={searchText} onChange={setSearchText} />
            <ChoiceField
                label="Status"
                name="status-filter"
                value={statusFilter}
                onChange={setStatusFilter}
                choices={[
                    { value: "all", label: "All" },
                    { value: "to read", label: "To read" },
                    { value: "reading", label: "Reading" },
                    { value: "finished", label: "Finished" },
                ]}
            />
            <ActionButton onClick={finishSelected} onError={() => {}} disabled={selectedIds.length === 0}>Mark as finished</ActionButton>
            <DataTable
                columns={[
                    { header: "Select", render: (book) => (
                        <label>
                            <input
                                type="checkbox"
                                aria-label={`Select ${book.title}`}
                                checked={selectedIds.includes(book.id)}
                                onChange={(event) => setSelectedIds((current) => event.target.checked
                                    ? [...current, book.id]
                                    : current.filter((id) => id !== book.id))}
                            />
                            {`Select ${book.title}`}
                        </label>
                    ) },
                    { header: "Title", render: (book) => book.title },
                    { header: "Author", render: (book) => book.author },
                    { header: "Pages", render: (book) => book.pages },
                    { header: "Status", render: (book) => book.status },
                    { header: "Action", render: statusAction },
                ]}
                rows={visibleBooks}
                emptyText={statusFilter === "all" ? "No books yet" : "No books with this status"}
            />
            <Form initialValues={{ title: "", author: "", pages: "" }} submitLabel="Add book" onSubmit={addBook}>
                <Field label="Title" name="title" />
                <Field label="Author" name="author" />
                <Field label="Pages" name="pages" />
            </Form>
        </section>
    );
}

export default {
    menu: { label: "Books", to: "/books", order: 10 },
    routes: [{ path: "/books", element: <BooksPage /> }],
};
