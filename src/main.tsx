import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import "./index.css";

import { RoleProvider } from "@/lib/role-context";
import Layout from "@/components/Layout";
import CalendarDashboardPage from "@/pages/CalendarDashboardPage";
import DayDetailPage from "@/pages/DayDetailPage";
import TaskCompletionPage from "@/pages/TaskCompletionPage";
import ApprovalsPage from "@/pages/ApprovalsPage";
import KpiDashboardPage from "@/pages/KpiDashboardPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RoleProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<CalendarDashboardPage />} />
            <Route path="day/:date" element={<DayDetailPage />} />
            <Route path="task/:taskId" element={<TaskCompletionPage />} />
            <Route path="approvals" element={<ApprovalsPage />} />
            <Route path="kpis" element={<KpiDashboardPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </RoleProvider>
  </StrictMode>
);
