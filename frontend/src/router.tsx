import { createBrowserRouter, Navigate } from "react-router";
import LeaderScoutRedirect from "./components/LeaderScoutRedirect";
import RequireAuth from "./components/RequireAuth";
import RequireRole from "./components/RequireRole";
import { Role } from "./enums";
import Layout from "./layout/Layout";
import AdminBadges from "./pages/AdminBadges";
import AdminHomePage from "./pages/AdminHome";
import AdminScouts from "./pages/AdminScouts";
import BadgeDetail from "./pages/BadgeDetail";
import Home from "./pages/Home";
import LeaderLog from "./pages/LeaderLog";
import LeaderPending from "./pages/LeaderPending";
import LeaderScout from "./pages/LeaderScout";
import LeaderTroop from "./pages/LeaderTroop";
import Login from "./pages/Login";
import NotFound from "./pages/NotFound";

export const router = createBrowserRouter([
    {
        path: "/",
        element: <Layout />,
        children: [
            { path: "login", element: <Login /> },
            {
                // Everything inside this group needs a signed-in user
                element: <RequireAuth />,
                children: [
                    { index: true, element: <Home /> },
                    { path: "badges/:badgeId", element: <BadgeDetail /> },
                    {
                        // Admin screens: only Admins get through
                        element: <RequireRole allowed={[Role.Admin]} />,
                        children: [
                            { path: "admin", element: <AdminHomePage /> },
                            { path: "admin/badges", element: <AdminBadges /> },
                            { path: "admin/scouts", element: <AdminScouts /> },
                        ],
                    },
                    {
                        // Leader screens: only Leaders get through
                        element: <RequireRole allowed={[Role.Leader]} />,
                        children: [
                            { path: "troop", element: <LeaderTroop /> },
                            {
                                path: "troop/pending",
                                element: <LeaderPending />,
                            },
                            { path: "troop/log", element: <LeaderLog /> },
                            {
                                path: "troop/scouts/:scoutId",
                                element: <LeaderScout />,
                            },
                        ],
                    },
                ],
            },
            // Old Leader bookmarks go to the same screen under /troop
            {
                path: "leader/pending",
                element: <Navigate to="/troop/pending" replace />,
            },
            {
                path: "leader/log",
                element: <Navigate to="/troop/log" replace />,
            },
            { path: "leader/scouts/:scoutId", element: <LeaderScoutRedirect /> },
            // Any other old Leader URL lands on the troop screen
            { path: "leader/*", element: <Navigate to="/troop" replace /> },
            { path: "*", element: <NotFound /> },
        ],
    },
]);
