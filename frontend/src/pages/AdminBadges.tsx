import { Fragment, useEffect, useState, type FormEvent } from "react";
import type { AdminBadge, Catalog } from "../api/types";
import AdminRequirements from "../components/AdminRequirements";
import { BadgeKind } from "../enums";
import { authedRequest } from "../lib/api";
import { filterBadges } from "../lib/filters";
import { useAuth } from "../lib/useAuth";

// The dropdown option that shows the badges of every level at once
const ALL_LEVELS = "all";

// The badge catalog: a level dropdown and a search box above a table of badges
export default function AdminBadges() {
    const { session } = useAuth();
    const [catalog, setCatalog] = useState<Catalog | null>(null);
    const [levelId, setLevelId] = useState("");
    const [badges, setBadges] = useState<AdminBadge[]>([]);
    const [editing, setEditing] = useState<AdminBadge | null>(null);
    // The badge whose requirements panel is open, if any
    const [openBadgeId, setOpenBadgeId] = useState<string | null>(null);
    // Whether the form for a new badge is open
    const [creating, setCreating] = useState(false);
    // Goes up after a save or delete, so the badges load again for the same level
    const [reloadKey, setReloadKey] = useState(0);
    // The search text, matched against badge names
    const [query, setQuery] = useState("");
    // Page-level error for loading failures; actionError for a save or delete that failed
    const [error, setError] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);

    // Load the levels and streams, and pick the first level
    useEffect(() => {
        if (!session) {
            return;
        }
        authedRequest<Catalog>("/admin/badges/catalog", session.access_token)
            .then((loaded) => {
                setCatalog(loaded);
                setLevelId(loaded.levels[0]?.id ?? "");
            })
            .catch(() => setError("Could not load levels"));
    }, [session]);

    // Load the badges whenever the level changes, or reloadKey goes up after a save or delete
    useEffect(() => {
        if (!session || !catalog || !levelId) {
            return;
        }
        // Set by the cleanup below when a newer load starts, so an older answer is thrown away
        let ignore = false;
        // Leaving out level_id asks for every level's badges in one request
        const path =
            levelId === ALL_LEVELS
                ? "/admin/badges"
                : `/admin/badges?level_id=${levelId}`;
        authedRequest<AdminBadge[]>(path, session.access_token)
            .then((list) => {
                if (!ignore) {
                    setBadges(list);
                }
            })
            .catch(() => {
                // A failed reload keeps the list on screen; only the levels failing replaces the page
                if (!ignore) {
                    setActionError("Could not load badges. Try again.");
                }
            });
        return () => {
            ignore = true;
        };
    }, [session, catalog, levelId, reloadKey]);

    // Switching level closes any open panel; the effect above loads that level's badges
    function changeLevel(level: string) {
        setLevelId(level);
        setEditing(null);
        setOpenBadgeId(null);
    }

    // Run an API call, then reload the level; show a message if it fails
    async function run(call: () => Promise<unknown>) {
        setActionError(null);
        try {
            await call();
            setEditing(null);
            setCreating(false);
            // Going up by one makes the loading effect run again
            setReloadKey((key) => key + 1);
        } catch {
            // Keep the list on screen, and show the message above it
            setActionError(
                "That didn't work. Check the details and try again.",
            );
        }
    }

    // Create a new badge from the form, using the same fields as an edit
    function create(form: BadgeForm) {
        if (!session) {
            return;
        }
        run(() =>
            authedRequest<AdminBadge>("/admin/badges", session.access_token, {
                method: "POST",
                body: toBody(form),
            }),
        );
    }

    function remove(badge: AdminBadge) {
        // Confirm before a soft delete, since the badge disappears from Scouts' screens
        if (!session || !window.confirm(`Delete "${badge.name}"?`)) {
            return;
        }
        run(() =>
            authedRequest<void>(
                `/admin/badges/${badge.id}`,
                session.access_token,
                {
                    method: "DELETE",
                },
            ),
        );
    }

    function save(badge: AdminBadge, form: BadgeForm) {
        if (!session) {
            return;
        }
        run(() =>
            authedRequest<AdminBadge>(
                `/admin/badges/${badge.id}`,
                session.access_token,
                {
                    method: "PATCH",
                    body: toBody(form),
                },
            ),
        );
    }

    if (error) {
        return <p role="alert">{error}</p>;
    }
    if (!catalog) {
        return <p>Loading...</p>;
    }

    // Badges matching the search text, with deleted ones last
    const shown = filterBadges(badges, query);
    // The name of a badge's level, for the Level column
    function levelNameOf(id: string): string {
        return catalog?.levels.find((level) => level.id === id)?.name ?? "";
    }
    // The form's default level: the chosen one, or the first level when "All levels" is on
    const formLevelId =
        levelId === ALL_LEVELS ? (catalog.levels[0]?.id ?? "") : levelId;

    return (
        <section className="wide-page">
            <header className="home-header">
                {/* The title and the add button sit on one line */}
                <div className="catalog-heading">
                    <h1>Badge catalog</h1>
                    <button type="button" onClick={() => setCreating(true)}>
                        + Add badge
                    </button>
                </div>
                <p>Each badge belongs to exactly one level.</p>
            </header>

            {/* The level dropdown on the left, the search box on the right */}
            <div className="catalog-toolbar">
                <select
                    className="level-select"
                    aria-label="Level"
                    value={levelId}
                    onChange={(e) => changeLevel(e.target.value)}
                >
                    <option value={ALL_LEVELS}>All levels</option>
                    {catalog.levels.map((level) => (
                        <option key={level.id} value={level.id}>
                            {level.name}
                        </option>
                    ))}
                </select>
                <div className="search-box">
                    <input
                        type="search"
                        className="catalog-search"
                        placeholder="Search badges"
                        aria-label="Search badges"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                    />
                    {/* A search icon at the right end of the input, using the same shape as the Lucide icon */}
                    <svg
                        className="search-icon"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <circle cx="11" cy="11" r="8" />
                        <path d="m21 21-4.3-4.3" />
                    </svg>
                </div>
            </div>

            {creating && (
                <div className="progress-card">
                    <p className="eyebrow">New badge</p>
                    <BadgeEditForm
                        catalog={catalog}
                        defaultLevelId={formLevelId}
                        onSave={create}
                        onCancel={() => setCreating(false)}
                    />
                </div>
            )}
            {actionError && <p role="alert">{actionError}</p>}

            {shown.length === 0 && <p>No badges match.</p>}
            {shown.length > 0 && (
                <div className="table-wrap">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th scope="col">Image</th>
                                <th scope="col">Badge</th>
                                <th scope="col">Level</th>
                                <th scope="col">Requirements</th>
                                <th scope="col">Counts toward</th>
                                <th scope="col" className="table-actions">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {shown.map((badge) => (
                                // A fragment holds the badge's row, then its panels, which open below it
                                <Fragment key={badge.id}>
                                    <tr>
                                        <td>
                                            {/* Grey placeholder until badges have pictures */}
                                            <div
                                                className="badge-thumb"
                                                aria-hidden="true"
                                            />
                                        </td>
                                        <td>
                                            {badge.deleted_at ? (
                                                <span className="badge-name">
                                                    {badge.name}{" "}
                                                    <span className="tag tag-locked">
                                                        Deleted
                                                    </span>
                                                </span>
                                            ) : (
                                                // The name opens the requirements panel below the row
                                                <button
                                                    type="button"
                                                    className="name-button"
                                                    aria-expanded={
                                                        openBadgeId === badge.id
                                                    }
                                                    onClick={() =>
                                                        setOpenBadgeId(
                                                            openBadgeId ===
                                                                badge.id
                                                                ? null
                                                                : badge.id,
                                                        )
                                                    }
                                                >
                                                    {badge.name}
                                                </button>
                                            )}
                                        </td>
                                        <td>{levelNameOf(badge.level_id)}</td>
                                        <td>{badge.requirement_count}</td>
                                        <td>{badge.top_award}</td>
                                        <td className="table-actions">
                                            {!badge.deleted_at && (
                                                <div className="scout-actions">
                                                    {/* A square-pen icon for editing, as on the old screen */}
                                                    <button
                                                        type="button"
                                                        className="pen-button"
                                                        onClick={() =>
                                                            setEditing(badge)
                                                        }
                                                        aria-label="Edit"
                                                        title="Edit"
                                                    >
                                                        <svg
                                                            width="20"
                                                            height="20"
                                                            viewBox="0 0 24 24"
                                                            fill="none"
                                                            stroke="currentColor"
                                                            strokeWidth="2"
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            aria-hidden="true"
                                                        >
                                                            <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                                            <path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z" />
                                                        </svg>
                                                    </button>
                                                    {/* A trash icon for deleting */}
                                                    <button
                                                        type="button"
                                                        className="trash-button"
                                                        onClick={() =>
                                                            remove(badge)
                                                        }
                                                        aria-label="Delete"
                                                        title="Delete"
                                                    >
                                                        <svg
                                                            width="20"
                                                            height="20"
                                                            viewBox="0 0 24 24"
                                                            fill="none"
                                                            stroke="currentColor"
                                                            strokeWidth="2"
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            aria-hidden="true"
                                                        >
                                                            <path d="M3 6h18" />
                                                            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                                                            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                                                            <path d="M10 11v6" />
                                                            <path d="M14 11v6" />
                                                        </svg>
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                    {session && openBadgeId === badge.id && (
                                        <tr>
                                            <td colSpan={6}>
                                                <AdminRequirements
                                                    badgeId={badge.id}
                                                    token={session.access_token}
                                                    // Reload the badges so the Requirements column stays current
                                                    onCountChanged={() =>
                                                        setReloadKey(
                                                            (key) => key + 1,
                                                        )
                                                    }
                                                />
                                            </td>
                                        </tr>
                                    )}
                                    {editing?.id === badge.id && (
                                        <tr>
                                            <td colSpan={6}>
                                                <BadgeEditForm
                                                    badge={badge}
                                                    catalog={catalog}
                                                    defaultLevelId={formLevelId}
                                                    onSave={(form) =>
                                                        save(badge, form)
                                                    }
                                                    onCancel={() =>
                                                        setEditing(null)
                                                    }
                                                />
                                            </td>
                                        </tr>
                                    )}
                                </Fragment>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}

// The values the edit form holds while it's open
type BadgeForm = {
    level_id: string;
    stream_id: string;
    name: string;
    description: string;
    sort_order: string;
    kind: BadgeKind;
    path_row: string;
};

// The request body for creating or saving a badge from the form
function toBody(form: BadgeForm): string {
    return JSON.stringify({
        level_id: form.level_id,
        stream_id: form.stream_id || null,
        name: form.name,
        description: form.description,
        sort_order: Number(form.sort_order),
        kind: form.kind,
        path_row: form.path_row ? Number(form.path_row) : null,
    });
}

type FormProps = {
    // Missing when the form is for a new badge
    badge?: AdminBadge;
    catalog: Catalog;
    // The level a new badge starts on, taken from the dropdown
    defaultLevelId: string;
    onSave: (form: BadgeForm) => void;
    onCancel: () => void;
};

// Edit form for one badge; the level and stream can be changed here
function BadgeEditForm({
    badge,
    catalog,
    defaultLevelId,
    onSave,
    onCancel,
}: FormProps) {
    const [form, setForm] = useState<BadgeForm>({
        level_id: badge?.level_id ?? defaultLevelId,
        stream_id: badge?.stream_id ?? "",
        name: badge?.name ?? "",
        description: badge?.description ?? "",
        sort_order: badge ? String(badge.sort_order) : "",
        kind: badge?.kind ?? BadgeKind.Skill,
        path_row: badge?.path_row ? String(badge.path_row) : "",
    });

    function update(field: keyof BadgeForm, value: string) {
        setForm((current) => ({ ...current, [field]: value }));
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        onSave(form);
    }

    return (
        <form className="badge-form" onSubmit={submit}>
            <div className="form-grid">
                <label>
                    Name
                    <input
                        value={form.name}
                        onChange={(e) => update("name", e.target.value)}
                        required
                    />
                </label>
                <label>
                    Description
                    <input
                        value={form.description}
                        onChange={(e) => update("description", e.target.value)}
                    />
                </label>
                <label>
                    Order
                    <input
                        type="number"
                        value={form.sort_order}
                        onChange={(e) => update("sort_order", e.target.value)}
                        required
                    />
                </label>
                <label>
                    Kind
                    <select
                        value={form.kind}
                        onChange={(e) => update("kind", e.target.value)}
                    >
                        <option value={BadgeKind.Compulsory}>Compulsory</option>
                        <option value={BadgeKind.Skill}>Skill</option>
                    </select>
                </label>
                <label>
                    Path row (1 to 7)
                    <input
                        type="number"
                        min={1}
                        max={7}
                        value={form.path_row}
                        onChange={(e) => update("path_row", e.target.value)}
                    />
                </label>
                <label>
                    Level
                    <select
                        value={form.level_id}
                        onChange={(e) => update("level_id", e.target.value)}
                    >
                        {catalog.levels.map((level) => (
                            <option key={level.id} value={level.id}>
                                {level.name}
                            </option>
                        ))}
                    </select>
                </label>
                <label>
                    Stream
                    <select
                        value={form.stream_id}
                        onChange={(e) => update("stream_id", e.target.value)}
                    >
                        <option value="">All streams</option>
                        {catalog.streams.map((stream) => (
                            <option key={stream.id} value={stream.id}>
                                {stream.name}
                            </option>
                        ))}
                    </select>
                </label>
            </div>
            <div className="form-actions">
                <button type="submit">Save</button>
                <button
                    type="button"
                    className="outline-button"
                    onClick={onCancel}
                >
                    Cancel
                </button>
            </div>
        </form>
    );
}
