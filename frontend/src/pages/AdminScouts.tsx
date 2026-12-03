import { useCallback, useEffect, useState } from "react";
import type { AdminScout } from "../api/types";
import VerificationIcon from "../components/VerificationIcon";
import { VerificationAction } from "../enums";
import { authedRequest } from "../lib/api";
import { filterScouts } from "../lib/filters";
import { useAuth } from "../lib/useAuth";

// The Admin's list of Scouts, with a button to verify or unverify each one
// Alphabetical by name; the Waiting and Verified chips show one group at a time
function sortScouts(scouts: AdminScout[]): AdminScout[] {
    return [...scouts].sort((a, b) => a.full_name.localeCompare(b.full_name));
}

export default function AdminScouts() {
    const { session } = useAuth();
    const [scouts, setScouts] = useState<AdminScout[] | null>(null);
    // Which chip is on (false = Waiting, true = Verified), and the search text matched against Scout names
    const [showVerified, setShowVerified] = useState(false);
    const [query, setQuery] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);

    // Fetch the list again after each change, so the button label stays current
    const load = useCallback(() => {
        if (!session) {
            return;
        }
        authedRequest<AdminScout[]>("/admin/scouts", session.access_token)
            .then((loaded) => setScouts(sortScouts(loaded)))
            .catch(() => setError("Could not load Scouts"));
    }, [session]);

    useEffect(() => {
        load();
    }, [load]);

    // Verify a Scout who isn't verified yet, or unverify one who is
    function change(scout: AdminScout) {
        if (!session) {
            return;
        }
        const action = scout.is_verified
            ? VerificationAction.Unverify
            : VerificationAction.Verify;
        setActionError(null);
        authedRequest<AdminScout>(
            `/admin/scouts/${scout.id}/verification`,
            session.access_token,
            {
                method: "POST",
                body: JSON.stringify({ action }),
            },
        )
            .then(load)
            .catch(() => setActionError("That didn't work. Try again."));
    }

    if (error) {
        return <p role="alert">{error}</p>;
    }
    if (!session || !scouts) {
        return <p>Loading...</p>;
    }

    // The counts on the chips, and the Scouts for the chip that is on, filtered by the search text
    const waitingCount = scouts.filter((scout) => !scout.is_verified).length;
    const verifiedCount = scouts.length - waitingCount;
    const shown = filterScouts(scouts, showVerified, query);

    return (
        <section className="wide-page">
            <header className="home-header">
                <h1>Scout verification</h1>
                <p>
                    Confirm each Scout is officially registered with Persekutuan
                    Pengakap Malaysia. Verified Scouts unlock their badges.
                </p>
            </header>

            {/* The chips on the left and the search box on the right, like the badge catalog */}
            <div className="catalog-toolbar">
                <div className="tags">
                    <button
                        type="button"
                        className={showVerified ? "chip" : "chip chip-active"}
                        aria-pressed={!showVerified}
                        onClick={() => setShowVerified(false)}
                    >
                        Waiting ({waitingCount})
                    </button>
                    <button
                        type="button"
                        className={showVerified ? "chip chip-active" : "chip"}
                        aria-pressed={showVerified}
                        onClick={() => setShowVerified(true)}
                    >
                        Verified ({verifiedCount})
                    </button>
                </div>
                <input
                    type="search"
                    className="catalog-search"
                    placeholder="Search by Scout"
                    aria-label="Search by Scout"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                />
            </div>

            {shown.length === 0 && <p>No Scouts match.</p>}
            {shown.length > 0 && (
                <div className="table-wrap">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th scope="col">Scout</th>
                                <th scope="col" className="table-actions">
                                    Decision
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {shown.map((scout) => (
                                <tr key={scout.id}>
                                    <td>
                                        <div className="scout-identity">
                                            <span className="scout-name">
                                                {scout.full_name}
                                            </span>
                                            <VerificationIcon
                                                verified={scout.is_verified}
                                            />
                                        </div>
                                    </td>
                                    <td className="table-actions">
                                        <button
                                            type="button"
                                            className={
                                                scout.is_verified
                                                    ? "delete-button"
                                                    : undefined
                                            }
                                            onClick={() => change(scout)}
                                        >
                                            {scout.is_verified
                                                ? "Unverify"
                                                : "Verify"}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {actionError && <p role="alert">{actionError}</p>}
        </section>
    );
}
