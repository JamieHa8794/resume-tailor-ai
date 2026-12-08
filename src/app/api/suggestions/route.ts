import OpenAI from 'openai';
import { NextResponse } from 'next/server';
import {
  SUGGESTIONS_INSTRUCTIONS,
  SUGGESTIONS_MODEL,
} from '@/lib/ai/suggestions';
import {
  isWithinLength,
  MAX_CLARIFICATION_QUESTION_LENGTH,
  MAX_CLARIFICATION_RESPONSE_LENGTH,
  MAX_JOB_DESCRIPTION_LENGTH,
  MAX_RESUME_LENGTH,
} from '@/lib/ai/input-limits';

type ClarificationResult = {
  id?: unknown;
  question?: unknown;
  answer?: unknown;
  status?: unknown;
};

type SuggestionsRequest = {
  resume?: unknown;
  jobDescription?: unknown;
  clarificationResults?: unknown;
};

type ModelSuggestion =
  | {
      type: 'rewrite';
      title: string;
      targetSection: string;
      originalBullets: string[];
      suggestedBullet: string;
    }
  | {
      type: 'add';
      title: string;
      targetSection: string;
      targetEntry: string;
      insertAfterBullet: string;
      suggestedBullet: string;
    }
  | {
      type: 'remove';
      title: string;
      targetSection: string;
      originalBullet: string;
    };

type ModelResult = { suggestions: ModelSuggestion[] };

const SUGGESTIONS_OUTPUT_SCHEMA = {
  type: 'object',
  properties: {
    suggestions: {
      type: 'array',
      maxItems: 5,
      items: {
        anyOf: [
          {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['rewrite'] },
              title: { type: 'string' },
              targetSection: { type: 'string' },
              originalBullets: {
                type: 'array',
                minItems: 1,
                items: { type: 'string' },
              },
              suggestedBullet: { type: 'string' },
            },
            required: [
              'type',
              'title',
              'targetSection',
              'originalBullets',
              'suggestedBullet',
            ],
            additionalProperties: false,
          },
          {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['add'] },
              title: { type: 'string' },
              targetSection: { type: 'string' },
              targetEntry: { type: 'string' },
              insertAfterBullet: { type: 'string' },
              suggestedBullet: { type: 'string' },
            },
            required: [
              'type',
              'title',
              'targetSection',
              'targetEntry',
              'insertAfterBullet',
              'suggestedBullet',
            ],
            additionalProperties: false,
          },
          {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['remove'] },
              title: { type: 'string' },
              targetSection: { type: 'string' },
              originalBullet: { type: 'string' },
            },
            required: ['type', 'title', 'targetSection', 'originalBullet'],
            additionalProperties: false,
          },
        ],
      },
    },
  },
  required: ['suggestions'],
  additionalProperties: false,
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasValidClarificationLengths(result: ClarificationResult): boolean {
  return (
    (result.question === undefined ||
      (typeof result.question === 'string' &&
        isWithinLength(result.question, MAX_CLARIFICATION_QUESTION_LENGTH))) &&
    (result.answer === undefined ||
      (typeof result.answer === 'string' &&
        isWithinLength(result.answer, MAX_CLARIFICATION_RESPONSE_LENGTH)))
  );
}

function isValidSuggestionResult(
  value: unknown,
  resume: string,
): value is ModelResult {
  if (
    value === null ||
    typeof value !== 'object' ||
    !('suggestions' in value) ||
    !Array.isArray(value.suggestions) ||
    value.suggestions.length > 5
  ) {
    return false;
  }

  return value.suggestions.every((suggestion) => {
    if (
      suggestion === null ||
      typeof suggestion !== 'object' ||
      !isNonEmptyString(suggestion.type) ||
      !isNonEmptyString(suggestion.title) ||
      !isNonEmptyString(suggestion.targetSection)
    ) {
      return false;
    }

    if (suggestion.type === 'rewrite') {
      return (
        Array.isArray(suggestion.originalBullets) &&
        suggestion.originalBullets.length > 0 &&
        suggestion.originalBullets.every(
          (bullet: unknown) =>
            isNonEmptyString(bullet) && resume.includes(bullet),
        ) &&
        isNonEmptyString(suggestion.suggestedBullet)
      );
    }

    if (suggestion.type === 'add') {
      return (
        isNonEmptyString(suggestion.targetEntry) &&
        isNonEmptyString(suggestion.insertAfterBullet) &&
        resume.includes(suggestion.targetEntry) &&
        resume.includes(suggestion.insertAfterBullet) &&
        isNonEmptyString(suggestion.suggestedBullet)
      );
    }

    if (suggestion.type === 'remove') {
      return (
        isNonEmptyString(suggestion.originalBullet) &&
        resume.includes(suggestion.originalBullet)
      );
    }

    return false;
  });
}

