import { Link } from 'wouter';
import { ArrowRight } from 'lucide-react';
import { FEATURED_CASE_IDS, HOW_I_LEAD } from '@/data/home';
import { CASES } from '@/data/cases';
import { Reveal } from '@/components/motion';
import { claimText } from '@workspace/website-claims';

const portrait = `${import.meta.env.BASE_URL}graham-oneill.jpg`;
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
          <p className="eyebrow stagger" style={{ ['--d' as string]: 0 }}>Benefits access, tax and public programs</p>
          <h1 id="hero-title" className="stagger" style={{ ['--d' as string]: 1 }}>
            I make <em>complex public programs</em> easier to use—and easier to run.
          </h1>
          <p className="lede stagger" style={{ ['--d' as string]: 2 }}>
            For {claimText('career.experience-years')} I’ve led public programs and the teams and partners behind them, from
            Philadelphia’s city government and a national network of free tax practitioners to Maryland’s Office of
            Benefits Access. I started on the benefits phones, and I still start from what a program asks of the person
            applying.
          </p>
          <div className="actions">
            <Link className="button" href="/work" data-testid="link-hero-work">
              See my work <ArrowRight size={18} aria-hidden="true" className="btn-arrow" />
            </Link>
            <Link className="button secondary" href="/resume" data-testid="link-hero-resume">View my resume</Link>
          </div>
        </div>
        <div className="hero-portrait stagger" style={{ ['--d' as string]: 2 }}>
          <div className="portrait-frame">
            <img src={portrait} alt={`Portrait of ${claimText('identity.founder-name')}`} width={385} height={385} data-testid="img-portrait" />
          </div>
          <div className="bridge" aria-hidden="true">
            <span>Families</span>
            <svg viewBox="0 0 120 24" className="bridge-line"><path d="M2 12 C 30 -4, 90 28, 118 12" /></svg>
            <span>Agencies</span>
          </div>
        </div>
      </section>

      <section className="lead" aria-labelledby="lead-title">
        <Reveal as="h2" id="lead-title">How I lead</Reveal>
        <ul className="lead-points">
          {HOW_I_LEAD.map((point, i) => (
            <Reveal as="li" key={point.title} delay={i * 70}>
              <h3>{point.title}</h3>
              <p>{point.body}</p>
            </Reveal>
          ))}
        </ul>
      </section>

      <section className="band" aria-labelledby="featured-title">
        <Reveal as="h2" id="featured-title">Selected work</Reveal>
        <ul className="stats stats-three">
          {featured.map((c, i) => (
            <Reveal as="li" key={c.id} delay={i * 90} className={`stat accent-${c.accent}`} data-testid={`featured-${c.id}`}>
              {c.figure && (
                <p className="stat-figure">
                  <span className="num">{c.figure.num}</span>{' '}
                  <span className="label">{c.figure.label}</span>
                </p>
              )}
              <h3>
                <Link href={`/work#case-${c.id}`} data-testid={`link-featured-${c.id}`}>{c.title}</Link>
              </h3>
            </Reveal>
          ))}
        </ul>
        <p className="builds-more">
          I also build software on the rules public programs use.{' '}
          <Link href="/tools" data-testid="link-home-tools">Try my tools</Link>
        </p>
      </section>

      <Reveal as="section" className="cta" aria-labelledby="cta-title">
        <h2 id="cta-title">Hiring or looking for a collaborator?</h2>
        <p>Tell me what your team is trying to improve.</p>
        <div className="actions">
          <Link className="button" href="/contact" data-testid="link-cta-contact">
            Get in touch <ArrowRight size={18} aria-hidden="true" className="btn-arrow" />
          </Link>
          <a className="button secondary" href={`${import.meta.env.BASE_URL}downloads/graham-oneill-resume.pdf`} data-testid="link-cta-resume-pdf">Download my resume (PDF)</a>
        </div>
      </Reveal>
    </>
  );
}
