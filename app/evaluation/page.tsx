import { ClipboardCheck } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Evaluation" };

export default function EvaluationPage() {
  return (
    <>
      <PageHeader
        eyebrow="Evaluation"
        title="Does the forecast hold up?"
        description="Holdout error at day 7 and day 30, next to a naive baseline, with measured interval coverage and the provenance record."
      />
      <EmptyState
        icon={ClipboardCheck}
        title="Evaluation not computed yet"
        body="This page will report MAE, MAPE and MASE at both horizons from rolling holdout origins — computed from data, never hardcoded."
      />
    </>
  );
}
