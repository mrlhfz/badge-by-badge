// Whether a name contains the search text, ignoring case and spaces around the text
function matchesName(name: string, query: string): boolean {
    return name.toLowerCase().includes(query.trim().toLowerCase());
}

// The Scouts on one Admin chip (verified or waiting) whose name matches the search text
export function filterScouts<
    T extends { full_name: string; is_verified: boolean },
>(scouts: T[], verified: boolean, query: string): T[] {
    return scouts.filter(
        (scout) =>
            scout.is_verified === verified &&
            matchesName(scout.full_name, query),
    );
}

// The Scouts in a Leader's troop whose name matches the search text
export function filterTroop<T extends { full_name: string }>(
    scouts: T[],
    query: string,
): T[] {
    return scouts.filter((scout) => matchesName(scout.full_name, query));
}

// The badges whose name matches the search text, with deleted ones last
// The sort keeps the incoming order within each group
export function filterBadges<
    T extends { name: string; deleted_at: string | null },
>(badges: T[], query: string): T[] {
    return badges
        .filter((badge) => matchesName(badge.name, query))
        .sort((a, b) => Number(!!a.deleted_at) - Number(!!b.deleted_at));
}
