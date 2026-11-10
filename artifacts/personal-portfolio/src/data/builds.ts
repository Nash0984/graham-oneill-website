export interface Build {
  id: string;
  kind: string;
  title: string;
  summary: string;
  stack: string[];
  href?: string;
  linkLabel?: string;
}

export const BUILDS: Build[] = [
  {
    id: 'policy-demos',
    kind: 'Applied Policy Systems · Replit',
    title: 'Policy rules, turned into testable software',
    summary:
      'Built three browser demos for sample document checks, source-linked policy questions and reviewable rule-to-logic drafts. The interface, API routes and validation connect policy work to working code.',
    stack: ['React', 'TypeScript', 'Cloudflare Workers', 'Gemini'],
    href: 'https://appliedpolicysystems.com/demos',
    linkLabel: 'Explore the prototypes',
  },
  {
    id: 'serverless-services',
    kind: 'Applied Policy Systems · Replit',
    title: 'Serverless AI and contact services',
    summary:
      'Built TypeScript worker routes that bound request sizes, validate model responses, send contact mail through a separate service and keep logs focused on request IDs rather than message content.',
    stack: ['TypeScript', 'Cloudflare Workers', 'Zod'],
  },
  {
    id: 'this-portfolio',
    kind: 'Personal portfolio · Replit',
    title: 'A searchable portfolio with source-backed work',
    summary:
      'Built this React and Vite site with searchable, topic-filtered case studies, public-source links, responsive navigation and reduced-motion support.',
    stack: ['React', 'TypeScript', 'Vite', 'Wouter'],
  },
];
