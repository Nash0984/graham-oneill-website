import { useEffect } from 'react';
import { Link, useLocation } from 'wouter';
import { JawnName } from '@/components/jawn-name';

const TOOLS = [
  {
    href: '/tools/tax-credits-and-benefits-screening',
    testId: 'link-tool-tax-credits',
    title: 'Tax credits and benefits screening',
    text: 'Set a household’s filing status, children, wages, rent and child care. See its 2026 Earned Income and Child Tax Credits, why the refund does not count against benefits, and a SNAP screen it agrees to first.',
  },
  {
    href: '/tools/multi-program-screen',
    testId: 'link-tool-multi-program',
    title: 'Multi-program screen',
    text: 'Check one household against the income limits for SNAP, Medicaid or CHIP, home energy help and SSI, under federal rules or Pennsylvania’s. It answers unknown where it has no sourced limit.',
  },
  {
    href: '/tools/snap-payment-accuracy-check',
    testId: 'link-tool-payment-accuracy',
    title: 'SNAP payment accuracy check',
    text: 'Enter what the agency issued and what a reviewer verified. See the correct benefit, the over- or underissuance, and whether it is over the $59 error threshold for fiscal year 2027.',
  },
  {
    href: '/tools/state-cost-share',
    testId: 'link-tool-cost-share',
    title: 'State cost share',
    text: 'Enter a State’s payment error rates and a year of SNAP benefits. See the share of benefit costs the State pays from fiscal year 2028, and whether a high rate delays the start.',
  },
];

export default function Tools() {
  const [, navigate] = useLocation();
  // The software notes moved to their own page on Nov 29, 2026; older links to /tools#software follow them.
  useEffect(() => {
    if (window.location.hash === '#software') navigate('/software', { replace: true });
  }, [navigate]);

  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Tools</p>
        <h1>Tools you can run</h1>
        <p className="lede">
          I build software on the rules agencies use, so a program team can see what a rule does to a case before it
          changes a notice or a screen. Each tool runs in your browser on a case you set, and each figure taken from a
          rule links to the law, regulation or notice it comes from.
        </p>
      </header>
      <ul className="tool-list">
        {TOOLS.map((tool) => (
          <li key={tool.href} className="tool-card">
            <h2><Link href={tool.href} data-testid={tool.testId}>{tool.title}</Link></h2>
            <p>{tool.text}</p>
          </li>
        ))}
      </ul>
      <p>
        The tools run code from <JawnName /> and my quality control review platform. Read about those projects, and two
        that need a server, on <Link href="/software" data-testid="link-tools-software">Software I’ve built</Link>.
      </p>
    </>
  );
}
