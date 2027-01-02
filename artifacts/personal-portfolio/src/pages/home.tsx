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
          <p className="eyebrow">Public benefits &middot; Tax policy &middot; Civic technology</p>
          <h1 id="hero-title">
            I make <em>public benefits</em> and tax programs easier to use and run.
          </h1>
          <p className="lede">
            Across {claimText('career.experience-years')} in public service, I've led public programs and the teams and partners behind them, from Maryland's Office of Benefits Access to national free tax coalitions. Reaching eligible families depends on more than outreach: it takes workable intake, renewals, notices and rules.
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
        <div className="section-head">
          <h2 id="featured-title">Selected work</h2>
          <Link className="section-more" href="/work" data-testid="link-home-work">All {CASES.length} examples</Link>
        </div>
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

      <div className="home-spread">
        <section className="home-col" aria-labelledby="home-tools-title">
          <div className="section-head">
            <h2 id="home-tools-title">Tools</h2>
            <Link className="section-more" href="/tools" data-testid="link-home-tools">8 browser tools and 6 systems</Link>
          </div>
          <p className="home-col-intro">I also build software on public benefit and tax rules: eight browser tools and six connected systems, every answer cited.</p>
          <ul className="editorial-list">
            <li>
              <h3><Link href="/tools/tax-credits-and-benefits-screening">Tax Help and Benefits in One Visit</Link></h3>
              <p>Estimate refunds, screen benefits and print a family plan.</p>
            </li>
            <li>
              <h3><Link href="/tools/benefits-by-immigration-status">Benefits by Immigration Status</Link></h3>
              <p>Match card codes to 19 federal programs under current law.</p>
            </li>
            <li>
              <h3><Link href="/tools/medicaid-timeline">2027 Medicaid Rule Timeline Checker</Link></h3>
              <p>Track when 2027 Medicaid work rules, renewals and deadlines take effect.</p>
            </li>
            <li>
              <h3><Link href="/tools/plain-language-public-benefits-glossary">Benefits Letters and Plain Language Tools</Link></h3>
              <p>267 terms, core ones also in Spanish, plus notice and letter checks.</p>
            </li>
          </ul>
        </section>

        <section className="home-col" aria-labelledby="home-publications-title">
          <div className="section-head">
            <h2 id="home-publications-title">Publications</h2>
            <Link className="section-more" href="/publications" data-testid="link-home-publications">All publications</Link>
          </div>
          <p className="home-col-intro">Reports, talks and field notes on how rules, notices and software decide who keeps support.</p>
          <ul className="editorial-list">
            <li>
              <h3><Link href="/notes/shared-rules-infrastructure-and-benefits-outreach">Shared Rules Infrastructure and Benefits Outreach</Link></h3>
              <p>Five rules for pairing dated eligibility code with paid community navigators.</p>
            </li>
            <li>
              <h3><Link href="/notes/filing-season-2027-and-td-10064">Immigration Status and Tax Credit Refunds in 2027</Link></h3>
              <p>Who can lose refundable credits under Treasury's December 2026 rule.</p>
            </li>
            <li>
              <h3><Link href="/notes/snap-cost-shifts-sampling-noise-and-asset-tests">SNAP Cost Shifts, Sampling Noise and Asset Tests</Link></h3>
              <p>How new federal cost shifts, sampling error and asset limits affect agencies.</p>
            </li>
            <li>
              <h3><Link href="/publications#published">Electronic Tax Administration Advisory Committee report</Link></h3>
              <p>IRS Publication 3415 recommendations on e-file access and identity checks.</p>
            </li>
          </ul>
        </section>
      </div>

      <section className="cta" aria-labelledby="cta-title">
        <div className="cta-copy">
          <h2 id="cta-title">Hiring or looking for a collaborator?</h2>
          <p>I'm open to direct full-time leadership roles, scoped Q1/Q2 contract sprints or sprint-to-permanency, and Standing Strategic Partner advisory work through Applied Policy Systems LLC.</p>
        </div>
        <div className="actions">
          <Link className="button" href="/contact" data-testid="link-cta-contact">
            Get in touch
          </Link>
          <a className="button secondary" href={`${import.meta.env.BASE_URL}downloads/graham-oneill-resume.pdf`} data-testid="link-cta-resume-pdf">Resume (PDF)</a>
        </div>
      </section>
    </>
  );
}
