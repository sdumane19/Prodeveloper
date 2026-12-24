import { useMemo, useState } from 'react';
import { Activity, ArrowUpRight, Bot, Check, ChevronRight, Code2, Command, Cpu, FolderKanban, Gamepad2, Globe2, Layers3, Plus, Rocket, ShieldCheck, Smartphone, Sparkles, WandSparkles } from 'lucide-react';

type BuildType = 'App' | 'Website' | '2D Game' | '3D Game';
type Project = { id: number; name: string; kind: BuildType; prompt: string; status: string };

const starters = [
  { title: 'Mobile app', icon: Smartphone, prompt: 'Build a mobile app with user accounts, a clean dashboard and useful everyday tools.' },
  { title: 'Website', icon: Globe2, prompt: 'Build a polished responsive website for a creative studio with multiple pages.' },
  { title: '3D game', icon: Gamepad2, prompt: 'Build a 3D football game prototype with a playable pitch, player movement and match HUD.' },
];

const roadmap = ['Workspace foundation', 'Accounts and saved projects', 'AI planning engine', 'Source-code generation', 'Isolated build and test runner', 'Live preview and repair loop', 'GitHub sync and export'];

export default function App() {
  const [prompt, setPrompt] = useState('');
  const [kind, setKind] = useState<BuildType>('App');
  const [projects, setProjects] = useState<Project[]>([]);
  const [tab, setTab] = useState<'build' | 'projects'>('build');
  const [notice, setNotice] = useState('');
  const name = useMemo(() => prompt.trim().split(/\s+/).slice(0, 4).join(' ') || 'New project', [prompt]);

  function createProject() {
    if (prompt.trim().length < 12) {
      setNotice('Describe your idea in a little more detail first.');
      return;
    }
    setProjects(items => [{ id: Date.now(), name, kind, prompt: prompt.trim(), status: 'Brief saved' }, ...items]);
    setPrompt('');
    setNotice('Project brief created. AI generation will be connected in a later milestone.');
    setTab('projects');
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
      <div className="sidebar-bottom"><div className="capacity"><div><span>BUILD PIPELINE</span><Activity size={14}/></div><b>Foundation stage</b><small>AI engine not connected yet</small></div><div className="account"><div>PX</div><span><b>My account</b><small>Local workspace</small></span></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><span>Workspace</span><i>/</i><b>{tab === 'build' ? 'New build' : 'My projects'}</b></div><div className="system"><span className="online-dot"/> Foundation online <div className="avatar">PX</div></div></header>
      {tab === 'build' ? <section className="content">
        <div className="eyebrow"><span/> AI DEVELOPMENT WORKSPACE <em>EARLY ACCESS</em></div>
        <h1>Turn your ideas<br/><strong>into real products.</strong></h1>
        <p className="intro">Describe what you want to create. PROMPTX is being built to plan, generate, test and refine apps, websites and games.</p>
        <div className="builder">
          <div className="builder-head"><div className="spark"><Sparkles size={17}/></div><div><b>What are we building?</b><small>Start with a clear description. Refine it as you go.</small></div><div className="private"><ShieldCheck size={14}/> PRIVATE WORKSPACE</div></div>
          <textarea value={prompt} onChange={e => { setPrompt(e.target.value); setNotice(''); }} placeholder="Example: Create a 3D football career game with clubs, player progression, realistic stadiums and match presentation..."/>
          <div className="builder-foot"><div className="types"><small>PROJECT TYPE</small>{(['App','Website','2D Game','3D Game'] as BuildType[]).map(t => <button key={t} className={kind === t ? 'selected' : ''} onClick={() => setKind(t)}>{t.includes('Game') ? <Gamepad2 size={14}/> : t === 'Website' ? <Globe2 size={14}/> : <Smartphone size={14}/>} {t}</button>)}</div><button className="primary" onClick={createProject}><Sparkles size={15}/> Create project <ArrowUpRight size={15}/></button></div>
          {notice && <div className="notice">{notice}</div>}
        </div>
        <div className="section-heading"><b>START WITH A TEMPLATE</b><span>Choose a direction</span></div>
        <div className="starter-grid">{starters.map(item => <button className="starter" key={item.title} onClick={() => setPrompt(item.prompt)}><div><item.icon size={18}/></div><span><b>{item.title}</b><small>{item.prompt}</small></span><ChevronRight size={16}/></button>)}</div>
        <div className="roadmap-strip"><div><Cpu size={18}/></div><span><b>From prompt to production</b><small>AI planning, source generation, secure builds, live preview and export are planned milestones.</small></span><button onClick={() => setNotice('Roadmap: ' + roadmap.join(' → '))}>View roadmap <ArrowUpRight size={14}/></button></div>
        <p className="disclaimer">This foundation creates project briefs only. It does not yet generate or execute application code.</p>
      </section> : <section className="content">
        <div className="eyebrow"><span/> YOUR WORKSPACE</div><h1>My <strong>projects.</strong></h1><p className="intro">Your product ideas, organized in one place.</p>
        {projects.length === 0 ? <div className="empty"><FolderKanban size={30}/><b>No projects yet</b><small>Create your first project brief to get started.</small><button className="primary" onClick={() => setTab('build')}><Plus size={15}/> New project</button></div> : <div className="project-grid">{projects.map(p => <article className="project" key={p.id}><div><span>{p.kind}</span><small>{p.status}</small></div><h3>{p.name}</h3><p>{p.prompt}</p></article>)}</div>}
      </section>}
      <footer><span>PROMPTX AI</span><span>IMAGINE IT. PROMPT IT. BUILD IT.</span><span><Rocket size={12}/> BUILDING THE FUTURE</span></footer>
    </main>
  </div>;
}
