import type { PortfolioTemplateSlug } from '@/lib/portfolio-templates'

type PortfolioTemplateExampleProps = {
  slug: PortfolioTemplateSlug
}

const sampleExperience = [
  { role: 'Software Engineer', company: 'Northwind Labs', dates: '2023 — Present' },
  { role: 'Frontend Intern', company: 'Brightline Studio', dates: '2022 — 2023' },
]

const sampleSkills = ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Tailwind CSS', 'Testing']
const sampleProjects = [
  { title: 'Campus Ride Share', summary: 'Real-time matching for student carpools, cut waiting time by 40%.' },
  { title: 'Study Atlas', summary: 'Spaced-repetition planner used by 300+ peers across three colleges.' },
  { title: 'Insightboard', summary: 'Analytics dashboard turning raw CSVs into weekly growth snapshots.' },
]

function EditorialExample() {
  return (
    <div className="template-example tex-editorial">
      <div className="tex-ed-bar">
        <span className="tex-ed-brand">INFINITY CODERS <i>AI</i></span>
        <span className="tex-ed-pub">CANDIDATE PORTFOLIO</span>
      </div>
      <div className="tex-ed-hero">
        <div>
          <p className="tex-ed-overline">A CAREER, TOLD WITH CLARITY</p>
          <h3>INFINITY CODERS AI</h3>
          <p className="tex-ed-role">Software Engineer</p>
          <p className="tex-ed-loc">Hyderabad, India</p>
          <p className="tex-ed-summary">Building reliable web products with a focus on clean interfaces, fast APIs and measurable outcomes.</p>
          <div className="tex-ed-stats">
            <span><b>04</b>ROLES</span>
            <span><b>12</b>SKILLS</span>
            <span><b>02</b>EDUCATION</span>
          </div>
        </div>
        <div className="tex-ed-portrait">
          <span className="tex-ed-monogram">IC</span>
          <em>CANDIDATE-OWNED PROFILE</em>
        </div>
      </div>
      <div className="tex-ed-section">
        <div className="tex-ed-section-head"><p>01 / PROFESSIONAL JOURNEY</p><h4>Experience</h4></div>
        {sampleExperience.map((item) => (
          <div className="tex-ed-row" key={item.company}>
            <div><b>{item.role}</b><span>{item.company}</span></div>
            <em>{item.dates}</em>
          </div>
        ))}
      </div>
      <div className="tex-ed-section">
        <div className="tex-ed-section-head"><p>03 / TOOLKIT</p><h4>Areas of focus</h4></div>
        <div className="tex-ed-skills">{sampleSkills.map((skill) => <span key={skill}>{skill}</span>)}</div>
      </div>
    </div>
  )
}

function ModernExample() {
  return (
    <div className="template-example tex-modern">
      <div className="tex-mo-bar">
        <span className="tex-mo-brand"><span className="tex-mo-avatar">IC</span>INFINITY CODERS AI</span>
        <span className="tex-mo-nav"><span>About</span><span>Skills</span><span>Projects</span><span>Contact</span></span>
        <span className="tex-mo-print">Print</span>
      </div>
      <div className="tex-mo-hero">
        <div>
          <p className="tex-mo-status"><i aria-hidden="true" />B.Tech CSE • 2022 — 2026</p>
          <h3>INFINITY CODERS AI</h3>
          <p className="tex-mo-role">Software Engineer</p>
          <p className="tex-mo-summary">Bright, product-minded engineer shipping accessible interfaces and dependable APIs.</p>
          <div className="tex-mo-ctas">
            <span className="is-primary">Explore Projects</span>
            <span>Get in Touch</span>
            <span>LinkedIn</span>
          </div>
        </div>
        <div className="tex-mo-portrait">
          <div className="tex-mo-portrait-face">IC</div>
          <div className="tex-mo-stats">
            <span><b>8.7</b>CGPA</span>
            <span><b>05</b>Projects</span>
            <span><b>03</b>Certs</span>
          </div>
        </div>
      </div>
      <div className="tex-mo-section">
        <div className="tex-mo-section-head">
          <div><p>Technical Toolkit</p><h4>Skills &amp; Technologies</h4></div>
          <div className="tex-mo-tabs"><span className="is-active">All</span><span>Languages</span><span>Frameworks</span></div>
        </div>
        <div className="tex-mo-grid">
          {sampleProjects.map((project, index) => (
            <article className="tex-mo-card" key={project.title}>
              <div className="tex-mo-card-top"><span>{index === 0 ? 'Flagship highlight' : 'Project'}</span><span>0{index + 1}</span></div>
              <h5>{project.title}</h5>
              <p>{project.summary}</p>
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}

function NeuralCoreExample() {
  return (
    <div className="template-example tex-neural">
      <div className="tex-ne-bar">
        <span className="tex-ne-avatar">IC</span>
        <span className="tex-ne-brand">INFINITY CODERS AI</span>
        <span className="tex-ne-links"><span>About</span><span>Projects</span><span>Skills</span></span>
        <span className="tex-ne-print">Print</span>
      </div>
      <div className="tex-ne-hero">
        <div>
          <p className="tex-ne-badge"><i aria-hidden="true" />3D Interactive Portfolio • Software Engineer</p>
          <h3>INFINITY <span>CODERS AI</span></h3>
          <p className="tex-ne-inst">B.TECH CSE · HYDERABAD, INDIA</p>
          <p className="tex-ne-summary">Dark, space-themed portfolio with a rotating neural core, filterable projects and searchable credentials.</p>
          <div className="tex-ne-ctas">
            <span className="is-primary">Explore Projects</span>
            <span>LinkedIn</span>
            <span>Email</span>
          </div>
        </div>
        <div className="tex-ne-visual">
          <span className="tex-ne-orb" aria-hidden="true" />
          <div className="tex-ne-portrait">IC</div>
          <div className="tex-ne-stats">
            <span><b>05</b>Projects</span>
            <span><b>03</b>Credentials</span>
            <span><b>12</b>Skills</span>
          </div>
        </div>
      </div>
      <div className="tex-ne-section">
        <div className="tex-ne-section-head">
          <div><p>01 / SELECTED WORK</p><h4>Projects &amp; Capstones</h4></div>
        </div>
        <div className="tex-ne-grid">
          {sampleProjects.map((project, index) => (
            <article className="tex-ne-card" key={project.title}>
              <span className={`tex-ne-pill${index === 0 ? ' is-green' : ''}`}>{index === 0 ? 'Flagship highlight' : 'Project'}</span>
              <h5>{project.title}</h5>
              <p>{project.summary}</p>
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}

export function PortfolioTemplateExample({ slug }: PortfolioTemplateExampleProps) {
  if (slug === 'neural-core') return <NeuralCoreExample />
  if (slug === 'modern') return <ModernExample />
  return <EditorialExample />
}
