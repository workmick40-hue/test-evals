import pLimit from "p-limit";
import fs from "fs";
import { extractClinicalData } from "llm"; // Your LLM wrapper
import { evaluateCase } from "./services/evaluate.service";
import { ClinicalRecordSchema } from "@healos/shared";
import { db } from "@test-evals/db"; // Your initialized drizzle instance
import { runs, runResults } from "@test-evals/db/schema";
import { eq, sql } from "drizzle-orm";
import schemaJson from "./schema.json"; // Your JSON schema for the LLM promp

const limit = pLimit(5);

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

async function processTranscript(transcriptId: string, text: string, goldJson: any, strategy: string) {

  try {
    const prompt = strategy === "zero_shot" ? "You are a doctor..." : "Some other prompt...";
    const extraction = await extractClinicalData(text, prompt, schemaJson, ClinicalRecordSchema);
    
    // Evaluate it
    const evalResult = evaluateCase(extraction.data, goldJson, text);
    
    // Save to DB here 
    async function saveResultToDb(
    runId: string, 
    transcriptId: string, 
    extraction: any, 
    evalResult: any, 
    cost: number
    ) {
    await db.insert(runResults).values({
        runId: runId,
        transcriptId: transcriptId,
        isSchemaValid: true, 
        hallucinationCount: evalResult.hallucinationCount,
        scores: evalResult.scores,
        prediction: extraction.data, 
    });

    await db
        .update(runs)
        .set({
        totalCostUsd: sql`${runs.totalCostUsd} + ${cost.toString()}`
        })
        .where(eq(runs.id, runId));
    }

    return evalResult;

  } catch (error: any) {
    // RATE LIMIT BACKOFF
    if (error.status === 429) {
      console.warn(`[429 Rate Limit] Backing off for 5 seconds on ${transcriptId}...`);
      await sleep(5000);
      return processTranscript(transcriptId, text, goldJson, strategy); // Retry
    }
    throw error;
  }
}

async function runEvalCLI(strategy: string) {
  console.log(`Starting Eval Run with strategy: ${strategy}`);
  
  // 1. Load transcripts (Mocked for CLI example)
  const files = fs.readdirSync("./data/transcripts");
  
  // 2. Map them through our concurrency limiter
  const tasks = files.map(file => {
    return limit(async () => {
      const text = fs.readFileSync(`./data/transcripts/${file}`, "utf-8");
      const gold = JSON.parse(fs.readFileSync(`./data/gold/${file.replace('.txt', '.json')}`, "utf-8"));
      
      console.log(`Processing ${file}...`);
      return await processTranscript(file, text, gold, strategy);
    });
  });

  // 3. Execute
  const results = await Promise.all(tasks);
  
  // 4. Print summary
  console.log("RUN COMPLETE.");
  console.table(results.map(r => r.scores));
}

// Simple CLI trigger
const args = process.argv.slice(2);
const strategyArg = args.find(a => a.startsWith("--strategy="));
if (strategyArg) {
  const strategy = strategyArg.split("=")[1];
  if (strategy) {
    runEvalCLI(strategy);
  }
}