import { useMemo, useState } from 'react';
import { Activity, ArrowUpRight, Bot, Check, ChevronRight, Command, Cpu, FolderKanban, Gamepad2, Globe2, Layers3, Plus, Rocket, ShieldCheck, Smartphone, Sparkles, WandSparkles } from 'lucide-react';

type BuildType = 'App' | 'Website' | '2D Game' | '3D Game';
type Plan = {
  projectName: string;
  summary: string;
  platforms?: string[];
  engine?: string;
  features: { name: string; description: string }[];
  architecture?: { name: string; responsibility: string }[];
  milestones: { title: string; tasks: string[] }[];
  risks?: string[];
};
type Project = { id: number; name: string; kind: BuildType; prompt: string; status: string };
type GeneratedFile = { path: string; language: string; purpose: string; content: string };
type BuildResult = { status: 'passed' | 'failed'; engine: string; exitCode: number; durationMs: number; checks: { name: string; status: 'passed' | 'failed' | 'skipped'; details: string }[]; output: string };

const starters = [
  { title: 'Mobile app', icon: Smartphone, prompt: 'Build a mobile app with user accounts, a clean dashboard and useful everyday tools.' },
  { title: 'Website', icon: Globe2, prompt: 'Build a polished responsive website for a creative studio with multiple pages.' },
  { title: '3D game', icon: Gamepad2, prompt: 'Build a 3D football game prototype with a playable pitch, player movement and match HUD.' },
];
const roadmap = ['Workspace', 'AI planning API', 'Code generation', 'Isolated build runner', 'Live preview and QA', 'GitHub sync and export'];

