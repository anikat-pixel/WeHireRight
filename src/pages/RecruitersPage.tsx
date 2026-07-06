import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import AddRecruiterModal from "../components/ui/AddRecruiterModal";

export default function RecruitersPage() {
  const [recruiters, setRecruiters] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    loadRecruiters();
  }, []);

  async function loadRecruiters() {
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name, email, role");

    if (data) setRecruiters(data);
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Recruiters</h1>

        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
        >
          + Add Recruiter
        </button>
      </div>

      <table className="w-full border">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
          </tr>
        </thead>

        <tbody>
          {recruiters.map((r) => (
            <tr key={r.id}>
              <td>{r.full_name}</td>
              <td>{r.email}</td>
              <td>{r.role}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <AddRecruiterModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onRecruiterAdded={loadRecruiters}
      />
    </div>
  );
}