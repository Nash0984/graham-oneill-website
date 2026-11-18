import { claimText } from '@workspace/website-claims';

export const SITE_NAME = claimText('identity.founder-name');
export const EMAIL = 'contact@grahamoneill.com';
export const LINKEDIN = 'https://www.linkedin.com/in/grahamoneill1';

export const NAV = [
  { href: '/', label: 'Home', key: 'home' },
  { href: '/work', label: 'Work', key: 'work' },
  { href: '/writing', label: 'Writing', key: 'writing' },
  { href: '/resume', label: 'Resume', key: 'resume' },
  { href: '/contact', label: 'Contact', key: 'contact' },
] as const;

export type Accent = 'rust' | 'green' | 'ochre' | 'plum';

export const META = {
  home: {
    title: 'Home',
    description:
      'I bring tax and public-benefit leadership together with hands-on software work: casework, VITA preparation, QC review and explainable calculations.',
  },
  work: {
    title: 'Work',
    description:
      'I share policy case studies I sourced from Maryland and Philadelphia, alongside software I built for related problems, with links to the code.',
  },
  writing: {
    title: 'Writing and service',
    description:
      'I share reports I wrote or edited, research I co-authored, and my advisory, speaking and media work on tax and public benefits.',
  },
  resume: {
    title: 'Resume',
    description:
      'I bring public-program leadership, policy, technology and administration experience across tax and benefits.',
  },
  contact: {
    title: 'Contact',
    description:
      'Contact me about public policy, program operations, software development and partnerships across tax and public benefits.',
  },
  notFound: {
    title: 'Page not found',
    description: 'The page you asked for is not on this site. Go to the home page or use the menu.',
  },
} as const;
