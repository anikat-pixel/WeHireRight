import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import AddRecruiterModal from "../components/ui/AddRecruiterModal";
interface Recruiter {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  role: string;
  created_at: string;
}

const ReportsPage: React.FC = () => {
  const [recruiters, setRecruiters] = useState<Recruiter[]>([]);
  const [isAddRecruiterOpen, setIsAddRecruiterOpen] = useState(false);

  const loadRecruiters = async () => {
    const { data, error } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
    if (error) {
      console.error("Error loading recruiters:", error.message);
      return;
    }
    setRecruiters(data as Recruiter[]);
  };

  useEffect(() => {
    loadRecruiters();
  }, []);

  return (
    <div className="recruiters-page">
      <div className="header">
        <h1>Recruiters</h1>
        <button
          className="add-btn"
          onClick={() => setIsAddRecruiterOpen(true)}
        >
          + Add Recruiter
        </button>
      </div>

      <ul className="recruiters-list">
        {recruiters.map((r) => (
          <li key={r.id}>
            <strong>{r.full_name}</strong> — {r.role} — {r.email}
          </li>
        ))}
      </ul>

      <AddRecruiterModal
        isOpen={isAddRecruiterOpen}
        onClose={() => setIsAddRecruiterOpen(false)}
        onRecruiterAdded={loadRecruiters}
      />
    </div>
  );
};

export default ReportsPage;
