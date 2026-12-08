export type ReviewedSuggestion =
  | {
      type: 'rewrite';
      originalBullets: string[];
      selectedBullet: string | null;
      decision: 'accepted' | 'edited' | 'rejected';
    }
  | {
      type: 'add';
      targetEntry: string;
      insertAfterBullet: string;
      selectedBullet: string | null;
      decision: 'accepted' | 'edited' | 'rejected';
    }
  | {
      type: 'remove';
      originalBullet: string;
      selectedBullet: string | null;
      decision: 'accepted' | 'edited' | 'rejected';
    };

type ResumeLine = {
  content: string;
  ending: string;
  start: number;
  end: number;
};

function getLines(resume: string): ResumeLine[] {
  const lines: ResumeLine[] = [];
  const pattern = /[^\r\n]*(?:\r\n|\n|\r|$)/g;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(resume)) !== null) {
    if (match[0] === '') break;
    const ending = match[0].match(/\r\n|\n|\r$/)?.[0] ?? '';
    const content = ending ? match[0].slice(0, -ending.length) : match[0];
    lines.push({
      content,
      ending,
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  return lines;
}

function findUniqueLineIndex(lines: ResumeLine[], text: string): number {
  const matches = lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => line.content.includes(text));
  if (matches.length === 0) {
    throw new Error('Suggestion source or anchor could not be found.');
  }
  if (matches.length > 1) {
    throw new Error(
      'Suggestion source or anchor matched multiple resume lines and could not be applied safely.',
    );
  }
  return matches[0].index;
}

function getLinePrefix(line: ResumeLine): string {
  // Formatting belongs to the resume line, not to the model's source text.
  // This keeps the prefix stable when the source includes the bullet marker.
  return line.content.match(/^(\s*(?:(?:[-*+•◦▪‣▸])[ \t]*|(?:\d+[.)])[ \t]+)?)/)?.[1] ?? '';
}

function normalizeSelectedBullet(selectedBullet: string, prefix: string): string {
  const hasBulletPrefix = /^\s*(?:[-*+•◦▪‣▸][ \t]*|(?:\d+[.)])[ \t]+)$/.test(
    prefix,
  );
  if (!hasBulletPrefix) return selectedBullet;

  return selectedBullet.replace(/^\s*(?:[-*+•◦▪‣▸][ \t]*|(?:\d+[.)])[ \t]+)/, '');
}

export function applyReviewedSuggestions(
  originalResume: string,
  suggestions: ReviewedSuggestion[],
): string {
  const lines = getLines(originalResume);
  const removedLines = new Set<number>();
  const rewriteLines = new Map<
    number,
    { firstLine: number; replacement: string; prefix: string }
  >();
  const additions = new Map<
    number,
    { bullet: string; prefix: string; ending: string }[]
  >();

  for (const suggestion of suggestions) {
    if (suggestion.decision === 'rejected') continue;
    if (suggestion.type === 'add') continue;
    if (!suggestion.selectedBullet && suggestion.type !== 'remove') {
      throw new Error('Accepted suggestion did not include selected text.');
    }

    if (suggestion.type === 'rewrite') {
      const sourceLines = suggestion.originalBullets.map((source) =>
        findUniqueLineIndex(lines, source),
      );
      const firstLine = sourceLines[0];
      if (sourceLines.some((line) => rewriteLines.has(line) || removedLines.has(line))) {
        throw new Error('Accepted suggestions have conflicting source lines.');
      }
      const prefix = getLinePrefix(lines[firstLine]);
      const replacement = normalizeSelectedBullet(
        suggestion.selectedBullet as string,
        prefix,
      );
      for (const line of sourceLines) {
        rewriteLines.set(line, {
          firstLine,
          replacement,
          prefix,
        });
      }
      continue;
    }

    if (suggestion.type === 'remove') {
      const sourceLine = findUniqueLineIndex(lines, suggestion.originalBullet);
      if (rewriteLines.has(sourceLine) || removedLines.has(sourceLine)) {
        throw new Error('Accepted suggestions have conflicting source lines.');
      }
      removedLines.add(sourceLine);
      continue;
    }

  }

  for (const suggestion of suggestions) {
    if (suggestion.decision === 'rejected' || suggestion.type !== 'add') continue;
    if (!suggestion.selectedBullet) {
      throw new Error('Accepted suggestion did not include selected text.');
    }
    const anchorLine = findUniqueLineIndex(lines, suggestion.insertAfterBullet);
    const anchor = lines[anchorLine];
    if (removedLines.has(anchorLine)) {
      throw new Error('Suggestion add anchor was removed by another suggestion.');
    }

    const rewrite = rewriteLines.get(anchorLine);
    const insertionLine = rewrite?.firstLine ?? anchorLine;
    const prefix = rewrite?.prefix ?? getLinePrefix(anchor);
    const bullet = normalizeSelectedBullet(suggestion.selectedBullet, prefix);
    const existing = additions.get(insertionLine) ?? [];
    existing.push({ bullet, prefix, ending: anchor.ending });
    additions.set(insertionLine, existing);
  }

  return lines
    .map((line, index) => {
      if (removedLines.has(index) || (rewriteLines.has(index) && rewriteLines.get(index)?.firstLine !== index)) {
        return '';
      }
      const rewrite = rewriteLines.get(index);
      const lineText = rewrite
        ? `${rewrite.prefix}${rewrite.replacement}${line.ending}`
        : `${line.content}${line.ending}`;
      const inserted = (additions.get(index) ?? [])
        .map(({ bullet, prefix, ending }) =>
          `${ending ? '' : '\n'}${prefix}${bullet}${ending}`,
        )
        .join('');
      return lineText + inserted;
    })
    .join('');
}
