import { z } from 'zod'

/** Texto vazio vale como ausente, e os dois caem no padrão. */
function textOr(fallback: string) {
  return z
    .string()
    .optional()
    .transform((value) => value || fallback)
}

/** Origem de front que a API aceita quando WEB_ORIGIN não é informada. */
export const DEFAULT_WEB_ORIGIN = 'http://localhost:5173'

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  WEB_ORIGIN: z.string().default(DEFAULT_WEB_ORIGIN),
  PORT: textOr('4000'),
  JWT_SECRET: textOr('dev-secret'),
  UPLOAD_DIR: textOr('/tmp/balcao/uploads'),
  TRIAGE_INTERVAL_MS: textOr('2000').transform(Number),
  // Só o texto `openai` liga a IA real. Qualquer outro valor, ou nenhum, fica no modo fake.
  AI_MODE: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
})

export const env = schema.parse(process.env)
