import type { ForecastInput, ForecastResult } from "@/lib/types";

/**
 * The seam that keeps the UI independent of the model. The default statistical
 * engine implements this; the AI/data teammate's model can be a second
 * implementation without touching a single page (roadmap §6, step 6).
 */
export interface ForecastProvider {
  id: string;
  forecast(input: ForecastInput): ForecastResult;
}
