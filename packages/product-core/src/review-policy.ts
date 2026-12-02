export interface ReviewPolicyConfig {
  minCompletedJobs: number;
  minDaysSinceFirstOpen: number;
  minDaysBetweenPrompts: number;
}

export const DEFAULT_REVIEW_POLICY_CONFIG: ReviewPolicyConfig = {
  minCompletedJobs: 3,
  minDaysSinceFirstOpen: 2,
  minDaysBetweenPrompts: 60,
};

export interface ReviewPromptState {
  firstOpenAtMs: number;
  completedJobs: number;
  lastPromptedAtMs: number | null;
}

const DAY_MS = 86_400_000;

export function shouldRequestStoreReview(
  state: ReviewPromptState,
  nowMs: number,
  config: Partial<ReviewPolicyConfig> = {},
): boolean {
  const merged = { ...DEFAULT_REVIEW_POLICY_CONFIG, ...config };
  if (state.completedJobs < merged.minCompletedJobs) {
    return false;
  }
  if (nowMs - state.firstOpenAtMs < merged.minDaysSinceFirstOpen * DAY_MS) {
    return false;
  }
  if (
    state.lastPromptedAtMs !== null &&
    nowMs - state.lastPromptedAtMs < merged.minDaysBetweenPrompts * DAY_MS
  ) {
    return false;
  }
  return true;
}
