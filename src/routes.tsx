import { LogsPage } from "./pages/LogsPage";
import { PatternBuildPage } from "./pages/PatternBuildPage";
import { PoliciesPage } from "./pages/PoliciesPage";
import { StatusPage } from "./pages/StatusPage";
import { TargetsPage } from "./pages/TargetsPage";

export const updateRoutes = {
  status: <StatusPage />,
  build: <PatternBuildPage />,
  logs: <LogsPage />,
  targets: <TargetsPage />,
  policies: <PoliciesPage />,
};
