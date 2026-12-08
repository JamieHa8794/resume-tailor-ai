import { useEffect, useRef, useState } from 'react';
import styles from './FinalOutputSection.module.css';

type FinalOutputSectionProps = {
  finalOutput: string;
  appliedCount: number;
  totalCount: number;
};

export function FinalOutputSection({
  finalOutput,
  appliedCount,
  totalCount,
}: FinalOutputSectionProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const copyResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyResetTimer.current) {
        clearTimeout(copyResetTimer.current);
      }
    };
  }, []);

  async function handleCopyFinalOutput() {
    setCopyError('');
    try {
      await navigator.clipboard.writeText(finalOutput);
      setCopied(true);
      if (copyResetTimer.current) {
        clearTimeout(copyResetTimer.current);
      }
      copyResetTimer.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
      setCopyError('Could not copy the final résumé. Please try again.');
    }
  }

  return (
    <section
      id="complete-section"
      className={styles.section}
      aria-labelledby="final-output-heading"
    >
      <h2 id="final-output-heading">Your tailored résumé is ready</h2>
      <p className={styles.subtitle}>
        Copy the full text into your résumé document.
      </p>
      <div className={styles.documentSurface}>
        <div className={styles.documentToolbar}>
          <span className={styles.count}>
            {appliedCount} of {totalCount} suggested changes applied
          </span>
          <button type="button" onClick={handleCopyFinalOutput}>
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        {copyError && <p role="alert">{copyError}</p>}
        <textarea
          className={styles.document}
          value={finalOutput}
          readOnly
          rows={12}
          aria-label="Final resume output"
        />
      </div>
    </section>
  );
}
