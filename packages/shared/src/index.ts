import { z } from "zod";

// 1. THE ZOD SCHEMA
export const ClinicalRecordSchema = z.object({
  chief_complaint: z.string(),
  vitals: z.object({
    bp: z.string().nullable(),
    hr: z.number().nullable(),
    temp_f: z.number().nullable(),
    spo2: z.number().nullable(),
  }),
  medications: z.array(
    z.object({
      name: z.string(),
      dose: z.string(),
      frequency: z.string(),
      route: z.string(),
    })
  ),
  diagnoses: z.array(
    z.object({
      description: z.string(),
      icd10: z.string().optional(),
    })
  ),
  plan: z.array(z.string()),
  follow_up: z.object({
    interval_days: z.number().nullable(),
    reason: z.string().nullable(),
  }),
});

export type ClinicalRecord = z.infer<typeof ClinicalRecordSchema>;

// 2. THE DTOs
export interface CaseResultDTO {
  transcriptId: string;
  isSchemaValid: boolean;
  hallucinationCount: number;
  scores: {
    chiefComplaint: number; 
    vitals: number;         
    medicationsF1: number;
    diagnosesF1: number;
  };
}

export interface RunDTO {
  id: string;
  strategy: "zero_shot" | "few_shot" | "cot";
  status: "running" | "completed" | "failed";
  totalCostUsd: number;
  results: CaseResultDTO[];
}