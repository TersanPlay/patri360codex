import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { ProtectedRoute } from "./components/layout/ProtectedRoute";
import { AuditPage } from "./pages/AuditPage";
import { BackupsPage } from "./pages/BackupsPage";
import { AssetDetailPage } from "./pages/AssetDetailPage";
import { AssetWizardPage } from "./pages/AssetWizardPage";
import { AssetsPage } from "./pages/AssetsPage";
import { CategoriesPage } from "./pages/CategoriesPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DepartmentAssetsPage } from "./pages/DepartmentAssetsPage";
import { DepartmentsPage } from "./pages/DepartmentsPage";
import { DesignSystemPage } from "./pages/DesignSystemPage";
import { InventoriesPage } from "./pages/InventoriesPage";
import { InventoriesV2Page } from "./pages/InventoriesV2Page";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { MaintenancePage } from "./pages/MaintenancePage";
import { QRCodesPage } from "./pages/QRCodesPage";
import { ReportsPage } from "./pages/ReportsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TransfersPage } from "./pages/TransfersPage";
import { UsersPage } from "./pages/UsersPage";

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/design-system" element={<DesignSystemPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/app/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="departamentos" element={<DepartmentsPage />} />
        <Route path="departamentos/:id/bens" element={<DepartmentAssetsPage />} />
        <Route path="bens" element={<AssetsPage />} />
        <Route path="bens/novo" element={<AssetWizardPage />} />
        <Route path="bens/:id" element={<AssetDetailPage />} />
        <Route path="categorias" element={<CategoriesPage />} />
        <Route path="qrcodes" element={<QRCodesPage />} />
        <Route path="transferencias" element={<TransfersPage />} />
        <Route path="manutencoes" element={<MaintenancePage />} />
        <Route path="inventarios" element={<InventoriesPage />} />
        <Route path="inventarios2" element={<InventoriesV2Page />} />
        <Route path="relatorios" element={<ReportsPage />} />
        <Route path="auditoria" element={<AuditPage />} />
        <Route path="usuarios" element={<UsersPage />} />
        <Route path="backups" element={<BackupsPage />} />
        <Route path="configuracoes" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
