import { Link } from 'wouter';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { AUDIENCES, CREDENTIAL, STATS, STRENGTHS } from '@/data/home';
import { BUILDS } from '@/data/builds';
import { CountUp, Reveal } from '@/components/motion';
import { SoftwareAtlas } from '@/components/software-atlas';
import { claimText } from '@workspace/website-claims';

const portrait = `${import.meta.env.BASE_URL}graham-oneill.jpg`;

export default function Home() {
  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-text">
          <p className="eyebrow stagger" style={{ ['--d' as string]: 0 }}>Safety net programs, partnerships and teams</p>
          <h1 id="hero-title" className="stagger" style={{ ['--d' as string]: 1 }}>
            I make <em>complex public programs</em> easier to use—and easier to run.
          </h1>
          <p className="lede stagger" style={{ ['--d' as string]: 2 }}>
            For {claimText('career.experience-years')} I’ve led public programs from almost every seat: the benefits phones,
            a city government, a nonprofit tax coalition, a national practitioner network, an IRS advisory committee and
            Maryland’s Office of Benefits Access. I run portfolios and teams, keep government partners and funders on one
            plan, and get policy, operations and product teams to agree on what a program owes the people it serves. The
            work has covered benefits access, tax credits, payment accuracy, AI policy, health partnerships and reentry.
          </p>
          <p className="hero-software stagger" style={{ ['--d' as string]: 3 }}>
            <strong>I also build software.</strong> It helps me work with product and engineering teams on what the rules
            require.
          </p>
          <p className="audience stagger" style={{ ['--d' as string]: 4 }}>
            <span className="audience-label">I work with</span>
            <span className="audience-chips">
              {AUDIENCES.map((a) => <span key={a} className="chip">{a}</span>)}
            </span>
          </p>
          <div className="actions">
            <Link className="button" href="/work" data-testid="link-hero-work">
              Read my case studies <ArrowRight size={18} aria-hidden="true" className="btn-arrow" />
            </Link>
            <Link className="button secondary" href="/resume" data-testid="link-hero-resume">View my resume</Link>
          </div>
        </div>
        <div className="hero-portrait stagger" style={{ ['--d' as string]: 2 }}>
          <div className="portrait-frame">
            <img src={portrait} alt={`Portrait of ${claimText('identity.founder-name')}`} width={385} height={385} data-testid="img-portrait" />
          </div>
          <div className="bridge" aria-hidden="true">
            <span>Tax filing</span>
            <svg viewBox="0 0 120 24" className="bridge-line"><path d="M2 12 C 30 -4, 90 28, 118 12" /></svg>
            <span>Benefits</span>
          </div>
        </div>
      </section>

      <section aria-labelledby="bring-title" className="bring">
        <Reveal as="h2" id="bring-title">How I lead programs</Reveal>
        <ol className="strengths">
          {STRENGTHS.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 80} className="strength">
              <span className="strength-n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </Reveal>
          ))}
        </ol>
      </section>

      <section className="band" aria-labelledby="results-title">
        <Reveal as="h2" id="results-title">Results from programs I worked on</Reveal>
        <ul className="stats">
          {STATS.map((s, i) => (
            <Reveal as="li" key={s.num} delay={i * 90} className={`stat accent-${s.accent}`} data-testid={`stat-${i}`}>
              {s.count ? <CountUp {...s.count} finalText={s.num} /> : <span className="num">{s.num}</span>}
              <span className="label">{s.label}</span>
              <a className="stat-source" href={s.source.href}>
                {s.source.label}
                <ArrowUpRight size={15} aria-hidden="true" className="ext" />
              </a>
            </Reveal>
          ))}
        </ul>
        <Reveal as="p" className="credential">{CREDENTIAL}</Reveal>
      </section>

      {BUILDS.length > 0 && (
      <section className="builds" id="software" aria-labelledby="builds-title">
        <Reveal as="div" className="builds-heading">
          <p className="eyebrow">Software I built</p>
          <h2 id="builds-title">What I built for applicants and staff</h2>
          <p className="lede">
            I use code to work through questions I’ve faced in programs: how to confirm income, hand off a return for
            review or explain a benefit estimate. Pick a project to see the code, the tradeoffs and what the examples
            don’t establish. The interactive scenarios use fictional data.
          </p>
        </Reveal>
        <SoftwareAtlas />
        <p className="builds-more">
          <Link href="/work#software" data-testid="link-home-software-work">See how the software connects to the case studies</Link>
        </p>
      </section>
      )}


      <Reveal as="section" className="cta" aria-labelledby="cta-title">
        <h2 id="cta-title">Hiring or looking for a collaborator?</h2>
        <p>My resume puts the roles and dates in one place. If the work looks relevant, tell me what your team is trying to improve.</p>
        <div className="actions">
          <Link className="button" href="/contact" data-testid="link-cta-contact">
            Get in touch <ArrowRight size={18} aria-hidden="true" className="btn-arrow" />
          </Link>
          <Link className="button secondary" href="/resume">View my resume</Link>
        </div>
      </Reveal>
    </>
  );
}
