import { z } from "zod";

export const readinessSchema = z.strictObject({
  database: z.enum(["ready", "unavailable"]),
  checkedAt: z.iso.datetime(),
});

export type Readiness = z.infer<typeof readinessSchema>;
