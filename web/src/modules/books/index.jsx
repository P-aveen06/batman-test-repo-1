import { useLoad } from "../../hooks/use-load.js";
import { request } from "../../api.js";
import DataTable from "../../components/DataTable.jsx";
import Field from "../../components/Field.jsx";
import Form from "../../components/Form.jsx";

function BooksPage() {
    const { data: books = [], reload } = useLoad(() => request("GET", "/books"), []);

    async function addBook(values) {
        try {
            await request("POST", "/books", { ...values, pages: Number(values.pages) });
        } catch (error) {
            if (error.message === "A book with this title and author already exists") {
                throw new Error("Book already in the list", { cause: error });
            }
            throw error;
        }
        reload();
    }

    return (
        <section>
            <h2>Books</h2>
            <DataTable
                columns={[
                    { header: "Title", render: (book) => book.title },
                    { header: "Author", render: (book) => book.author },
                    { header: "Pages", render: (book) => book.pages },
                ]}
                rows={books}
                emptyText="No books yet"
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
