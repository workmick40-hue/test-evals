import * as fuzz from "fuzzball";
import type { ClinicalRecord } from "@healos/shared"; // Assuming you linked packages
 // Assuming you linked packages

// Helper: Calculate Set F1 Score (Used for arrays like medications)
function calculateF1(predicted: string[], gold: string[]): number {
  if (predicted.length === 0 && gold.length === 0) return 1;
  if (predicted.length === 0 || gold.length === 0) return 0;

  let truePositives = 0;
  
  // A simple exact match for this example. For production, use fuzzy matching here too.
  for (const p of predicted) {
    if (gold.some(g => g.toLowerCase() === p.toLowerCase())) {
      truePositives++;
    }
  }

  const precision = truePositives / predicted.length;
  const recall = truePositives / gold.length;

  if (precision + recall === 0) return 0;
  return (2 * precision * recall) / (precision + recall);
}

export function evaluateCase(predicted: ClinicalRecord, gold: ClinicalRecord, transcriptText: string) {
  // 1. Chief Complaint (Fuzzy Match > 80% is a pass)
  const ccScore = fuzz.ratio(predicted.chief_complaint, gold.chief_complaint) > 80 ? 1 : 0;

  // 2. Vitals (Exact, with 0.2 tolerance for temp)
  let vitalsCorrect = 0;
  let vitalsTotal = 4;
  if (predicted.vitals.bp === gold.vitals.bp) vitalsCorrect++;
  if (predicted.vitals.hr === gold.vitals.hr) vitalsCorrect++;
  if (predicted.vitals.spo2 === gold.vitals.spo2) vitalsCorrect++;
  
  // Temperature tolerance logic
  if (predicted.vitals.temp_f !== null && gold.vitals.temp_f !== null) {
    if (Math.abs(predicted.vitals.temp_f - gold.vitals.temp_f) <= 0.2) vitalsCorrect++;
  } else if (predicted.vitals.temp_f === gold.vitals.temp_f) {
    vitalsCorrect++;
  }

  // 3. Medications (Flatten to strings for F1)
  const predMeds = predicted.medications.map((m: { name: any; dose: any; frequency: any; }) => `${m.name} ${m.dose} ${m.frequency}`);
  const goldMeds = gold.medications.map((m: { name: any; dose: any; frequency: any; }) => `${m.name} ${m.dose} ${m.frequency}`);
  const medsF1 = calculateF1(predMeds, goldMeds);

  // 4. Hallucination Check (Grounding)
  let hallucinationCount = 0;
  for (const med of predicted.medications) {
    // If the medication name isn't anywhere in the raw text, it's a hallucination
    if (!transcriptText.toLowerCase().includes(med.name.toLowerCase())) {
      hallucinationCount++;
    }
  }

  return {
    scores: {
      chiefComplaint: ccScore,
      vitals: vitalsCorrect / vitalsTotal,
      medicationsF1: medsF1
    },
    hallucinationCount
  };
}