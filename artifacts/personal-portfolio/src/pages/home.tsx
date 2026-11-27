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
          <p className="eyebrow stagger" style={{ ['--d' as string]: 0 }}>Public benefits and tax administration</p>
          <h1 id="hero-title" className="stagger" style={{ ['--d' as string]: 1 }}>
            I make <em>complex public programs</em> easier to use—and easier to run.
          </h1>
          <p className="lede stagger" style={{ ['--d' as string]: 2 }}>
            For {claimText('career.experience-years')} I’ve worked where tax help and public benefits meet. I started on the
            benefits phones at Benefits Data Trust, ran Philadelphia’s EITC campaign, ran free tax sites, directed a national
            network of free tax practitioners and directed Maryland’s Office of Benefits Access. The same families renew SNAP
            at one office and claim the EITC at another, often months apart. My work is making those two systems serve them
            as one.
          </p>
          <p className="hero-software stagger" style={{ ['--d' as string]: 3 }}>
            <strong>I also build software.</strong> I’ve built tools for income checks, SNAP quality control review and free
            tax preparation, written to the same rules caseworkers and preparers use.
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
            <a className="button secondary" href="#software" data-testid="link-hero-software">See the software</a>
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

      <section aria-labelledby="bring-title" className="bring">
        <Reveal as="h2" id="bring-title">How I’ve moved programs from plan to practice</Reveal>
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
