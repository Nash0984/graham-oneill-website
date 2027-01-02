import { Download, ExternalLink } from "lucide-react";
import { LinkLabelWithArrow } from "@/components/link-label-with-arrow";
import { Link } from "wouter";
import resume from "@/data/resume-data.json";
import { resolveClaimReferences } from "@workspace/website-claims";
import { resumeLineSources } from "@/data/resume-sources";
import { BOARDS } from "@/data/boards";
import { EntryList } from "@/components/entry-list";
import { PageWithIndex } from "@/components/on-this-page";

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
              <a href={source.url}>
                <LinkLabelWithArrow label={source.label} size={13} />
              </a>
            </span>
          ))}
        </span>
      )}
    </li>
  );
}

/** The resume's sections, in page order, for the list beside them. */
const INDEX = [
  { id: "experience-title", label: "Experience", testId: "link-index-experience" },
  { id: "focus-title", label: "Leadership and technical focus", testId: "link-index-focus" },
  { id: "education-title", label: "Education and certification", testId: "link-index-education" },
  { id: "boards", label: "Boards and committees", testId: "link-index-boards" },
];

export default function Resume() {
  return (
    <>
      <header className="page-head resume-head">
        <p className="eyebrow">Resume</p>
        <h1>{resumeContent.name}</h1>
        <p className="resume-role">{resumeContent.headline}</p>
        <p className="meta resume-contact">
          <a href={`mailto:${resumeContent.contact.email}`}>{resumeContent.contact.email}</a>
          <span aria-hidden="true"> | </span>
          <a href={`https://${resumeContent.contact.linkedin}`}>
            LinkedIn <ExternalLink size={14} aria-hidden="true" />
          </a>
          <span aria-hidden="true"> | </span>
          <a href={`https://${resumeContent.contact.github}`}>
            GitHub <ExternalLink size={14} aria-hidden="true" />
          </a>
        </p>
      </header>

      <p className="summary">{resumeContent.summary}</p>
      <p>
        <Link href="/work">Selected work</Link> covers the decisions behind these roles, with links to the source
        material. <Link href="/publications">Publications</Link> collects my published reports, talks and policy
        notes, and the <Link href="/tools">tools</Link> are ready to try.
      </p>

      <nav className="resume-downloads" aria-label="Resume downloads">
        <a
          className="button"
          href={`${baseUrl}downloads/graham-oneill-resume.pdf`}
          download="graham-oneill-resume.pdf"
        >
          <Download size={17} aria-hidden="true" /> Download resume (PDF)
        </a>
        <a
          className="button secondary"
          href={`${baseUrl}downloads/graham-oneill-resume.docx`}
          download="graham-oneill-resume.docx"
        >
          <Download size={17} aria-hidden="true" /> Download resume (Word)
        </a>
      </nav>

      <PageWithIndex items={INDEX} testId="nav-resume-index">
        <section className="resume-section" data-page-section aria-labelledby="experience-title">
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
          <section className="resume-section" data-page-section aria-labelledby="focus-title">
            <h2 id="focus-title">Leadership and technical focus</h2>
            <ul className="resume-skills">
              {resumeContent.skills.map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
          </section>

          <section className="resume-section" data-page-section aria-labelledby="education-title">
            <h2 id="education-title">Education and certification</h2>
            <ul>
              {resumeContent.education.map((item, index) => (
                <ResumeLine key={item} rawText={resume.education[index]} text={item} />
              ))}
            </ul>
          </section>
        </div>

        {/* Dec 6, 2026: the boards and committees moved here from the Writing page; the downloads list the same three. */}
        <section className="resume-section" data-page-section aria-labelledby="boards">
          <h2 id="boards" tabIndex={-1}>Boards and committees</h2>
          <EntryList items={BOARDS} id="boards" />
        </section>
      </PageWithIndex>
    </>
  );
}
