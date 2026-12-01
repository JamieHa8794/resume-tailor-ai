import type { Suggestion } from './workflow-types';
import styles from './SuggestionsSection.module.css';

type SuggestionCardProps = {
  suggestion: Suggestion;
  actionsDisabled: boolean;
  onUpdate: (id: string, update: Partial<Suggestion>) => void;
  onAccept: (suggestion: Suggestion) => void;
  onReject: (suggestion: Suggestion) => void;
  onEdit: (id: string) => void;
  onSave: (suggestion: Suggestion) => void;
  onCancelEdit: (suggestion: Suggestion) => void;
  onChangeDecision: (id: string) => void;
  onRevert: (suggestion: Suggestion) => void;
};

type TemplateProps = Omit<SuggestionCardProps, 'suggestion'> & {
  suggestion: Suggestion;
};

function SuggestedWording({
  suggestion,
  actionsDisabled,
  onUpdate,
}: TemplateProps) {
  if (suggestion.type === 'remove') return null;

  return (
    <div className={styles.comparisonBlock}>
      <h3>Suggested wording</h3>
      {suggestion.isEditing ? (
        <textarea
          className={styles.editingField}
          aria-label={`Suggested replacement for ${suggestion.id}`}
          value={suggestion.suggestedBullet}
          onChange={(event) =>
            onUpdate(suggestion.id, { suggestedBullet: event.target.value })
          }
          rows={1}
          disabled={actionsDisabled}
        />
      ) : (
        <p className={styles.suggestedWording}>{suggestion.suggestedBullet}</p>
      )}
    </div>
  );
}

function DecisionActions({
  suggestion,
  actionsDisabled,
  onAccept,
  onReject,
  onEdit,
  onSave,
  onCancelEdit,
  onChangeDecision,
}: TemplateProps) {
  if (suggestion.isEditing && suggestion.type !== 'remove') {
    return (
      <>
        <button
          className={styles.primaryButton}
          type="button"
          onClick={() => onSave(suggestion)}
          disabled={
            actionsDisabled || suggestion.suggestedBullet.trim().length === 0
          }
        >
          Save
        </button>
        <button
          className={styles.secondaryButton}
          type="button"
          onClick={() => onCancelEdit(suggestion)}
          disabled={actionsDisabled}
        >
          Cancel Edit
        </button>
      </>
    );
  }

  if (suggestion.decision !== 'pending') {
    return (
      <button
        className={styles.secondaryButton}
        type="button"
        onClick={() => onChangeDecision(suggestion.id)}
        disabled={actionsDisabled}
      >
        Change decision
      </button>
    );
  }

  const labels =
    suggestion.type === 'rewrite'
      ? suggestion.originalBullets.length > 1
        ? ['Combine bullets', 'Keep originals']
        : ['Use rewrite', 'Keep original']
      : suggestion.type === 'add'
        ? ['Add bullet', 'Skip addition']
        : ['Remove bullet', 'Keep bullet'];

  return (
    <>
      <button
        className={styles.primaryButton}
        type="button"
        onClick={() => onAccept(suggestion)}
        disabled={actionsDisabled}
      >
        {labels[0]}
      </button>
      <button
        className={styles.secondaryButton}
        type="button"
        onClick={() => onReject(suggestion)}
        disabled={actionsDisabled}
      >
        {labels[1]}
      </button>
      {suggestion.type !== 'remove' && (
        <button
          className={styles.secondaryButton}
          type="button"
          onClick={() => onEdit(suggestion.id)}
          disabled={actionsDisabled}
        >
          Edit
        </button>
      )}
    </>
  );
}

function RewriteTemplate(props: TemplateProps) {
  const { suggestion } = props;
  if (suggestion.type !== 'rewrite') return null;

  return (
    <>
      <SuggestedWording {...props} />
      <div className={styles.comparisonBlock}>
        <h3>Original wording</h3>
        <div className={styles.originalWording}>
          {suggestion.originalBullets.map((bullet) => (
            <p key={bullet}>{bullet}</p>
          ))}
        </div>
      </div>
    </>
  );
}

function AddTemplate(props: TemplateProps) {
  if (props.suggestion.type !== 'add') return null;
  return <SuggestedWording {...props} />;
}

function RemoveTemplate({ suggestion }: TemplateProps) {
  if (suggestion.type !== 'remove') return null;

  return (
    <div className={styles.comparisonBlock}>
      <h3>Bullet to remove</h3>
      <div className={styles.originalWording}>
        <p className={styles.suggestedWording}>{suggestion.originalBullet}</p>
      </div>
    </div>
  );
}

export function SuggestionCard(props: SuggestionCardProps) {
  const { suggestion, actionsDisabled, onRevert } = props;
  const showRevert =
    suggestion.type !== 'remove' &&
    suggestion.suggestedBullet !== suggestion.initialSuggestedBullet;

  return (
    <article className={styles.suggestionPanel}>
      {suggestion.type === 'rewrite' && <RewriteTemplate {...props} />}
      {suggestion.type === 'add' && <AddTemplate {...props} />}
      {suggestion.type === 'remove' && <RemoveTemplate {...props} />}
      <div className={styles.buttonRow}>
        <DecisionActions {...props} />
        {showRevert && (
          <button
            className={styles.textButton}
            type="button"
            onClick={() => onRevert(suggestion)}
            disabled={actionsDisabled}
          >
            Revert Changes
          </button>
        )}
      </div>
      {suggestion.decision !== 'pending' && (
        <p className={styles.decisionStatus}>
          Suggestion {suggestion.decision}. Selected result:{' '}
          {suggestion.selectedBullet ??
            (suggestion.type === 'remove' ? 'Removed' : 'Not added')}
        </p>
      )}
    </article>
  );
}
