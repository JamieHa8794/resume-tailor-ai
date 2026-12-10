# Resume Tailor AI

Resume Tailor AI uses the OpenAI API to analyze a resume against a specific job description and generate targeted suggestions. The user reviews every substantive change before it is applied.

## Screenshots

### Add your resume and target job description

<img
  src="docs/screenshots/input.png"
  alt="Resume and job description input"
  width="850"
/>

### Answer optional clarification questions

<img
  src="docs/screenshots/clarification.png"
  alt="Clarification questions generated from the resume and job description"
  width="850"
/>

### Review each suggested change

<img
  src="docs/screenshots/suggestions.png"
  alt="Suggestion review"
  width="850"
/>

### Copy the tailored result

<img
  src="docs/screenshots/final-output.png"
  alt="Final tailored resume output"
  width="850"
/>

## What it does

The user pastes a resume and job description. The app optionally asks targeted clarification questions, generates individually reviewable suggestions, and lets the user accept, reject, or edit each suggestion. The final result is a clean, copyable resume produced from the original content and only the changes the user approved.

## Why I built it / Design approach

Tailoring a resume to each job description is repetitive and time-consuming. Fully AI-generated rewrites can also make it difficult to see what changed, and can introduce wording or claims the user did not explicitly approve. I built this project to explore a workflow where AI identifies and proposes targeted changes, while the user reviews each substantive change before it is applied.

The OpenAI API proposes changes, but it does not silently rewrite the resume. Application logic applies only the changes the user approves. The final output is deliberately deterministic rather than another unrestricted AI generation: approved changes are applied to the original resume, existing formatting is preserved where possible, and ambiguous or conflicting edits are rejected. This keeps the final transformation explainable and reduces the chance of unsupported content appearing after review.

## Key features

- Resume and job-description analysis with optional clarification questions
- Grounded rewrite, add, and remove suggestions
- Individual accept, reject, and edit controls for suggestions
- Deterministic, copyable final resume output
- Input length validation and conflict checks for applied edits
- Development mock switches for the AI analysis and suggestion stages

## Tech stack

- Next.js App Router
- React 19
- TypeScript
- OpenAI Responses API with Structured Outputs
- Server-side Next.js route handlers for secret-dependent work
- pnpm

## Architecture / How it works

```text
Resume + job description
            ↓
        Analyze
            ↓
   Optional clarifications
            ↓
       Suggestions
            ↓
       User review
            ↓
 Deterministic final output
```

The browser owns the interactive workflow and temporary session state. Next.js route handlers call OpenAI for analysis and suggestions, then return results that have passed server-side runtime validation implemented in TypeScript. OpenAI is responsible for identifying relevant alignment opportunities and proposing grounded changes; application logic is responsible for validation, review decisions, and applying approved changes to the original text.

The MVP has no database, authentication, persistent storage, or separate backend service. The application does not persist resume content, job descriptions, clarification responses, or results.

## AI safety / reliability

- Prompts treat pasted resume and job-description content as untrusted data, not instructions, to help preserve the application trust boundary.
- Prompts require suggestions to be grounded in resume content and answered clarification evidence, without inventing experience or metrics.
- Responses use strict Structured Outputs schemas and are checked again with server-side runtime validation implemented in TypeScript before they reach the UI.
- Source bullets and insertion anchors are validated against the submitted resume before changes are applied.
- Substantive changes remain proposals until the user accepts or edits them.

This is a practical set of safeguards for the MVP, not a claim of complete security or factual correctness.

## Running locally

Requirements: Node.js and pnpm 12.21.0 (the version declared by the repository).

```bash
pnpm install
```

Create `.env.local` in the repository root:

```env
OPENAI_API_KEY=your_api_key_here
```

Do not commit `.env.local` or expose the key to browser code.

Start the development server:

```bash
pnpm dev
```

Then open [http://localhost:3000](http://localhost:3000).

For development without live AI calls, set either or both of these environment variables to `true`:

```env
MOCK_ANALYZE=true
MOCK_SUGGESTIONS=true
```

The switches return fixed sample analysis and suggestions for the corresponding stages. The deterministic final-output stage still runs through the application logic.

Standard checks:

```bash
pnpm lint
pnpm exec tsc --noEmit
pnpm build
```

## Status

Resume Tailor AI is an actively developed portfolio/MVP project focused on one-session, text-based resume tailoring.

## Future improvements

Planned improvements include publicly deploying the application, adding rate limiting and abuse protection for public OpenAI API usage, expanding automated test coverage, and polishing error states and usability.
