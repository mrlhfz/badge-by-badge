import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { LeaderScout } from "../api/types";
import PlaceholderStatCard from "../components/PlaceholderStatCard";
import { authedRequest } from "../lib/api";
import { useAuth } from "../lib/useAuth";

// The Scouts in the troop this Leader leads: a count card, a name search, then a table
export default function LeaderTroop() {
    const { session } = useAuth();
    const [scouts, setScouts] = useState<LeaderScout[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    // The search text, matched against Scout names
    const [query, setQuery] = useState("");

    // Load the troop once the session is ready
    useEffect(() => {
        if (!session) {
            return;
        }
        authedRequest<LeaderScout[]>("/leader/troop/scouts", session.access_token)
            .then(setScouts)
            .catch(() => setError("Could not load your troop"));
    }, [session]);

    if (error) {
        return <p role="alert">{error}</p>;
    }
    if (!scouts) {
        return <p>Loading...</p>;
    }

    // The Scouts whose name contains the search text, ignoring case
    const search = query.trim().toLowerCase();
    const shown = scouts.filter((scout) => scout.full_name.toLowerCase().includes(search));

    return (
        <section>
            <header className="home-header">
                <h1>My troop</h1>
            </header>

            {/* The summary count, in the same card style as the wireframe */}
            <div className="stat-grid">
                <div className="stat-card">
                    <p>Scouts in troop</p>
                    <p className="stat-value">{scouts.length}</p>
                </div>
                {/* Placeholders until the logs and the Admin verification counts are in the data */}
                <PlaceholderStatCard label="Logs waiting for your confirmation" />
                <PlaceholderStatCard label="Waiting for Admin verification" />
            </div>

            {/* The search box above the table, matching by Scout name; the filters are placeholders until the data exists */}
            <div className="catalog-toolbar">
                <select className="level-select" aria-label="Level" disabled>
                    <option>All levels</option>
                </select>
                <select className="level-select" aria-label="Status" disabled>
                    <option>All statuses</option>
                </select>
                <div className="search-box">
                    <input
                        type="search"
                        className="catalog-search"
                        placeholder="Search Scouts by name"
                        aria-label="Search Scouts by name"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                    />
                </div>
            </div>

            {scouts.length === 0 && <p>No Scouts in your troop yet.</p>}
            {scouts.length > 0 && shown.length === 0 && <p>No Scouts match.</p>}
            {shown.length > 0 && (
                <div className="table-wrap">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th scope="col">Scout</th>
                                <th scope="col" className="table-actions">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {shown.map((scout) => (
                                <tr key={scout.id}>
                                    <td>{scout.full_name}</td>
                                    <td className="table-actions">
                                        <Link to={`/troop/scouts/${scout.id}`} className="outline-button">
                                            View
                                        </Link>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}
