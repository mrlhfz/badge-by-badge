import { describe, expect, it } from "vitest";
import { filterBadges, filterScouts, filterTroop } from "./filters";

const scouts = [
    { full_name: "Aiman Razak", is_verified: false },
    { full_name: "Bella Tan", is_verified: true },
    { full_name: "Chandran Raj", is_verified: false },
];

describe("filterScouts", () => {
    it("keeps only the waiting Scouts on the waiting chip", () => {
        const names = filterScouts(scouts, false, "").map((s) => s.full_name);
        expect(names).toEqual(["Aiman Razak", "Chandran Raj"]);
    });

    it("keeps only the verified Scouts on the verified chip", () => {
        const names = filterScouts(scouts, true, "").map((s) => s.full_name);
        expect(names).toEqual(["Bella Tan"]);
    });

    it("matches names ignoring case", () => {
        expect(filterScouts(scouts, false, "AIMAN")).toHaveLength(1);
    });

    it("ignores spaces around the search text", () => {
        expect(filterScouts(scouts, false, "  raj  ")).toHaveLength(1);
    });

    it("does not show a Scout from the other chip, even if the name matches", () => {
        expect(filterScouts(scouts, false, "Bella")).toEqual([]);
    });
});

describe("filterTroop", () => {
    it("returns everyone for an empty search", () => {
        expect(filterTroop(scouts, "")).toHaveLength(3);
    });

    it("matches part of a name, ignoring case", () => {
        const names = filterTroop(scouts, "ra").map((s) => s.full_name);
        expect(names).toEqual(["Aiman Razak", "Chandran Raj"]);
    });

    it("returns nothing when no name matches", () => {
        expect(filterTroop(scouts, "zzz")).toEqual([]);
    });
});

describe("filterBadges", () => {
    const badges = [
        { name: "Camping", deleted_at: "2026-01-01T00:00:00Z" },
        { name: "Campfire", deleted_at: null },
        { name: "Knots", deleted_at: null },
    ];

    it("puts deleted badges last", () => {
        const names = filterBadges(badges, "").map((b) => b.name);
        expect(names).toEqual(["Campfire", "Knots", "Camping"]);
    });

    it("matches names ignoring case and keeps deleted ones last", () => {
        const names = filterBadges(badges, "CAMP").map((b) => b.name);
        expect(names).toEqual(["Campfire", "Camping"]);
    });
});
