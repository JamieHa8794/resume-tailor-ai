import { useEffect, useState } from 'react';
import { SuggestionCard } from './SuggestionCard';
import styles from './SuggestionsSection.module.css';
import type {
  SuggestionResponseSubmissionStatus,
  Suggestion,
  WorkflowStage,
} from './workflow-types';

export type SuggestionResponse =
  | { type: 'rewrite'; title: string; targetSection: string; originalBullets: string[]; suggestedBullet: string }
  | {
      type: 'add';
      title: string;
      targetSection: string;
      targetEntry: string;
      insertAfterBullet: string;
      suggestedBullet: string;
    }
  | { type: 'remove'; title: string; targetSection: string; originalBullet: string };
type SuggestionsSectionProps = {
  workflowStage: WorkflowStage;
  submittedResume: string;
  suggestions: SuggestionResponse[] | null;
  isLoadingSuggestions: boolean;
  suggestionsError: string;
  onRetrySuggestions: () => void;
  onComplete: (
    finalOutput: string,
    appliedCount: number,
    totalCount: number,
  ) => void;
  onEdit: () => void;
  onLoaded: () => void;
};

export function SuggestionsSection({
  workflowStage,
  submittedResume,
  suggestions: loadedSuggestionResponses,
  isLoadingSuggestions,
  suggestionsError,
  onRetrySuggestions,
  onComplete,
  onEdit,
  onLoaded,
}: SuggestionsSectionProps) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [selectedSuggestionId, setSelectedSuggestionId] = useState<
    string | null
  >(null);
  const [
    suggestionResponseSubmissionStatus,
    setSuggestionResponseSubmissionStatus,
  ] = useState<SuggestionResponseSubmissionStatus>('idle');
  const [suggestionResponseError, setSuggestionResponseError] = useState('');
  const [suggestionResponseConfirmation, setSuggestionResponseConfirmation] =
    useState('');

  useEffect(() => {
    if (loadedSuggestionResponses === null) return;
    const loadedSuggestions = loadedSuggestionResponses.map((suggestion, index) => ({
        ...suggestion,
        id: `suggestion-${index + 1}`,
        ...(suggestion.type === 'remove'
          ? {}
          : { initialSuggestedBullet: suggestion.suggestedBullet }),
        decision: 'pending' as const,
        selectedBullet: null,
        isEditing: false,
    })) as Suggestion[];
    // The API response is external state that initializes the review state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSuggestions(loadedSuggestions);
    setSelectedSuggestionId(loadedSuggestions[0]?.id ?? null);
    window.requestAnimationFrame(onLoaded);
  }, [loadedSuggestionResponses, onLoaded]);

  function updateSuggestion(id: string, update: Partial<Suggestion>) {
    setSuggestions((current) =>
      current.map((suggestion) =>
        suggestion.id === id
          ? ({ ...suggestion, ...update } as Suggestion)
          : suggestion,
      ),
    );
  }
  function handleAccept(suggestion: Suggestion) {
    updateSuggestion(suggestion.id, {
      decision: 'accepted',
      selectedBullet: suggestion.type === 'remove' ? null : suggestion.suggestedBullet,
    });
  }
  function handleReject(suggestion: Suggestion) {
    updateSuggestion(suggestion.id, {
      decision: 'rejected',
      selectedBullet:
        suggestion.type === 'add'
          ? null
          : suggestion.type === 'rewrite'
            ? suggestion.originalBullets.join('\n')
            : suggestion.originalBullet,
    });
  }
  function handleSave(suggestion: Suggestion) {
    if (suggestion.type === 'remove') return;
    if (suggestion.suggestedBullet.trim().length === 0) return;
    updateSuggestion(suggestion.id, {
      savedSuggestedBullet: suggestion.suggestedBullet,
      decision: 'edited',
      selectedBullet: suggestion.suggestedBullet,
      isEditing: false,
    });
  }
  function handleCancelEdit(suggestion: Suggestion) {
    if (suggestion.type === 'remove') return;
    updateSuggestion(suggestion.id, {
      suggestedBullet:
        suggestion.savedSuggestedBullet ?? suggestion.initialSuggestedBullet,
      isEditing: false,
    });
  }
  function handleRevert(suggestion: Suggestion) {
    if (suggestion.type === 'remove') return;
    updateSuggestion(suggestion.id, {
      suggestedBullet: suggestion.initialSuggestedBullet,
      savedSuggestedBullet: suggestion.initialSuggestedBullet,
      decision: 'pending',
      selectedBullet: null,
      isEditing: false,
    });
  }

  async function submitSuggestionResponses() {
    setSuggestionResponseSubmissionStatus('submitting');
    setSuggestionResponseError('');
    try {
      const response = await fetch('/api/suggestion-response', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resume: submittedResume,
          suggestions: suggestions.map((suggestion) => {
            if (suggestion.type === 'rewrite') {
              return {
                type: suggestion.type,
                originalBullets: suggestion.originalBullets,
                decision: suggestion.decision,
                selectedBullet: suggestion.selectedBullet,
              };
            }
            if (suggestion.type === 'add') {
              return {
                type: suggestion.type,
                targetEntry: suggestion.targetEntry,
                insertAfterBullet: suggestion.insertAfterBullet,
                decision: suggestion.decision,
                selectedBullet: suggestion.selectedBullet,
              };
            }
            return {
              type: suggestion.type,
              originalBullet: suggestion.originalBullet,
              decision: suggestion.decision,
              selectedBullet: suggestion.selectedBullet,
            };
          }),
        }),
      });
      const result: {
        message?: unknown;
        finalOutput?: unknown;
        error?: unknown;
      } = await response.json();
      if (!response.ok)
        throw new Error(
          typeof result.error === 'string'
            ? result.error
            : 'Review submission failed.',
        );
      if (
        result.message !== 'review complete' ||
        typeof result.finalOutput !== 'string'
      )
        throw new Error(
          result.message !== 'review complete'
            ? 'Review returned an invalid response.'
            : 'Review returned an invalid final output.',
        );
      setSuggestionResponseConfirmation(result.message);
      setSuggestionResponseSubmissionStatus('succeeded');
      onComplete(
        result.finalOutput,
        suggestions.filter(
          (suggestion) =>
            suggestion.decision === 'accepted' ||
            suggestion.decision === 'edited',
        ).length,
        suggestions.length,
      );
    } catch (requestError) {
      setSuggestionResponseSubmissionStatus('failed');
      setSuggestionResponseError(
        requestError instanceof Error
          ? requestError.message
          : 'Review submission failed.',
      );
    }
  }

  function handleContinue() {
    if (
      isLoadingSuggestions ||
      suggestionsError ||
      suggestions.some((suggestion) => suggestion.decision === 'pending') ||
      suggestionResponseSubmissionStatus !== 'idle'
    )
      return;
    void submitSuggestionResponses();
  }

  function handleRetrySuggestionResponse() {
    setSuggestionResponseConfirmation('');
    setSuggestionResponseError('');
    setSuggestionResponseSubmissionStatus('idle');
    void submitSuggestionResponses();
  }

  function handleEdit() {
    setSuggestionResponseConfirmation('');
    setSuggestionResponseError('');
    setSuggestionResponseSubmissionStatus('idle');
    onEdit();
  }

  return (
    <section
      id="suggestions-section"
      className={styles.section}
      aria-labelledby="suggestion-heading"
    >
      <div className={styles.headingRow}>
        <h2 id="suggestion-heading">Suggested Changes</h2>
        {workflowStage === 'complete' && (
          <button
            className={styles.editButton}
            type="button"
            onClick={handleEdit}
          >
            Edit
          </button>
        )}
      </div>
      {isLoadingSuggestions && (
        <p className={styles.status}>Generating suggestions...</p>
      )}
      {suggestionsError && (
        <p className={styles.error} role="alert">
          {suggestionsError}
        </p>
      )}
      {suggestionsError && !isLoadingSuggestions && (
        <button
          className={styles.secondaryButton}
          type="button"
          onClick={onRetrySuggestions}
        >
          Retry
        </button>
      )}
      {!isLoadingSuggestions &&
        loadedSuggestionResponses !== null &&
        !suggestionsError &&
        suggestions.length === 0 && (
          <div className={styles.emptyState}>
            <h3>No changes suggested</h3>
            <p>
              Your resume already aligns well with this role based on the
              information provided.
            </p>
          </div>
        )}
      {!isLoadingSuggestions && suggestions.length > 0 && (
        <div className={styles.workspace}>
          <nav className={styles.navigator} aria-label="Suggestions">
            <h3>Suggestions</h3>
            {suggestions.map((suggestion) => {
              const isConfirmed = suggestion.decision !== 'pending';
              return (
                <button
                  className={`${styles.navigatorRow} ${
                    suggestion.id === selectedSuggestionId
                      ? styles.selectedRow
                      : ''
                  }`}
                  key={suggestion.id}
                  type="button"
                  aria-pressed={suggestion.id === selectedSuggestionId}
                  onClick={() => setSelectedSuggestionId(suggestion.id)}
                >
                  <span className={styles.navigatorTitle}>
                    {suggestion.title}
                  </span>
                  {isConfirmed && (
                    <span className={styles.confirmedStatus}>
                      <span aria-hidden="true">✓</span> Confirmed
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
          <div className={styles.detailPanel}>
            {suggestions
              .filter((suggestion) => suggestion.id === selectedSuggestionId)
              .map((suggestion) => (
                <SuggestionCard
                  key={suggestion.id}
                  suggestion={suggestion}
                  actionsDisabled={
                    suggestionResponseSubmissionStatus !== 'idle'
                  }
                  onUpdate={updateSuggestion}
                  onAccept={handleAccept}
                  onReject={handleReject}
                  onEdit={(id) => updateSuggestion(id, { isEditing: true })}
                  onSave={handleSave}
                  onCancelEdit={handleCancelEdit}
                  onChangeDecision={(id) =>
                    updateSuggestion(id, {
                      decision: 'pending',
                      selectedBullet: null,
                    })
                  }
                  onRevert={handleRevert}
                />
              ))}
          </div>
        </div>
      )}
      <button
        className={styles.continueButton}
        type="button"
        onClick={handleContinue}
        disabled={
          isLoadingSuggestions ||
          Boolean(suggestionsError) ||
          suggestions.some((suggestion) => suggestion.decision === 'pending') ||
          suggestionResponseSubmissionStatus !== 'idle'
        }
      >
        Continue
      </button>
      {suggestionResponseSubmissionStatus === 'submitting' && (
        <p className={styles.status}>Submitting review...</p>
      )}
      {suggestionResponseError && (
        <p className={styles.error} role="alert">
          {suggestionResponseError}
        </p>
      )}
      {suggestionResponseSubmissionStatus === 'failed' && (
        <button
          className={styles.secondaryButton}
          type="button"
          onClick={handleRetrySuggestionResponse}
        >
          Retry
        </button>
      )}
      {suggestionResponseConfirmation && (
        <p className={styles.confirmation}>{suggestionResponseConfirmation}</p>
      )}
    </section>
  );
}
