import type { Principal } from "../shared/contracts";
import type { Session } from "./repositories/sessions";

export type WorkerEnv = {
  Bindings: {
    DB: D1Database;
    ACCESS_LIMIT?: RateLimit;
    APP_ORIGIN?: string;
    SESSION_SECRET?: string;
    DEMO_ACCESS_CODE?: string;
    MCP_EVALUATION_KEY?: string;
  };
  Variables: { session: Session; principal: Principal };
};
