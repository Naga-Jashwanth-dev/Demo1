import type { ResumeContent } from '@/lib/resume-builder'
import {
  resumeAdditionalGroups,
  resumeBulletLines,
  resumeCertificationList,
  resumeContactItems,
  resumeSkillList,
} from '@/lib/resume-format'
import type { ResumeTemplateId } from '@/lib/resume-templates'

function StandardResumePreview({ content }: { content: ResumeContent }) {
  const skills = resumeSkillList(content)
  const additional = [...content.languages, ...content.awards, ...content.achievements, ...content.internships, ...content.volunteerExperience]
  return (
    <>
      <header>
        <h2>{content.fullName || 'Your name'}</h2>
        <p>{content.headline || 'Professional headline'}</p>
        <small>{resumeContactItems(content).join(' · ') || 'Contact information'}</small>
      </header>
      {(content.objective || content.summary) && <section><h3>Profile</h3>{content.objective && <p>{content.objective}</p>}{content.summary && <p>{content.summary}</p>}</section>}
      {content.experience.length > 0 && <section><h3>Experience</h3>{content.experience.map((item, index) => <div className="resume-preview-entry" key={`${item.role}-${index}`}><h4>{item.role || 'Role'}{item.company ? ` · ${item.company}` : ''}</h4>{item.dates && <small>{item.dates}</small>}{item.description && <p>{item.description}</p>}{item.achievements && <p>{item.achievements}</p>}</div>)}</section>}
      {content.education.length > 0 && <section><h3>Education</h3>{content.education.map((item, index) => <div className="resume-preview-entry" key={`${item.degree}-${index}`}><h4>{item.degree}</h4><p>{[item.specialization, item.school, item.graduationYear || item.dates, item.score].filter(Boolean).join(' · ')}</p></div>)}</section>}
      {skills.length > 0 && <section><h3>Skills</h3><p>{skills.join(' · ')}</p></section>}
      {content.projects.length > 0 && <section><h3>Projects</h3>{content.projects.map((item, index) => <div className="resume-preview-entry" key={`${item.name}-${index}`}><h4>{item.name}</h4><p>{[item.description, item.technologies, item.url].filter(Boolean).join(' · ')}</p></div>)}</section>}
      {content.certifications.length > 0 && <section><h3>Certifications</h3>{content.certifications.map((item, index) => <div className="resume-preview-entry" key={`${item.name}-${index}`}><h4>{item.name}</h4>{item.issuer && <p>{item.issuer}</p>}</div>)}</section>}
      {additional.length > 0 && <section><h3>Additional</h3><p>{additional.join(' · ')}</p></section>}
    </>
  )
}

