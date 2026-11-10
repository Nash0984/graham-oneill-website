import type { CaseStudy, Topic } from './cases';

export function filterCases(
  cases: readonly CaseStudy[],
  topic: Topic | 'all',
  query: string,
): CaseStudy[] {
  const search = query.trim().toLowerCase();

  return cases.filter((item) => {
    if (topic !== 'all' && !item.topics.includes(topic)) return false;
    if (!search) return true;

    const searchable = [
      item.kicker,
      item.title,
      item.figure.num,
      item.figure.label,
      item.context,
      ...item.did,
      item.outcome,
      item.source.label,
    ]
      .join(' ')
      .toLowerCase();

    return searchable.includes(search);
  });
}
