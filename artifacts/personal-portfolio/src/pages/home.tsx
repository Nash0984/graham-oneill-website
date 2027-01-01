import { Link } from 'wouter';
import { FEATURED_CASE_IDS, HOW_I_LEAD } from '@/data/home';
import { CASES } from '@/data/cases';
import { claimText } from '@workspace/website-claims';

const portraitBase = `${import.meta.env.BASE_URL}graham-oneill`;
const featured = FEATURED_CASE_IDS.map((id) => {
  const found = CASES.find((c) => c.id === id);
  if (!found) throw new Error(`Featured case ${id} is not in CASES`);
  return found;
});

export default function Home() {
  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-text">
          <p className="eyebrow">Benefits access, tax and public programs</p>
          <h1 id="hero-title">
            I make <em>complex public programs</em> easier to use—and easier to run.
          </h1>
          <p className="lede">
            Across {claimText('career.experience-years')} in public service, legal research and benefits and tax work, I've led public programs and the teams and partners behind them. That includes Philadelphia's Earned Income Tax Credit campaign, national Volunteer Income Tax Assistance coalitions and directing Maryland's Office of Benefits Access.
          </p>
          <div className="actions">
            <Link className="button" href="/work" data-testid="link-hero-work">
              See selected work
            </Link>
            <Link className="button secondary" href="/tools" data-testid="link-hero-tools">Try the tools</Link>
            <Link className="button secondary" href="/resume" data-testid="link-hero-resume">View resume</Link>
          </div>
        </div>
        <div className="hero-portrait">
          <div className="portrait-frame">
            <picture>
              <source srcSet={`${portraitBase}.avif`} type="image/avif" />
              <source srcSet={`${portraitBase}.webp`} type="image/webp" />
              <img
                src={`${portraitBase}.jpg`}
                alt={`Portrait of ${claimText('identity.founder-name')}`}
                width={385}
                height={385}
                fetchPriority="high"
                decoding="async"
                data-testid="img-portrait"
              />
            </picture>
          </div>
          <div className="bridge" aria-hidden="true">
            <span>Families</span>
            <svg viewBox="0 0 120 24" className="bridge-line"><path d="M2 12 C 30 -4, 90 28, 118 12" /></svg>
            <span>Agencies</span>
          </div>
        </div>
      </section>

      <section className="lead" aria-labelledby="lead-title">
        <h2 id="lead-title">How I lead</h2>
        <ul className="lead-points">
          {HOW_I_LEAD.map((point) => (
            <li key={point.title}>
              <h3>{point.title}</h3>
              <p>{point.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="band" aria-labelledby="featured-title">
        <h2 id="featured-title">Selected work</h2>
        <ul className="stats stats-three">
          {featured.map((c) => (
            <li key={c.id} className={`stat accent-${c.accent}`} data-testid={`featured-${c.id}`}>
              {c.figure && (
                <p className="stat-figure">
                  <span className="num">{c.figure.num}</span>{' '}
                  <span className="label">{c.figure.label}</span>
                </p>
              )}
              <h3>
                <Link href={`/work#case-${c.id}`} data-testid={`link-featured-${c.id}`}>{c.title}</Link>
              </h3>
            </li>
          ))}
        </ul>
      </section>

      <section className="home-tools" aria-labelledby="home-tools-title">
        <div className="home-tools-head">
          <h2 id="home-tools-title">Tools</h2>
          <p>I also build software on the rules public programs use—eight free browser tools and six connected systems, with sources beside every result.</p>
        </div>
        <ul className="home-tools-grid">
          <li className="home-tools-card">
            <h3><Link href="/tools/tax-credits-and-benefits-screening">Tax Help and Benefits in One Visit</Link></h3>
            <p>One tax-site intake estimates a refund, checks public benefits and prints a plan the family takes home.</p>
          </li>
          <li className="home-tools-card">
            <h3><Link href="/tools/benefits-by-immigration-status">Benefits by Immigration Status</Link></h3>
            <p>Reads the code on a green card, I-94 or work permit and shows which of 19 federal programs that status opens now, after a wait or not at all.</p>
          </li>
          <li className="home-tools-card">
            <h3><Link href="/tools/medical-exemption-form-checker">Medical Exemption Form Checker</Link></h3>
            <p>Shows whether a SNAP or Medicaid medical form is needed, and checks one against the federal rules.</p>
          </li>
          <li className="home-tools-card">
            <h3><Link href="/tools/plain-language-public-benefits-glossary">Plain Language Benefits Glossary</Link></h3>
            <p>Explains 267 benefit and tax terms in English or Spanish, checks notices and texts, decodes letters and builds IRS letter checklists.</p>
          </li>
        </ul>
        <div className="actions">
          <Link className="button" href="/tools" data-testid="link-home-tools">See all 14 tools</Link>
        </div>
      </section>

      <section className="cta" aria-labelledby="cta-title">
        <h2 id="cta-title">Hiring or looking for a collaborator?</h2>
        <p>I'm looking for a full-time senior leadership role across public programs, policy, advocacy or civic-technology delivery. Alongside that search, I advise agencies on rules and operations through Applied Policy Systems.</p>
        <div className="actions">
          <Link className="button" href="/contact" data-testid="link-cta-contact">
            Get in touch
          </Link>
          <a className="button secondary" href={`${import.meta.env.BASE_URL}downloads/graham-oneill-resume.pdf`} data-testid="link-cta-resume-pdf">Download resume (PDF)</a>
        </div>
      </section>
    </>
  );
}
