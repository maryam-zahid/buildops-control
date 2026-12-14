export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 px-6 py-12 text-white">
      <div className="mx-auto flex min-h-[85vh] max-w-5xl flex-col justify-center">

        <h1 className="text-5xl font-bold tracking-tight sm:text-7xl">
          BuildOps
          <span className="text-amber-400"> Control</span>
        </h1>

        <p className="mt-6 max-w-3xl text-lg leading-relaxed text-slate-300">
          An integrated construction site management and control
          system with explainable task readiness and delay
          traceability.
        </p>

        <div className="mt-12 grid gap-4 sm:grid-cols-3">

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-xl font-semibold">
              Project Planning
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Manage construction projects, phases, tasks,
              dependencies and schedules.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-xl font-semibold">
              Site Execution
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Connect assigned work with daily site reports
              and verified construction progress.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-xl font-semibold">
              Project Control
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Monitor schedules, materials, costs,
              task readiness and project delays.
            </p>
          </div>

        </div>

        <div className="mt-10 flex items-center gap-3 text-sm text-slate-400">
          <span className="h-3 w-3 rounded-full bg-green-500" />
          Project foundation — Development environment
        </div>

      </div>
    </main>
  );
}