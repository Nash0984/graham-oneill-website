export const SITE_NAME = 'Graham O’Neill';
export const EMAIL = 'graham.oneill@gmail.com';
export const LINKEDIN = 'https://www.linkedin.com/in/grahamoneill1';

export const NAV = [
  { href: '/', label: 'Home', key: 'home' },
  { href: '/work', label: 'Work', key: 'work' },
  { href: '/writing', label: 'Writing', key: 'writing' },
  { href: '/resume', label: 'Résumé', key: 'resume' },
  { href: '/contact', label: 'Contact', key: 'contact' },
] as const;

export type Accent = 'rust' | 'green' | 'ochre' | 'plum';

export const META = {
  home: {
    title: 'Home',
    description:
      'Graham O’Neill connects tax filing with public-benefit policy and builds software for state agencies, nonprofits, funders and technology teams.',
  },
  work: {
    title: 'Work',
    description:
      'Case studies from Graham O’Neill’s work connecting tax filing with SNAP, Medicaid and the EITC in Maryland and Philadelphia, each linked to the public record.',
  },
  writing: {
    title: 'Writing and service',
    description:
      'Publications, advisory committees and public service by Graham O’Neill on tax administration and public benefits.',
  },
  resume: {
    title: 'Résumé',
    description:
      'Executive résumé of Graham O’Neill across public-program leadership, policy, technology and administration in tax and benefits.',
  },
  contact: {
    title: 'Contact',
    description:
      'How to reach Graham O’Neill about tax filing, free tax preparation and safety-net eligibility work.',
  },
  notFound: {
    title: 'Page not found',
    description: 'The page you asked for is not on this site. Go to the home page or use the menu.',
  },
} as const;
