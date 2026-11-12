import { Download, ExternalLink } from "lucide-react";
import { Link } from "wouter";
import resume from "@/data/resume-data.json";
import { resolveClaimReferences } from "@workspace/website-claims";
import { usePageMeta } from "@/hooks/use-page-meta";
import { META } from "@/data/site";

const baseUrl = import.meta.env.BASE_URL;
const resumeContent = resolveClaimReferences(resume);

export default function Resume() {
  usePageMeta(META.resume);
  return (
    <>
      <header className="page-head resume-head">
        <p className="eyebrow">Resume</p>
        <h1>{resumeContent.name}</h1>
        <p className="resume-role">{resumeContent.headline}</p>
        <p className="meta resume-contact">
          <a href={`mailto:${resumeContent.contact.email}`}>{resumeContent.contact.email}</a>
          <span aria-hidden="true"> · </span>
          <a href={`https://${resumeContent.contact.linkedin}`} target="_blank" rel="noreferrer">
            LinkedIn <ExternalLink size={14} aria-hidden="true" />
          </a>
        </p>
      </header>

      <p className="summary">{resumeContent.summary}</p>
      <p>
        My <Link href="/work">work portfolio</Link> connects that experience to source-backed software examples
        and interactive walkthroughs. Program results and software demonstrations are identified separately.
      </p>

      <nav className="resume-downloads" aria-label="Resume downloads">
        <a
          className="button"
          href={`${baseUrl}downloads/graham-oneill-resume.pdf`}
          download="graham-oneill-resume.pdf"
          target="_blank"
          rel="noreferrer"
        >
          <Download size={17} aria-hidden="true" /> Download PDF resume
        </a>
        <a
          className="button secondary"
          href={`${baseUrl}downloads/graham-oneill-resume.docx`}
          download="graham-oneill-resume.docx"
          target="_blank"
          rel="noreferrer"
        >
          <Download size={17} aria-hidden="true" /> Download Word resume
        </a>
      </nav>

      <section className="resume-section" aria-labelledby="experience-title">
        <h2 id="experience-title">Experience</h2>
        <ol className="resume-roles">
          {resumeContent.roles.map((role) => (
            <li key={`${role.company}-${role.dates}`}>
              <div className="resume-role-head">
                <h3>{role.company}</h3>
                <span className="meta">{role.dates}</span>
              </div>
              <p className="meta resume-role-title">{role.title}</p>
              <ul>
                {role.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
              </ul>
            </li>
          ))}
        </ol>
      </section>

      <div className="resume-details">
        <section className="resume-section" aria-labelledby="focus-title">
          <h2 id="focus-title">Leadership &amp; technical focus</h2>
          <ul className="resume-skills">
            {resumeContent.skills.map((skill) => (
              <li key={skill.category}>
                <strong>{skill.category}:</strong> {skill.items}
              </li>
            ))}
          </ul>
        </section>

        <section className="resume-section" aria-labelledby="education-title">
          <h2 id="education-title">Education, certification &amp; service</h2>
          <ul>
            {[...resumeContent.education, ...resumeContent.service].map((item) => <li key={item}>{item}</li>)}
          </ul>
        </section>
      </div>
    </>
  );
}