export default function App() {
  const [prompt, setPrompt] = useState('');
  const [kind, setKind] = useState<BuildType>('App');
  const [projects, setProjects] = useState<Project[]>([]);
  const [tab, setTab] = useState<'build' | 'projects'>('build');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [generatedFiles, setGeneratedFiles] = useState<GeneratedFile[]>([]);
  const [generating, setGenerating] = useState(false);
  const [building, setBuilding] = useState(false);
  const [buildResult, setBuildResult] = useState<BuildResult | null>(null);
  const name = useMemo(() => prompt.trim().split(/\s+/).slice(0, 4).join(' ') || 'New project', [prompt]);

  async function createProject() {
    if (prompt.trim().length < 12) {
      setNotice('Describe your idea in a little more detail first.');
      return;
    }
    setLoading(true);
    setNotice('');
    setPlan(null);
    try {
      const response = await fetch('/api/plan', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, prompt: prompt.trim() })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not create the plan.');
      setPlan(data.plan as Plan);
      setProjects(items => [{ id: Date.now(), name: data.plan.projectName || name, kind, prompt: prompt.trim(), status: 'Plan ready' }, ...items]);
      setNotice('Your project plan is ready. You can now generate its starter source files.');
      setTab('build');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not connect to the planning service.');
    } finally {
      setLoading(false);
    }
  }


  async function generateCode() {
    if (!plan) return;
    setGenerating(true);
    setNotice("");
    setGeneratedFiles([]);
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, prompt: prompt.trim(), plan })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not generate project files.");
      setGeneratedFiles(data.files as GeneratedFile[]);
      setNotice("Source files generated. Review them before exporting or building.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not connect to the code-generation service.");
    } finally {
      setGenerating(false);
    }
  }


  async function buildProject() {
    if (!generatedFiles.length) return;
    setBuilding(true);
    setBuildResult(null);
    setNotice('');
    try {
      const response = await fetch('/api/build', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, files: generatedFiles })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'The isolated build could not start.');
      setBuildResult(data.build as BuildResult);
      setNotice(data.build.status === 'passed' ? 'Godot project validation passed.' : 'The project needs fixes. Review the build output below.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not reach the isolated build runner.');
    } finally {
      setBuilding(false);
    }
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-icon"><Command size={18}/></div><span>PROMPTX <b>AI</b></span></div>
      <div className="workspace"><div className="workspace-avatar">P</div><div><b>Personal workspace</b><small>Development studio</small></div></div>
      <div className="side-label">WORKSPACE</div>
      <button className={tab === 'build' ? 'nav active' : 'nav'} onClick={() => setTab('build')}><WandSparkles size={17}/> New build</button>
      <button className={tab === 'projects' ? 'nav active' : 'nav'} onClick={() => setTab('projects')}><FolderKanban size={17}/> My projects <span className="nav-count">{projects.length}</span></button>
      <div className="side-label">PLATFORM</div>
      <div className="platform-note"><Layers3 size={16}/><span>Apps · Websites · Games</span></div>
      <div className="sidebar-bottom"><div className="capacity"><div><span>BUILD PIPELINE</span><Activity size={14}/></div><b>AI planning online</b><small>Code generation available</small></div><div className="account"><div>PX</div><span><b>My account</b><small>Local workspace</small></span></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><span>Workspace</span><i>/</i><b>{tab === 'build' ? 'New build' : 'My projects'}</b></div><div className="system"><span className="online-dot"/> Planning API ready <div className="avatar">PX</div></div></header>
      {tab === 'build' ? <section className="content">
        <div className="eyebrow"><span/> AI DEVELOPMENT WORKSPACE <em>PLANNING ENGINE</em></div>
        <h1>Turn your ideas<br/><strong>into real products.</strong></h1>
        <p className="intro">Describe your idea. PROMPTX will turn it into a structured product plan with features, architecture and development milestones.</p>
        <div className="builder">
          <div className="builder-head"><div className="spark"><Sparkles size={17}/></div><div><b>What are we building?</b><small>Be specific about what the product should do.</small></div><div className="private"><ShieldCheck size={14}/> SERVER-SIDE AI</div></div>
          <textarea value={prompt} onChange={e => { setPrompt(e.target.value); setNotice(''); }} placeholder="Example: Create a 3D football career game with clubs, player progression, realistic stadiums and match presentation..."/>
          <div className="builder-foot"><div className="types"><small>PROJECT TYPE</small>{(['App','Website','2D Game','3D Game'] as BuildType[]).map(t => <button key={t} className={kind === t ? 'selected' : ''} onClick={() => setKind(t)}>{t.includes('Game') ? <Gamepad2 size={14}/> : t === 'Website' ? <Globe2 size={14}/> : <Smartphone size={14}/>} {t}</button>)}</div><button className="primary" onClick={createProject} disabled={loading}><Sparkles size={15}/> {loading ? 'Planning...' : 'Generate plan'} <ArrowUpRight size={15}/></button></div>
          {notice && <div className="notice">{notice}</div>}
        </div>
        {plan && <div className="plan-panel">
          <div className="plan-title"><div><div className="eyebrow"><span/> PROJECT BLUEPRINT</div><h2>{plan.projectName}</h2><p>{plan.summary}</p></div><span className="plan-ready"><Check size={13}/> PLAN READY</span></div>
          <div className="plan-meta"><span><Cpu size={14}/> {plan.engine || kind}</span><span><Globe2 size={14}/> {(plan.platforms || []).join(' · ') || 'Platforms to confirm'}</span></div>
          <div className="plan-section"><b>CORE FEATURES</b><div className="feature-grid">{plan.features.map((f,i)=><article key={i}><strong>{f.name}</strong><p>{f.description}</p></article>)}</div></div>
          {plan.architecture?.length ? <div className="plan-section"><b>TECHNICAL ARCHITECTURE</b><div className="architecture">{plan.architecture.map((a,i)=><div key={i}><strong>{a.name}</strong><span>{a.responsibility}</span></div>)}</div></div> : null}
          <div className="plan-section"><b>DEVELOPMENT MILESTONES</b><div className="milestones">{plan.milestones.map((m,i)=><article key={i}><div className="milestone-number">{String(i+1).padStart(2,'0')}</div><div><strong>{m.title}</strong><ul>{m.tasks.map((task,j)=><li key={j}>{task}</li>)}</ul></div></article>)}</div></div>
          {plan.risks?.length ? <div className="plan-section"><b>RISKS TO MANAGE</b><ul className="risk-list">{plan.risks.map((risk,i)=><li key={i}>{risk}</li>)}</ul></div> : null}
        </div>}
        {plan && <div className="generation-panel">
          <div><div className="eyebrow"><span/> MILESTONE 3 · CODE GENERATION</div><h2>Turn this blueprint into source files.</h2><p>Generate a compact starter project. Files are shown for review and are not executed on the PROMPTX server.</p></div>
          <button className="primary" onClick={generateCode} disabled={generating}><Cpu size={15}/> {generating ? "Generating files..." : "Generate source code"} <ArrowUpRight size={15}/></button>
        </div>}
        {generatedFiles.length > 0 && <div className="generated-panel">
          <div className="section-heading"><b>GENERATED PROJECT FILES</b><span>{generatedFiles.length} files · review before use</span></div>
          {generatedFiles.map((file,i)=><details className="generated-file" key={file.path} open={i===0}>
            <summary><code>{file.path}</code><span>{file.language}</span></summary>
            <p>{file.purpose}</p><pre><code>{file.content}</code></pre>
          </details>)}
        </div>}
        {generatedFiles.length > 0 && (kind === '2D Game' || kind === '3D Game') && <div className="build-runner-panel">
          <div><div className="eyebrow"><span/> MILESTONE 4 · ISOLATED BUILD RUNNER</div><h2>Run automated project QA.</h2><p>Checks project configuration, the main scene and scene resources, then runs Godot headless validation in the isolated runner.</p></div>
          <button className="primary" onClick={buildProject} disabled={building}><Rocket size={15}/> {building ? 'Building safely...' : 'Run isolated build check'}</button>
        </div>}
        {buildResult && <div className={buildResult.status === 'passed' ? 'build-result passed' : 'build-result failed'}>
          <div><b>{buildResult.status === 'passed' ? 'QA CHECKS PASSED' : 'QA FOUND ISSUES'}</b><span>{buildResult.engine} · exit code {buildResult.exitCode} · {(buildResult.durationMs / 1000).toFixed(1)}s</span></div>
          <div className="qa-checks">{buildResult.checks.map((check,i)=><article key={i} className={'qa-check ' + check.status}><span>{check.status === 'passed' ? '✓' : check.status === 'failed' ? '!' : '–'}</span><div><b>{check.name}</b><small>{check.details}</small></div><em>{check.status}</em></article>)}</div>
          <details className="qa-output"><summary>Godot validation output</summary><pre>{buildResult.output}</pre></details>
        </div>}
        <div className="section-heading"><b>START WITH A TEMPLATE</b><span>Choose a direction</span></div>
        <div className="starter-grid">{starters.map(item => <button className="starter" key={item.title} onClick={() => setPrompt(item.prompt)}><div><item.icon size={18}/></div><span><b>{item.title}</b><small>{item.prompt}</small></span><ChevronRight size={16}/></button>)}</div>
        <div className="roadmap-strip"><div><Cpu size={18}/></div><span><b>From prompt to production</b><small>Plan → generate source → build in isolation → preview → test → export.</small></span><button onClick={() => setNotice('Roadmap: ' + roadmap.join(' → '))}>View roadmap <ArrowUpRight size={14}/></button></div>
        <p className="disclaimer">PROMPTX generates reviewable source files and can run isolated Godot validation when a trusted runner is configured. A graphical live preview is not available yet.</p>
      </section> : <section className="content">
        <div className="eyebrow"><span/> YOUR WORKSPACE</div><h1>My <strong>projects.</strong></h1><p className="intro">Your product ideas, organized in one place.</p>
        {projects.length === 0 ? <div className="empty"><FolderKanban size={30}/><b>No projects yet</b><small>Create your first project plan to get started.</small><button className="primary" onClick={() => setTab('build')}><Plus size={15}/> New project</button></div> : <div className="project-grid">{projects.map(p => <article className="project" key={p.id}><div><span>{p.kind}</span><small>{p.status}</small></div><h3>{p.name}</h3><p>{p.prompt}</p></article>)}</div>}
      </section>}
      <footer><span>PROMPTX AI</span><span>IMAGINE IT. PROMPT IT. BUILD IT.</span><span><Rocket size={12}/> BUILDING THE FUTURE</span></footer>
    </main>
  </div>;
}
