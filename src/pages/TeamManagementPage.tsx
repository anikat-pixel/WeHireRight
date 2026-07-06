export function TeamManagementPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Team Management</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        <div className="rounded-xl bg-slate-800 p-6">
          <h2 className="text-xl font-bold text-white">
            👑 Founder Team
          </h2>

          <p className="text-slate-300 mt-2">
            Team Leader: Anika
          </p>

          <div className="mt-6">
            <h3 className="font-semibold text-white">
              Recruiters
            </h3>

            <div className="mt-2 text-slate-300">
              No recruiters assigned
            </div>
          </div>

          <div className="mt-6">
            <h3 className="font-semibold text-white">
              Freelancers
            </h3>

            <div className="mt-2 text-slate-300">
              No freelancers assigned
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-slate-800 p-6">
          <h2 className="text-xl font-bold text-white">
            👤 Anusha Team
          </h2>

          <p className="text-slate-300 mt-2">
            Team Leader: Anusha
          </p>

          <div className="mt-6">
            Recruiters will appear here.
          </div>
        </div>

        <div className="rounded-xl bg-slate-800 p-6">
          <h2 className="text-xl font-bold text-white">
            👤 Hameed Team
          </h2>

          <p className="text-slate-300 mt-2">
            Team Leader: Hameed
          </p>

          <div className="mt-6">
            Recruiters will appear here.
          </div>
        </div>

      </div>
    </div>
  )
}