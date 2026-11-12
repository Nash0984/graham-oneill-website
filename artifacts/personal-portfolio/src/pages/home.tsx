import { Link } from 'wouter';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { usePageMeta } from '@/hooks/use-page-meta';
import { META } from '@/data/site';
import { AUDIENCES, CREDENTIAL, STATS, STRENGTHS } from '@/data/home';
import { BUILDS } from '@/data/builds';
import { CountUp, Reveal } from '@/components/motion';

const portrait = `${import.meta.env.BASE_URL}graham-oneill.jpg`;

export default function Home() {
  usePageMeta({ ...META.home, home: true });
  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-text">
          <p className="eyebrow stagger" style={{ ['--d' as string]: 0 }}>Public benefits and tax administration</p>
          <h1 id="hero-title" className="stagger" style={{ ['--d' as string]: 1 }}>
            I make <em>complex public programs</em> easier to use—and easier to run.
          </h1>
          <p className="lede stagger" style={{ ['--d' as string]: 2 }}>
            Families often deal with tax filing and public benefits through separate offices. For 15 years, I have worked
            across that divide—from free tax sites to directing a state benefits office.
          </p>
          <p className="hero-software stagger" style={{ ['--d' as string]: 3 }}>
            <strong>I also write code</strong> to turn policy into practical tools. My software work includes tax
            preparation, VITA administration, tax-benefit screening and predictive analytics.
          </p>
          <p className="audience stagger" style={{ ['--d' as string]: 4 }}>
            <span className="audience-label">I work with</span>
            <span className="audience-chips">
              {AUDIENCES.map((a) => <span key={a} className="chip">{a}</span>)}
            </span>
          </p>
          <div className="actions stagger" style={{ ['--d' as string]: 5 }}>
            <Link className="button" href="/work" data-testid="link-hero-work">
              See the case studies <ArrowRight size={18} aria-hidden="true" className="btn-arrow" />
            </Link>
            <Link className="button secondary" href="/contact" data-testid="link-hero-contact">Get in touch</Link>
          </div>
        </div>
        <div className="hero-portrait stagger" style={{ ['--d' as string]: 2 }}>
          <div className="portrait-frame">
            <img src={portrait} alt="Portrait of Graham O’Neill" width={385} height={385} data-testid="img-portrait" />
          </div>
          <div className="bridge" aria-hidden="true">
            <span>Tax filing</span>
            <svg viewBox="0 0 120 24" className="bridge-line"><path d="M2 12 C 30 -4, 90 28, 118 12" /></svg>
            <span>Benefits</span>
          </div>
        </div>
      </section>

      <section className="band" aria-labelledby="results-title">
        <Reveal as="h2" id="results-title">Selected results</Reveal>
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
      <section className="builds" aria-labelledby="builds-title">
        <Reveal as="div" className="builds-heading">
          <p className="eyebrow">Software and prototypes</p>
          <h2 id="builds-title">I build the tools, too.</h2>
          <p className="lede">
            Alongside public-benefit and tax-program work, I build usable software for turning policy into working systems.
          </p>
        </Reveal>
        <ul className="build-grid">
          {BUILDS.map((build, i) => (
            <Reveal as="li" key={build.id} delay={i * 80} className="build-card">
              <article aria-labelledby={`build-${build.id}`}>
                <p className="build-kind">{build.kind}</p>
                <h3 id={`build-${build.id}`}>{build.title}</h3>
                <p className="build-summary">{build.summary}</p>
                <ul className="build-stack" aria-label={`${build.title} technologies`}>
                  {build.stack.map((technology) => <li key={technology}>{technology}</li>)}
                </ul>
                {build.href && build.linkLabel && (
                  <a className="build-link" href={build.href}>
                    {build.linkLabel}
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                )}
              </article>
            </Reveal>
          ))}
        </ul>
      </section>
      )}

      <section aria-labelledby="bring-title" className="bring">
        <Reveal as="h2" id="bring-title">Making public services simpler to reach, use, and deliver.</Reveal>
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
        <h2 id="cta-title">Let’s talk about what you’re working on.</h2>
        <p>Whether you’re shaping a public program or building software for one, I’d like to hear what you’re trying to solve.</p>
        <div className="actions">
          <Link className="button" href="/contact" data-testid="link-cta-contact">
            Get in touch <ArrowRight size={18} aria-hidden="true" className="btn-arrow" />
          </Link>
        </div>
      </Reveal>
    </>
  );
}
