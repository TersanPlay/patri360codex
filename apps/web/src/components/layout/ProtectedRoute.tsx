import { Navigate, useLocation } from "react-router-dom";
import { Skeleton } from "../ui/Skeleton";
import { useAuth } from "../../context/AuthContext";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper p-6">
        <div className="glass-panel w-full max-w-md p-8">
          <Skeleton lines={4} />
        </div>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return children;
}
