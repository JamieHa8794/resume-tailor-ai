export type Clarification = {
  id: string;
  question: string;
};

export type ClarificationStatus = 'pending' | 'answered' | 'skipped';

export type ClarificationResult = Clarification & {
  answer: string;
  status: Exclude<ClarificationStatus, 'pending'>;
};

export type WorkflowStage =
  | 'landing'
  | 'input'
  | 'clarifying'
  | 'suggestions'
  | 'complete';
export type ReviewDecision = 'pending' | 'accepted' | 'rejected' | 'edited';
export type SuggestionResponseSubmissionStatus =
  | 'idle'
  | 'submitting'
  | 'succeeded'
  | 'failed';

type SuggestionBase = {
  id: string;
  title: string;
  targetSection: string;
  decision: ReviewDecision;
  selectedBullet: string | null;
  isEditing: boolean;
};

export type Suggestion =
  | (SuggestionBase & {
      type: 'rewrite';
      originalBullets: string[];
      suggestedBullet: string;
      initialSuggestedBullet: string;
      savedSuggestedBullet?: string;
    })
  | (SuggestionBase & {
      type: 'add';
      targetEntry: string;
      insertAfterBullet: string;
      suggestedBullet: string;
      initialSuggestedBullet: string;
      savedSuggestedBullet?: string;
    })
  | (SuggestionBase & { type: 'remove'; originalBullet: string });