function formatClarificationContext(results: ClarificationResult[]): string {
  if (results.length === 0) return 'Clarification responses: None.';

  return `Clarification responses:\n${results
    .map((result, index) => {
      const question = String(result.question);
      if (result.status === 'skipped') {
        return `${index + 1}. Question: ${question}\n   Answer: [SKIPPED — no factual evidence was provided; do not use this question as evidence.]`;
      }
      return `${index + 1}. Question: ${question}\n   Answer: [ANSWERED]\n   ${String(result.answer)}`;
    })
    .join('\n')}`;
}

function buildMockSuggestions() {
  return [
    {
      type: 'rewrite' as const,
      title: 'Lead cross-functional delivery',
      targetSection: 'Experience',
      originalBullets: [
        'Coordinated cross-functional projects to deliver work on schedule.',
        'Tracked project milestones and communicated progress to stakeholders.',
      ],
      suggestedBullet:
        'Led cross-functional projects from planning through delivery, consistently meeting deadlines.',
    },
    {
      type: 'add' as const,
      title: 'Improve stakeholder reporting',
      targetSection: 'Experience',
      targetEntry: 'Acme Corp — Project Manager | 2021–2024',
      insertAfterBullet:
        'Coordinated cross-functional projects to deliver work on schedule.',
      suggestedBullet:
        'Delivered clear weekly project reports to keep stakeholders aligned.',
    },
    {
      type: 'remove' as const,
      title: 'Streamline request handling',
      targetSection: 'Experience',
      originalBullet:
        "Improved the team's process for handling incoming requests.",
    },
  ];
}

async function requestSuggestionsResult(
  resume: string,
  jobDescription: string,
  clarificationResults: ClarificationResult[],
): Promise<unknown> {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const response = await openai.responses.create({
    model: SUGGESTIONS_MODEL,
    instructions: SUGGESTIONS_INSTRUCTIONS,
    input: `Resume:\n${resume}\n\nJob description:\n${jobDescription}\n\n${formatClarificationContext(clarificationResults)}`,
    text: {
      format: {
        type: 'json_schema',
        name: 'suggestions_result',
        strict: true,
        schema: SUGGESTIONS_OUTPUT_SCHEMA,
      },
    },
  });

  if (
    response.status !== 'completed' ||
    response.output.some(
      (item) =>
        item.type === 'message' &&
        item.content.some((content) => content.type === 'refusal'),
    )
  ) {
    throw new Error('Suggestions response was refused or incomplete.');
  }

  try {
    return JSON.parse(response.output_text);
  } catch {
    throw new Error('Suggestions response was not valid JSON.');
  }
}

export async function POST(request: Request) {
  let body: SuggestionsRequest;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Request body must be valid JSON.' },
      { status: 400 },
    );
  }

  if (
    body === null ||
    typeof body !== 'object' ||
    !isNonEmptyString(body.resume) ||
    !isNonEmptyString(body.jobDescription) ||
    !Array.isArray(body.clarificationResults) ||
    !body.clarificationResults.every(
      (result): result is ClarificationResult =>
        result !== null && typeof result === 'object',
    )
  ) {
    return NextResponse.json(
      {
        error:
          'Resume, job description, and clarification results are required.',
      },
      { status: 400 },
    );
  }

  if (
    !isWithinLength(body.resume, MAX_RESUME_LENGTH) ||
    !isWithinLength(body.jobDescription, MAX_JOB_DESCRIPTION_LENGTH)
  ) {
    return NextResponse.json(
      {
        error: `Resume must be ${MAX_RESUME_LENGTH.toLocaleString()} characters or fewer and job description must be ${MAX_JOB_DESCRIPTION_LENGTH.toLocaleString()} characters or fewer.`,
      },
      { status: 400 },
    );
  }

  if (
    body.clarificationResults.some(
      (result) => !hasValidClarificationLengths(result),
    )
  ) {
    return NextResponse.json(
      {
        error: `Each clarification question must be ${MAX_CLARIFICATION_QUESTION_LENGTH.toLocaleString()} characters or fewer and each response must be ${MAX_CLARIFICATION_RESPONSE_LENGTH.toLocaleString()} characters or fewer.`,
      },
      { status: 400 },
    );
  }

  if (process.env.MOCK_SUGGESTIONS === 'true') {
    return NextResponse.json({
      suggestions: buildMockSuggestions().map((suggestion, index) => ({
        id: `suggestion-${index + 1}`,
        ...suggestion,
      })),
    });
  }

  try {
    const result = await requestSuggestionsResult(
      body.resume,
      body.jobDescription,
      body.clarificationResults,
    );

    if (!isValidSuggestionResult(result, body.resume)) {
      throw new Error(
        'Suggestions response did not match the expected format.',
      );
    }

    return NextResponse.json({
      suggestions: result.suggestions.map((suggestion, index) => ({
        id: `suggestion-${index + 1}`,
        ...suggestion,
      })),
    });
  } catch {
    return NextResponse.json({ error: 'Suggestions failed.' }, { status: 500 });
  }
}
