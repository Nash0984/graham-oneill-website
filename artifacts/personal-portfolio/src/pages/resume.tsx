import { Download, ExternalLink } from "lucide-react";
import { LinkLabelWithArrow } from "@/components/link-label-with-arrow";
import { Link } from "wouter";
import resume from "@/data/resume-data.json";
import { resolveClaimReferences } from "@workspace/website-claims";
import { resumeLineSources } from "@/data/resume-sources";

const baseUrl = import.meta.env.BASE_URL;
const resumeContent = resolveClaimReferences(resume);

function ResumeLine({ rawText, text }: { rawText: string; text: string }) {
  const sources = resumeLineSources(rawText);
  return (
    <li>
      {text}
      {sources.length > 0 && (
        <span className="resume-source">
          Source:{" "}
          {sources.map((source, index) => (
            <span key={source.url}>
              {index > 0 && "; "}
              <a href={source.url} target="_blank" rel="noreferrer">
                <LinkLabelWithArrow label={source.label} size={13} />
              </a>
            </span>
          ))}
        </span>
      )}
    </li>
  );
}

export default function Resume() {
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
        Read my <Link href="/work">selected work</Link> for the decisions behind these roles and links to the source
        material, try my <Link href="/tools">tools</Link>, and see the <Link href="/software">software I’ve built</Link>.
      </p>

      <nav className="resume-downloads" aria-label="Resume downloads">
        <a
          className="button"
          href={`${baseUrl}downloads/graham-oneill-resume.pdf`}
          download="graham-oneill-resume.pdf"
          target="_blank"
          rel="noreferrer"
        >
          <Download size={17} aria-hidden="true" /> Download my resume (PDF)
        </a>
        <a
          className="button secondary"
          href={`${baseUrl}downloads/graham-oneill-resume.docx`}
          download="graham-oneill-resume.docx"
          target="_blank"
          rel="noreferrer"
        >
          <Download size={17} aria-hidden="true" /> Download my resume (Word)
        </a>
      </nav>

      <section className="resume-section" aria-labelledby="experience-title">
        <h2 id="experience-title">Experience</h2>
        <ol className="resume-roles">
          {resumeContent.roles.map((role, roleIndex) => (
            <li key={`${role.company}-${role.dates}`}>
              <div className="resume-role-head">
                <h3>{role.company}</h3>
                <span className="meta">{role.dates}</span>
              </div>
              <p className="meta resume-role-title">{role.title}</p>
              {role.bullets.length > 0 && (
                <ul>
                  {role.bullets.map((bullet, bulletIndex) => (
                    <ResumeLine key={bullet} rawText={resume.roles[roleIndex].bullets[bulletIndex]} text={bullet} />
                  ))}
                </ul>
              )}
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
            {[...resumeContent.education, ...resumeContent.service].map((item, index) => (
              <ResumeLine key={item} rawText={[...resume.education, ...resume.service][index]} text={item} />
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
