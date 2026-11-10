type Props = {
    // The card's caption, as in the wireframe
    label: string;
};

// A summary card whose count is not in the data yet: it shows a dash instead of a number
export default function PlaceholderStatCard({ label }: Props) {
    return (
        <div className="stat-card">
            <p>{label}</p>
            <p className="stat-value" aria-label="Not available yet">
                —
            </p>
        </div>
    );
}
