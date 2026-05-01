import { NextResponse } from "next/server";
import { db } from "@test-evals/db";
import { runs, runResults } from "@test-evals/db/schema";
import { desc, eq } from "drizzle-orm";

export async function GET() {
  try {
    // Fetch all runs, ordered by newest first
    const allRuns = await db.query.runs.findMany({
      orderBy: [desc(runs.createdAt)],
      with: {
      }
    });

    return NextResponse.json(allRuns);
  } catch (error) {
    console.error("Failed to fetch runs:", error);
    return NextResponse.json({ error: "Failed to load runs" }, { status: 500 });
  }
}