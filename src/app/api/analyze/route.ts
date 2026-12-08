import OpenAI from 'openai';
import { NextResponse } from 'next/server';
import { ANALYZE_INSTRUCTIONS, ANALYZE_MODEL } from '@/lib/ai/analyze';
import {
  isWithinLength,
  MAX_JOB_DESCRIPTION_LENGTH,
  MAX_RESUME_LENGTH,
} from '@/lib/ai/input-limits';

type AnalyzeRequest = {
  resume?: unknown;
  jobDescription?: unknown;
};

const ANALYZE_OUTPUT_SCHEMA = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      items: { type: 'string' },
      maxItems: 3,
    },
  },
  required: ['questions'],
  additionalProperties: false,
};

function isValidAnalyzeResult(
  value: unknown,
): value is { questions: string[] } {
  if (
    value === null ||
    typeof value !== 'object' ||
    !('questions' in value) ||
    Object.keys(value).length !== 1 ||
    !Array.isArray(value.questions) ||
    value.questions.length > 3
  ) {
    return false;
  }

  return value.questions.every(
    (question) => typeof question === 'string' && question.trim().length > 0,
  );
}

async function requestAnalyzeResult(
  resume: string,
  jobDescription: string,
): Promise<unknown> {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const response = await openai.responses.create({
    model: ANALYZE_MODEL,
    instructions: ANALYZE_INSTRUCTIONS,
    input: `Resume:\n${resume}\n\nJob description:\n${jobDescription}`,
    text: {
      format: {
        type: 'json_schema',
        name: 'analyze_result',
        strict: true,
        schema: ANALYZE_OUTPUT_SCHEMA,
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
    throw new Error('Analyze response was refused or incomplete.');
  }

  try {
    return JSON.parse(response.output_text);
  } catch {
    throw new Error('Analyze response was not valid JSON.');
  }
}

export async function POST(request: Request) {
  let body: AnalyzeRequest;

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
    typeof body.resume !== 'string' ||
    body.resume.trim().length === 0 ||
    typeof body.jobDescription !== 'string' ||
    body.jobDescription.trim().length === 0
  ) {
    return NextResponse.json(
      { error: 'Resume input and job description are required.' },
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

  if (process.env.MOCK_ANALYZE === 'true') {
    return NextResponse.json({
      needsClarification: true,
      clarifications: [
        {
          id: 'clarification-1',
          question:
            'Do you have professional React experience that is not currently listed on your resume? If so, briefly describe where you used it.',
        },
        {
          id: 'clarification-2',
          question:
            'Did your performance improvements produce a measurable result? If so, briefly describe the impact.',
        },
      ],
    });
  }

  try {
    const result = await requestAnalyzeResult(body.resume, body.jobDescription);

    if (!isValidAnalyzeResult(result)) {
      throw new Error('Analyze response did not match the expected format.');
    }

    return NextResponse.json({
      needsClarification: result.questions.length > 0,
      clarifications: result.questions.map((question, index) => ({
        id: `clarification-${index + 1}`,
        question,
      })),
    });
  } catch {
    return NextResponse.json({ error: 'Analysis failed.' }, { status: 500 });
  }
}
