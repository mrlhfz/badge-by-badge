import { Navigate, useParams } from "react-router";

// Sends an old /leader/scouts/:scoutId link to the same Scout under /troop
export default function LeaderScoutRedirect() {
    const { scoutId } = useParams();
    return <Navigate to={`/troop/scouts/${scoutId}`} replace />;
}
