import { useLoad } from "../../hooks/use-load.js";
import { request } from "../../api.js";
import BarChart from "../../components/BarChart.jsx";

function OverviewPage() {
    const { data } = useLoad(() => request("GET", "/overview"), []);
    const overview = data ?? { totalBooks: 0, totalPages: 0, byStatus: [] };
    const bookLabel = overview.totalBooks === 1 ? "book" : "books";

    return (
        <section>
            <h2>Overview</h2>
            <p>{overview.totalBooks} {bookLabel}, {overview.totalPages} pages</p>
            <BarChart
                label="Books by status"
                items={overview.byStatus.map(({ status, count }) => ({ label: status, value: count }))}
            />
        </section>
    );
}

export default {
    menu: { label: "Overview", to: "/overview", order: 0 },
    routes: [{ path: "/overview", element: <OverviewPage /> }],
};
