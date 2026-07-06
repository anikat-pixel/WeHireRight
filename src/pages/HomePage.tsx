import { LoadingSpinner } from "../components/ui/LoadingSpinner";
import { UnifiedDashboard } from "./UnifiedDashboard";
import { useAuth } from "../contexts/AuthContext";
export function HomePage() {
  const { profile, loading } = useAuth()

  if (loading || !profile) {
    return <LoadingSpinner />
  }

  return <UnifiedDashboard />
}