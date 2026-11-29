import { Link } from 'wouter';
import { JawnName } from '@/components/jawn-name';
import { BUILDS, CODE_IS_PUBLIC } from '@/data/builds';

export default function Software() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow"><Link href="/tools" data-testid="link-software-tools">Tools</Link></p>
        <h1>Software I’ve built</h1>
        <p className="lede">
          Four projects for benefits and tax programs. Parts of <JawnName /> and my quality control review platform run
          on my <Link href="/tools">Tools</Link> page. The other two need a server and a database, so they don’t run on
          this site.
        </p>
      </header>
      <ul className="software-list">
        {BUILDS.map((build) => (
          <li key={build.id} id={`software-${build.id}`} className={`software-entry accent-${build.accent}`}>
            <p className="software-kind">{build.kind}</p>
            <h2>{build.id === 'jawn' ? <JawnName /> : build.title}</h2>
            <p className="software-purpose">{build.purpose}</p>
            <p>{build.summary}</p>
            {build.tools ? (
              <p className="software-runs">
                Runs here: {build.tools.map((tool, index) => (
                  <span key={tool.href}>{index > 0 ? ', ' : ''}<Link href={tool.href} data-testid={`link-software-${build.id}-tool`}>{tool.label}</Link></span>
                ))}.
              </p>
            ) : (
              <p className="software-runs">Doesn’t run on this site: it needs a server and a database.</p>
            )}
            <h3>What it is not</h3>
            <ul className="software-boundary">
              {build.boundary.map((line) => <li key={line}>{line}</li>)}
            </ul>
            <h3>{CODE_IS_PUBLIC ? 'Read the code' : 'Code reviewed'}</h3>
            <ul className="software-sources">
              {[...build.sources, ...(build.href && build.linkLabel ? [{ label: build.linkLabel, href: build.href }] : [])].map((source) => (
                <li key={source.href}>{CODE_IS_PUBLIC ? <a href={source.href}>{source.label}</a> : source.label}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <p className="sources-note">
        {CODE_IS_PUBLIC
          ? 'Links are pinned to the reviewed commit.'
          : <>The code is in private repositories. It’s available on request through my <Link href="/contact">contact page</Link>.</>}
      </p>
    </>
  );
}
