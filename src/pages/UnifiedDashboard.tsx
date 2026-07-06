import { useAuth } from "../contexts/AuthContext";
import { FounderDashboard } from "./FounderDashboard";
import { TeamLeaderDashboard } from "./TeamLeaderDashboard";

export function UnifiedDashboard() {
  const { profile } = useAuth();

  if (!profile) return null;

  switch (profile.role) {
    case "founder":
      return <FounderDashboard />;

   

    case "candidate_relationship_manager":
      return <div>Candidate Relationship Manager Dashboard</div>;

    case "team_leader":
  return <TeamLeaderDashboard />;

    case "recruiter":
      return <div>Recruiter Dashboard</div>;

    case "freelancer":
      return <div>Freelancer Dashboard</div>;

    default:
      return <FounderDashboard />;
  }
}