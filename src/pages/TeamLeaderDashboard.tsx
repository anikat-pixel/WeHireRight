export function TeamLeaderDashboard() {
  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold text-white">
        Team Leader Dashboard
      </h1>

      <div className="grid grid-cols-3 gap-6 mt-8">
        <div className="rounded-xl bg-slate-800 p-6">
          <h2 className="text-xl font-bold">Recruiters</h2>
          <p className="mt-4 text-4xl">0</p>
        </div>

        <div className="rounded-xl bg-slate-800 p-6">
          <h2 className="text-xl font-bold">Freelancers</h2>
          <p className="mt-4 text-4xl">0</p>
        </div>

        <div className="rounded-xl bg-slate-800 p-6">
          <h2 className="text-xl font-bold">Candidates</h2>
          <p className="mt-4 text-4xl">0</p>
        </div>
      </div>
    </div>
  );
}