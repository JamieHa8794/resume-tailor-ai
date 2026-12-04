import { NextResponse } from 'next/server';
import {
  applyReviewedSuggestions,
  type ReviewedSuggestion,
} from '@/lib/resume/apply-suggestions';

type SuggestionResponseRequest = {
  resume?: unknown;
  suggestions?: unknown;
};

function isReviewedSuggestion(value: unknown): value is ReviewedSuggestion {
  if (value === null || typeof value !== 'object') return false;
  const suggestion = value as Record<string, unknown>;
  if (
    !['accepted', 'edited', 'rejected'].includes(String(suggestion.decision)) ||
    (suggestion.selectedBullet !== null &&
      typeof suggestion.selectedBullet !== 'string')
  )
    return false;

  if (suggestion.type === 'rewrite') {
    return (
      Array.isArray(suggestion.originalBullets) &&
      suggestion.originalBullets.every((bullet) => typeof bullet === 'string')
    );
  }
  if (suggestion.type === 'add') {
    return (
      typeof suggestion.targetEntry === 'string' &&
      typeof suggestion.insertAfterBullet === 'string'
    );
  }
  return suggestion.type === 'remove' && typeof suggestion.originalBullet === 'string';
}

export async function POST(request: Request) {
  let body: SuggestionResponseRequest;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  if (
    body === null ||
    typeof body !== 'object' ||
    typeof body.resume !== 'string' ||
    body.resume.length === 0 ||
    !Array.isArray(body.suggestions) ||
    !body.suggestions.every(isReviewedSuggestion)
  ) {
    return NextResponse.json({ error: 'Resume and reviewed suggestions are required.' }, { status: 400 });
  }

  try {
    const finalOutput = applyReviewedSuggestions(
      body.resume,
      body.suggestions,
    );
    return NextResponse.json({ message: 'review complete', finalOutput });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to apply suggestions.' },
      { status: 400 },
    );
  }
}
