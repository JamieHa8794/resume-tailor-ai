import { NextResponse } from 'next/server';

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
              suggestedBullet: { type: 'string' },
            },
            required: ['type', 'title', 'targetSection', 'suggestedBullet'],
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

export async function POST() {
  return NextResponse.json({
    suggestions: [
      {
        id: 'suggestion-1',
        title: 'Lead cross-functional delivery',
        originalBullet:
          'Coordinated cross-functional projects to deliver work on schedule.',
        suggestedBullet:
          'Led cross-functional projects from planning through delivery, consistently meeting deadlines.',
      },
      {
        id: 'suggestion-2',
        title: 'Improve stakeholder reporting',
        originalBullet: 'Created weekly reports for project stakeholders.',
        suggestedBullet:
          'Delivered clear weekly project reports to keep stakeholders aligned.',
      },
      {
        id: 'suggestion-3',
        title: 'Streamline request handling',
        originalBullet:
          "Improved the team's process for handling incoming requests.",
        suggestedBullet:
          'Streamlined incoming request handling to improve team efficiency.',
      },
    ],
  });
}