function ConsultantResumePreview({ content }: { content: ResumeContent }) {
  const contact = resumeContactItems(content)
  const expertise = resumeSkillList(content).slice(0, 14)
  const profile = [content.objective.trim(), content.summary.trim()].filter(Boolean)
  const certifications = resumeCertificationList(content)
  const additional = resumeAdditionalGroups(content)

  return (
    <div className="resume-consultant">
      <header className="resume-consultant-header">
        <h2>{content.fullName || 'Your name'}</h2>
        <p>{content.headline || 'Professional headline'}</p>
      </header>
      <div className="resume-consultant-body">
        <aside className="resume-consultant-sidebar">
          <section>
            <h3>Contact</h3>
            {contact.length > 0
              ? <ul className="resume-consultant-contact">{contact.map((item) => <li key={item}>{item}</li>)}</ul>
              : <p>Contact details</p>}
          </section>
          {content.education.length > 0 && (
            <section>
              <h3>Education</h3>
              {content.education.map((entry, index) => (
                <div className="resume-consultant-education" key={`${entry.degree}-${index}`}>
                  <strong>{entry.degree || 'Degree'}</strong>
                  {entry.specialization && <span>{entry.specialization}</span>}
                  {entry.school && <span>{entry.school}</span>}
                  {(entry.graduationYear || entry.dates || entry.score) && <small>{[entry.graduationYear || entry.dates, entry.score].filter(Boolean).join(' · ')}</small>}
                </div>
              ))}
            </section>
          )}
          {expertise.length > 0 && (
            <section>
              <h3>Expertise</h3>
              <ul className="resume-consultant-expertise">{expertise.map((skill) => <li key={skill}>{skill}</li>)}</ul>
            </section>
          )}
        </aside>
        <div className="resume-consultant-main">
          {profile.length > 0 && (
            <section>
              <h3>Profile Summary</h3>
              {profile.map((paragraph) => <p key={paragraph.slice(0, 40)}>{paragraph}</p>)}
            </section>
          )}
          {content.experience.length > 0 && (
            <section>
              <h3>Work Experience</h3>
              {content.experience.map((entry, index) => (
                <div className="resume-consultant-entry" key={`${entry.role}-${index}`}>
                  <div className="resume-consultant-entry-head">
                    <h4>{entry.role || 'Role'}</h4>
                    {entry.dates && <span>{entry.dates}</span>}
                  </div>
                  {entry.company && <strong>{entry.company}</strong>}
                  {entry.description && <p>{entry.description}</p>}
                  {resumeBulletLines(entry.achievements).length > 0 && <ul className="resume-consultant-bullets">{resumeBulletLines(entry.achievements).map((line, lineIndex) => <li key={`${lineIndex}-${line.slice(0, 24)}`}>{line}</li>)}</ul>}
                </div>
              ))}
            </section>
          )}
          {content.projects.length > 0 && (
            <section>
              <h3>Projects</h3>
              {content.projects.map((item, index) => (
                <div className="resume-consultant-entry" key={`${item.name}-${index}`}>
                  <div className="resume-consultant-entry-head"><h4>{item.name || 'Project'}</h4>{item.url && <span>{item.url}</span>}</div>
                  {item.description && <p>{item.description}</p>}
                  {item.technologies && <p className="resume-consultant-tech">{item.technologies}</p>}
                </div>
              ))}
            </section>
          )}
          {certifications.length > 0 && (
            <section>
              <h3>Certifications</h3>
              <ul className="resume-consultant-bullets">{certifications.map((item, index) => <li key={`${index}-${item.slice(0, 24)}`}>{item}</li>)}</ul>
            </section>
          )}
          {additional.length > 0 && (
            <section>
              <h3>Additional Information</h3>
              {additional.map((group) => <p key={group.label}><strong>{group.label}:</strong> {group.items.join(', ')}</p>)}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}

function AtsResumePreview({ content }: { content: ResumeContent }) {
  const contact = resumeContactItems(content)
  const expertise = resumeSkillList(content).slice(0, 12)
  const profile = [content.objective.trim(), content.summary.trim()].filter(Boolean)
  const certifications = resumeCertificationList(content)
  const additional = resumeAdditionalGroups(content)

  return (
    <div className="resume-ats">
      <header className="resume-ats-header">
        <h2>{content.fullName || 'Your name'}</h2>
        <p>{content.headline || 'Professional headline'}</p>
        {contact.length > 0 && <small>{contact.join(' | ')}</small>}
      </header>
      {profile.length > 0 && (
        <section>
          <h3>About Me</h3>
          {profile.map((paragraph) => <p key={paragraph.slice(0, 40)}>{paragraph}</p>)}
        </section>
      )}
      {expertise.length > 0 && (
        <section>
          <h3>Area of Expertise</h3>
          <ul className="resume-ats-expertise">{expertise.map((skill) => <li key={skill}>{skill}</li>)}</ul>
        </section>
      )}
      {content.experience.length > 0 && (
        <section>
          <h3>Professional Experience</h3>
          {content.experience.map((entry, index) => (
            <div className="resume-ats-entry" key={`${entry.role}-${index}`}>
              <div className="resume-ats-entry-head">
                <h4>{entry.role || 'Role'}</h4>
                {entry.dates && <span>{entry.dates}</span>}
              </div>
              {entry.company && <strong>{entry.company}</strong>}
              {resumeBulletLines(entry.description, entry.achievements).length > 0 && (
                <ul className="resume-ats-bullets">
                  {resumeBulletLines(entry.description, entry.achievements).map((line, lineIndex) => <li key={`${lineIndex}-${line.slice(0, 24)}`}>{line}</li>)}
                </ul>
              )}
            </div>
          ))}
        </section>
      )}
      {content.education.length > 0 && (
        <section>
          <h3>Education</h3>
          {content.education.map((entry, index) => (
            <div className="resume-ats-entry" key={`${entry.degree}-${index}`}>
              <div className="resume-ats-entry-head">
                <h4>{entry.degree || 'Degree'}</h4>
                {(entry.graduationYear || entry.dates) && <span>{entry.graduationYear || entry.dates}</span>}
              </div>
              {[entry.school, entry.specialization, entry.score].filter(Boolean).length > 0 && (
                <p>{[entry.school, entry.specialization, entry.score].filter(Boolean).join(' · ')}</p>
              )}
            </div>
          ))}
        </section>
      )}
      {content.projects.length > 0 && (
        <section>
          <h3>Projects</h3>
          {content.projects.map((item, index) => (
            <div className="resume-ats-entry" key={`${item.name}-${index}`}>
              <div className="resume-ats-entry-head">
                <h4>{item.name || 'Project'}</h4>
                {item.url && <span>{item.url}</span>}
              </div>
              {item.description && <p>{item.description}</p>}
              {item.technologies && <p>{item.technologies}</p>}
            </div>
          ))}
        </section>
      )}
      {(certifications.length > 0 || additional.length > 0) && (
        <section>
          <h3>Additional Information</h3>
          <ul className="resume-ats-bullets">
            {certifications.length > 0 && <li><strong>Certifications:</strong> {certifications.join(', ')}</li>}
            {additional.map((group) => <li key={group.label}><strong>{group.label}:</strong> {group.items.join(', ')}</li>)}
          </ul>
        </section>
      )}
    </div>
  )
}

export function ResumePreview({ content, template }: { content: ResumeContent; template: ResumeTemplateId }) {
  if (template === 'consultant') return <ConsultantResumePreview content={content} />
  if (template === 'ats') return <AtsResumePreview content={content} />
  return <StandardResumePreview content={content} />
}
