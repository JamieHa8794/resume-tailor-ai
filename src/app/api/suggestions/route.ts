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
        type: 'rewrite',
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
        type: 'add',
        title: 'Improve stakeholder reporting',
        targetSection: 'Experience',
        suggestedBullet:
          'Delivered clear weekly project reports to keep stakeholders aligned.',
      },
      {
        type: 'remove',
        title: 'Streamline request handling',
        targetSection: 'Experience',
        originalBullet:
          "Improved the team's process for handling incoming requests.",
      },
    ],
  });
}
