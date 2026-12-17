interface DraftFields {
  title?: string | null;
  description?: string | null;
  acceptance_criteria?: string | null;
  output_format?: string | null;
  allowed_submission_types?: string[] | null;
  points?: string | number | null;
}

/** What a draft needs before it can be published. The API checks the same fields. */
export const draftChecks = (d: DraftFields) => [
  { label: 'title', done: !!d.title?.trim() },
  { label: 'description', done: !!d.description?.trim() },
  { label: 'acceptance criteria', done: !!d.acceptance_criteria?.trim() },
  { label: 'output format', done: !!d.output_format?.trim() },
  { label: 'submission format', done: !!d.allowed_submission_types?.length },
  { label: 'points', done: !!Number(d.points) },
];

export const missingFields = (d: DraftFields) => draftChecks(d).filter(c => !c.done).map(c => c.label);
