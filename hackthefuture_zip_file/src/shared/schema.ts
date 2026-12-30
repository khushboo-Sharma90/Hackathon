import { z } from 'zod';
import {
  API_ERROR_CODES,
  FIELD_KEYS,
  MAX_INPUT_LENGTH,
  SCOPE_CHANGE_LABELS,
  STATUSES,
} from './types.ts';

export const fieldKeySchema = z.enum(FIELD_KEYS);

export const scopeChangeLabelSchema = z.enum(SCOPE_CHANGE_LABELS);

export const statusSchema = z.enum(STATUSES);

export const analyzeRequestSchema = z.object({
  mode: z
    .enum(['analyze', 'reply_check', 'scope_check', 'suggest_questions'])
    .optional(),
  text: z
    .string()
    .trim()
    .min(1, 'Please paste a client message before analyzing.')
    .max(
      MAX_INPUT_LENGTH,
      `Message must be ${MAX_INPUT_LENGTH.toLocaleString()} characters or fewer.`,
    ),
  currentBrief: z
    .array(
      z.object({
        field: fieldKeySchema,
        status: statusSchema,
        value: z.string(),
      }),
    )
    .optional(),
  existingQuestions: z.array(z.string()).optional(),
});

export const aiSuggestQuestionsResponseSchema = z.object({
  questions: z
    .array(
      z.object({
        field: fieldKeySchema,
        text: z.string().trim().min(1),
      }),
    )
    .max(5),
});

export const aiReplyProposalSchema = z.object({
  field: fieldKeySchema,
  newValue: z.string().trim().min(1),
  quote: z.string().nullable(),
  note: z.string(),
});

export const aiReplyCheckResponseSchema = z.object({
  proposals: z.array(aiReplyProposalSchema),
});

export const aiScopeChangeItemSchema = z.object({
  label: scopeChangeLabelSchema,
  field: fieldKeySchema.nullable(),
  summary: z.string().trim().min(1),
  newValue: z.string().nullable(),
  quote: z.string().nullable(),
  note: z.string(),
});

export const aiScopeCheckResponseSchema = z.object({
  changes: z.array(aiScopeChangeItemSchema),
});

export const aiPointSchema = z.object({
  field: fieldKeySchema,
  status: statusSchema,
  value: z.string().nullable(),
  quote: z.string().nullable(),
  note: z.string(),
});

export const aiQuestionSchema = z.object({
  field: fieldKeySchema,
  text: z.string().trim().min(1),
  priority: z.number().int().positive(),
});

/**
 * Validates the JSON returned by the AI model.
 * Unknown properties (e.g., if the model tries to return `score`, `verified`, or `span`)
 * are stripped by Zod so only trusted code computes those fields.
 */
export const aiAnalysisSchema = z.object({
  projectTitle: z.string().trim().min(1),
  points: z.array(aiPointSchema),
  questions: z.array(aiQuestionSchema).max(5),
});

export const apiErrorCodeSchema = z.enum(API_ERROR_CODES);

export const apiErrorResponseSchema = z.object({
  error: z.object({
    code: apiErrorCodeSchema,
    message: z.string(),
  }),
});

export type AnalyzeRequestInput = z.infer<typeof analyzeRequestSchema>;
export type AiPointOutput = z.infer<typeof aiPointSchema>;
export type AiQuestionOutput = z.infer<typeof aiQuestionSchema>;
export type AiAnalysisOutput = z.infer<typeof aiAnalysisSchema>;
