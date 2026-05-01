import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";

import { authClient } from "@/lib/auth-client";

import Dashboard from "./dashboard";

type Run = {
  id: string;
  strategy: string;
  model: string;
  status: string;
  totalCostUsd: string;
  createdAt: string;
};

// Fetch the data directly in the Server Component
async function getRuns(): Promise<Run[]> {
  const res = await fetch("http://localhost:3000/api/runs", { cache: "no-store" });
  if (!res.ok) return [];
  return res.json();
}

export default async function DashboardPage() {
  const session = await authClient.getSession({
    fetchOptions: {
      headers: await headers(),
      throw: true,
    },
  });
  const runs = await getRuns();
  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div>
      <h1>Dashboard</h1>
      <p>Welcome {session.user.name}</p>
      <Dashboard session={session} />
      <div className="max-w-6xl mx-auto p-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Evaluations Dashboard</h1>
        <button className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition">
          + New Eval Run
        </button>
      </div>

      <div className="bg-white shadow-sm rounded-lg border border-gray-200 overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="p-4 text-sm font-semibold text-gray-600">Date</th>
              <th className="p-4 text-sm font-semibold text-gray-600">Model</th>
              <th className="p-4 text-sm font-semibold text-gray-600">Strategy</th>
              <th className="p-4 text-sm font-semibold text-gray-600">Status</th>
              <th className="p-4 text-sm font-semibold text-gray-600">Cost</th>
              <th className="p-4 text-sm font-semibold text-gray-600">Action</th>
            </tr>
          </thead>
          <tbody>
            {runs.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-gray-500">
                  No evaluations run yet. Trigger one from the CLI!
                </td>
              </tr>
            ) : (
              runs.map((run) => (
                <tr key={run.id} className="border-b border-gray-100 hover:bg-gray-50 transition">
                  <td className="p-4 text-sm text-gray-700">
                    {new Date(run.createdAt).toLocaleDateString()}
                  </td>
                  <td className="p-4 text-sm font-medium text-gray-900">{run.model}</td>
                  <td className="p-4 text-sm text-gray-700">
                    <span className="bg-gray-100 text-gray-800 px-2 py-1 rounded-full text-xs font-medium">
                      {run.strategy}
                    </span>
                  </td>
                  <td className="p-4 text-sm">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      run.status === "completed" ? "bg-green-100 text-green-800" : 
                      run.status === "failed" ? "bg-red-100 text-red-800" : 
                      "bg-yellow-100 text-yellow-800"
                    }`}>
                      {run.status.toUpperCase()}
                    </span>
                  </td>
                  <td className="p-4 text-sm text-gray-700">${Number(run.totalCostUsd).toFixed(4)}</td>
                  <td className="p-4 text-sm">
                    <Link 
                      href={`/runs/${run.id}`}
                      className="text-blue-600 hover:text-blue-800 font-medium"
                    >
                      View Results &rarr;
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
    </div>
    
  );
}
