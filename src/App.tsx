import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch } from './lib/api';
import { clearMobileToken, isNativeApp, saveMobileToken } from './lib/mobile-session';
import { Activity, ArrowUpRight, Bot, Check, ChevronRight, Code2, Command, Cpu, Database, FileCode2, FolderKanban, Gamepad2, Globe2, History, Layers3, Pencil, Plus, RefreshCw, Rocket, Save, Server, ShieldCheck, Smartphone, Sparkles, Trash2, Undo2, WandSparkles } from 'lucide-react';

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
type ProjectVersion = { id: number; savedAt: number; label: string; plan: Plan; files: GeneratedFile[] };
type GitHubSyncBaseline = { repository: string; branch: string; syncedAt: number; files: { path: string; sha: string; content: string }[] };
type Project = { id: number; cloudId?: string; name: string; kind: BuildType; prompt: string; status: string; plan: Plan; files: GeneratedFile[]; updatedAt: number; versions: ProjectVersion[]; githubSync?: GitHubSyncBaseline };
type GeneratedFile = { path: string; language: string; purpose: string; content: string };
type AccountUser = { id: string; email: string; createdAt: string };
type WebQAReport = { status: 'passed' | 'passed_with_warnings' | 'failed'; summary: string; testedFiles: number; totalCharacters: number; checks: { name: string; status: 'passed' | 'warning' | 'failed'; details: string }[]; issues: { check: string; severity: string; message: string }[] };
type BuildResult = { status: 'passed' | 'failed'; engine: string; exitCode: number; durationMs: number; checks: { name: string; status: 'passed' | 'failed' | 'skipped'; details: string }[]; output: string };
type SystemHealth = { ok: boolean; service: string; aiConfigured: boolean; buildRunnerEnabled: boolean; accountStorageConfigured: boolean; accountStorageConnected: boolean };
type PreviewMessage = { type: 'promptx-preview-error'; message: string; source?: string; line?: number };
type PreviewAuditReport = { status: 'passed' | 'passed_with_warnings' | 'failed'; summary: string; counts: { buttons: number; links: number; forms: number; fields: number }; checks: { name: string; status: 'passed' | 'warning' | 'failed'; details: string }[] };
type RepairResult = { summary: string; files: GeneratedFile[] };
type GenerationProgress = { jobId: string; status: 'running' | 'completed' | 'failed'; phase: string; message: string; progress: number; stages: { name: string; goal: string; fileCount: number; status: 'pending' | 'running' | 'completed' }[] };
type GenerationReport = { fileCount: number; totalCharacters: number; checks: { name: string; status: 'passed' | 'recommended' | 'failed' }[]; stages?: { name: string; goal: string; fileCount: number; characters: number; status: string }[] };

const starters = [
  { title: 'Mobile app', icon: Smartphone, prompt: 'Build a mobile app with user accounts, a clean dashboard and useful everyday tools.' },
  { title: 'Website', icon: Globe2, prompt: 'Build a polished responsive website for a creative studio with multiple pages.' },
  { title: '3D game', icon: Gamepad2, prompt: 'Build a 3D football game prototype with a playable pitch, player movement and match HUD.' },
];
const roadmap = ['Workspace', 'AI planning API', 'Code generation', 'Isolated build runner', 'Live preview and QA', 'GitHub sync and export'];


function createInteractivePreview(files: GeneratedFile[]) {
  const page = files.find(file => file.path === 'index.html' || file.path.endsWith('/index.html'));
  if (!page) return null;
  let html = page.content.replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe\s*>/gi, '').replace(/<(?:object|embed|base)\b[^>]*>/gi, '').replace(/<form\b/gi, '<div data-promptx-form-blocked="true"').replace(/<\/form\s*>/gi, '</div>');
  const scripts = files.filter(file => file.path.endsWith('.js') && !file.path.endsWith('.min.js'));
  html = html.replace(/<script\b([^>]*)src=["']([^"']+)["']([^>]*)>\s*<\/script\s*>/gi, (tag, before, src, after) => {
    if (/^(?:https?:|\/\/|data:)/i.test(src)) return '';
    const wanted = src.split(/[?#]/)[0].replace(/^\.\//, '');
    const match = scripts.find(file => file.path === wanted || file.path.endsWith('/' + wanted.split('/').pop()));
    if (!match || /type=["']module["']/i.test(before + after)) return '';
    return '<script>' + match.content.replace(/<\/script/gi, '<\\/script') + '</script>';
  });
  const css = files.filter(file => file.path.endsWith('.css')).map(file => file.content.replace(/<\/style/gi, '<\\/style')).join('\n');
  const bridge = `<script>
    (() => {
      const report = (message, source, line) => parent.postMessage({ type: "promptx-preview-error", message: String(message).slice(0, 500), source: String(source || "").slice(0, 300), line: Number(line) || 0 }, "*");
      window.addEventListener("error", event => report(event.message || "Runtime error", event.filename, event.lineno));
      window.addEventListener("unhandledrejection", event => report(event.reason && (event.reason.message || event.reason) || "Unhandled promise rejection", "", 0));
      window.addEventListener("message", event => {
        if (!event.data || event.data.type !== "promptx-run-audit") return;
        const checks = [];
        const add = (name, ok, details, warning = false) => checks.push({ name, status: ok ? "passed" : warning ? "warning" : "failed", details });
        const buttons = [...document.querySelectorAll("button,[role=button],input[type=button],input[type=submit]")];
        const links = [...document.querySelectorAll("a")];
        const forms = [...document.querySelectorAll("form,[data-promptx-form-blocked=true]")];
        const fields = [...document.querySelectorAll("input:not([type=button]):not([type=submit]),select,textarea")];
        const unnamed = buttons.filter(el => !(el.getAttribute("aria-label") || el.getAttribute("title") || el.innerText || el.value || [...el.querySelectorAll("img[alt]")].some(img => img.alt.trim())));
        const badLinks = links.filter(el => { const href = (el.getAttribute("href") || "").trim(); return !href || /^javascript:/i.test(href) || (href.startsWith("#") && !document.getElementById(href.slice(1))); });
        const unlabeled = fields.filter(el => { const id = el.id; return !(el.getAttribute("aria-label") || (el.getAttribute("aria-labelledby") && document.getElementById(el.getAttribute("aria-labelledby"))) || (id && [...document.querySelectorAll("label")].some(label => label.htmlFor === id)) || el.closest("label")); });
        add("Button names", unnamed.length === 0, unnamed.length ? unnamed.length + " button(s) need visible text, aria-label or title." : buttons.length + " button(s) have accessible names.");
        add("Link destinations", badLinks.length === 0, badLinks.length ? badLinks.length + " link(s) have no usable destination or point to a missing in-page target." : links.length + " link(s) have usable destinations.");
        add("Form field labels", unlabeled.length === 0, unlabeled.length ? unlabeled.length + " field(s) need an associated label or accessible name." : fields.length ? fields.length + " field(s) have accessible labels." : "No form fields found.", fields.length === 0);
        add("Form structure", forms.every(form => form.querySelector("input,select,textarea,button")), forms.length ? forms.length + " form container(s) inspected." : "No form containers found.", forms.length === 0);
        add("Sandbox protections", true, "Form submission, network requests and top-level navigation remain blocked.");
        const failed = checks.some(item => item.status === "failed");
        const warning = checks.some(item => item.status === "warning");
        const report = { status: failed ? "failed" : warning ? "passed_with_warnings" : "passed", summary: failed ? "The browser audit found accessibility or navigation issues." : warning ? "Review the recommendations; no critical control issues were found." : "Rendered control labels and navigation declarations passed the audit.", counts: { buttons: buttons.length, links: links.length, forms: forms.length, fields: fields.length }, checks };
        parent.postMessage({ type: "promptx-preview-audit-result", report }, "*");
      });
    })();
  </script>`;
  const policy = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; connect-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\'; font-src data:; media-src data:; frame-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'">';
  const injected = policy + (css ? '<style>' + css + '</style>' : '') + bridge;
  if (/<head\b[^>]*>/i.test(html)) html = html.replace(/<head\b[^>]*>/i, match => match + injected); else html = '<head>' + injected + '</head>' + html;
  return html;
}

function createTarArchive(files: GeneratedFile[], projectName: string) {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const write = (target: Uint8Array, offset: number, length: number, value: string) => {
    target.set(encoder.encode(value).slice(0, length), offset);
  };
  const octal = (target: Uint8Array, offset: number, length: number, value: number) => {
    write(target, offset, length, value.toString(8).padStart(length - 1, '0') + '\0');
  };
  const paxRecord = (key: string, value: string) => {
    const body = ' ' + key + '=' + value + '\n';
    let length = body.length + 1;
    while (String(length).length + body.length !== length) length = String(length).length + body.length;
    return String(length) + body;
  };
  const entries = [...files, {
    path: 'PROMPTX-PROJECT.json',
    language: 'json',
    purpose: 'PROMPTX project manifest',
    content: JSON.stringify({ format: 'PROMPTX source archive v1', projectName, files: files.map(file => file.path) }, null, 2)
  }];
  entries.forEach((file, index) => {
    let archivePath = file.path;
    const pathBytes = encoder.encode(archivePath);
    let name = archivePath;
    let prefix = '';
    if (pathBytes.length > 100) {
      const slash = archivePath.lastIndexOf('/');
      if (slash > -1 && encoder.encode(archivePath.slice(0, slash)).length <= 155 && encoder.encode(archivePath.slice(slash + 1)).length <= 100) {
        prefix = archivePath.slice(0, slash);
        name = archivePath.slice(slash + 1);
      } else {
        const record = encoder.encode(paxRecord('path', archivePath));
        const paxHeader = new Uint8Array(512);
        write(paxHeader, 0, 100, 'PaxHeaders/' + String(index).padStart(4, '0'));
        octal(paxHeader, 100, 8, 0o644); octal(paxHeader, 108, 8, 0); octal(paxHeader, 116, 8, 0);
        octal(paxHeader, 124, 12, record.length); octal(paxHeader, 136, 12, Math.floor(Date.now() / 1000));
        paxHeader.fill(32, 148, 156); paxHeader[156] = 120;
        write(paxHeader, 257, 6, 'ustar\0'); write(paxHeader, 263, 2, '00');
        const sum = paxHeader.reduce((total, byte) => total + byte, 0);
        write(paxHeader, 148, 8, sum.toString(8).padStart(6, '0') + '\0 ');
        chunks.push(paxHeader, record);
        if (record.length % 512) chunks.push(new Uint8Array(512 - record.length % 512));
        name = 'PaxFile-' + String(index).padStart(4, '0');
      }
    }
    const data = encoder.encode(file.content);
    const header = new Uint8Array(512);
    write(header, 0, 100, name);
    octal(header, 100, 8, 0o644); octal(header, 108, 8, 0); octal(header, 116, 8, 0);
    octal(header, 124, 12, data.length); octal(header, 136, 12, Math.floor(Date.now() / 1000));
    header.fill(32, 148, 156); header[156] = 48;
    write(header, 257, 6, 'ustar\0'); write(header, 263, 2, '00');
    if (prefix) write(header, 345, 155, prefix);
    const checksum = header.reduce((total, byte) => total + byte, 0);
    write(header, 148, 8, checksum.toString(8).padStart(6, '0') + '\0 ');
    chunks.push(header, data);
    if (data.length % 512) chunks.push(new Uint8Array(512 - data.length % 512));
  });
  chunks.push(new Uint8Array(1024));
  const totalLength = chunks.reduce((total, chunk) => total + chunk.length, 0);
  const archive = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) { archive.set(chunk, offset); offset += chunk.length; }
  return archive;
}

export default function App() {
  const [prompt, setPrompt] = useState('');
  const [kind, setKind] = useState<BuildType>('App');
  const [projects, setProjects] = useState<Project[]>(() => {
    try { const saved = localStorage.getItem('promptx.projects.v1'); return saved ? JSON.parse(saved) as Project[] : []; } catch { return []; }
  });
  const [activeProjectId, setActiveProjectId] = useState<number | null>(null);
  const [accountUser, setAccountUser] = useState<AccountUser | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountMode, setAccountMode] = useState<'login' | 'register'>('login');
  const [accountEmail, setAccountEmail] = useState('');
  const [accountPassword, setAccountPassword] = useState('');
  const [accountBusy, setAccountBusy] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [githubConnection, setGithubConnection] = useState<{ id: string; login: string; connectedAt: string } | null>(null);
  const [githubRepos, setGithubRepos] = useState<{ id: number; name: string; fullName: string; url: string; private: boolean; updatedAt: string }[]>([]);
  const [githubRepoName, setGithubRepoName] = useState('');
  const [githubBusy, setGithubBusy] = useState(false);
  const [githubSyncPreview, setGithubSyncPreview] = useState<{ repository: string; branch: string; headSha: string; pushFiles: (GeneratedFile & { expectedSha: string | null })[]; counts: { local: number; remote: number; conflicts: number; newRemote: number; newLocal: number }; conflicts: string[] } | null>(null);
  const [tab, setTab] = useState<'build' | 'projects' | 'system'>('build');
  const [systemHealth, setSystemHealth] = useState<SystemHealth | null>(null);
  const [systemCheckedAt, setSystemCheckedAt] = useState<number | null>(null);
  const [systemLoading, setSystemLoading] = useState(false);
  const [systemError, setSystemError] = useState('');
  const [previewRevision, setPreviewRevision] = useState(0);
  const [previewErrors, setPreviewErrors] = useState<PreviewMessage[]>([]);
  const [previewAudit, setPreviewAudit] = useState<PreviewAuditReport | null>(null);
  const previewFrame = useRef<HTMLIFrameElement | null>(null);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [generatedFiles, setGeneratedFiles] = useState<GeneratedFile[]>([]);
  const [generationReport, setGenerationReport] = useState<GenerationReport | null>(null);
  const [generationProgress, setGenerationProgress] = useState<GenerationProgress | null>(null);
  const [editorFilePath, setEditorFilePath] = useState('');
  const [editorDraft, setEditorDraft] = useState('');
  const [editorSavedContent, setEditorSavedContent] = useState('');
  const [editorUndoStack, setEditorUndoStack] = useState<string[]>([]);
  const [regenerationInstruction, setRegenerationInstruction] = useState('');
  const [regeneratingFile, setRegeneratingFile] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [building, setBuilding] = useState(false);
  const [buildResult, setBuildResult] = useState<BuildResult | null>(null);
  const [webQA, setWebQA] = useState<WebQAReport | null>(null);
  const [webQALoading, setWebQALoading] = useState(false);
  const [repairing, setRepairing] = useState(false);
  const [repairResult, setRepairResult] = useState<RepairResult | null>(null);
  const name = useMemo(() => prompt.trim().split(/\s+/).slice(0, 4).join(' ') || 'New project', [prompt]);
  const previewDocument = useMemo(() => createInteractivePreview(generatedFiles), [generatedFiles]);
  const selectedEditorFile = generatedFiles.find(file => file.path === editorFilePath) || generatedFiles[0] || null;
  const editorDirty = !!selectedEditorFile && editorDraft !== editorSavedContent;

  useEffect(() => {
    if (!generatedFiles.length) {
      setEditorFilePath(''); setEditorDraft(''); setEditorSavedContent(''); setEditorUndoStack([]);
      return;
    }
    const selected = generatedFiles.find(file => file.path === editorFilePath) || generatedFiles[0];
    if (selected.path !== editorFilePath) {
      setEditorFilePath(selected.path); setEditorDraft(selected.content);
      setEditorSavedContent(selected.content); setEditorUndoStack([]);
    }
  }, [generatedFiles, editorFilePath]);

  function selectEditorFile(file: GeneratedFile) {
    setEditorFilePath(file.path); setEditorDraft(file.content);
    setEditorSavedContent(file.content); setEditorUndoStack([]);
  }

  function saveEditorFile() {
    if (!selectedEditorFile || !editorDirty) return;
    const updatedFiles = generatedFiles.map(file => file.path === selectedEditorFile.path ? { ...file, content: editorDraft } : file);
    setGeneratedFiles(updatedFiles); setEditorSavedContent(editorDraft); setEditorUndoStack([]); setBuildResult(null); setWebQA(null);
    if (activeProjectId && plan) {
      const existing = projects.find(item => item.id === activeProjectId);
      if (existing) storeProject({ ...existing, plan, kind, prompt: prompt.trim(), files: updatedFiles, status: 'Source edited' }, 'Edited ' + selectedEditorFile.path);
    }
    setNotice('Saved changes to ' + selectedEditorFile.path + '.');
  }


  async function regenerateSelectedFile() {
    if (!selectedEditorFile || !plan || !regenerationInstruction.trim() || editorDirty || regeneratingFile) return;
    setRegeneratingFile(true); setNotice('');
    try {
      const response = await apiFetch('/api/regenerate-file', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ prompt: prompt.trim(), kind, plan, files: generatedFiles, targetPath: selectedEditorFile.path, instruction: regenerationInstruction.trim() })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not regenerate the selected file.');
      const updatedFiles = generatedFiles.map(file => file.path === data.file.path ? data.file as GeneratedFile : file);
      setGeneratedFiles(updatedFiles); setEditorDraft(data.file.content); setEditorSavedContent(data.file.content);
      setEditorUndoStack([]); setRegenerationInstruction(''); setBuildResult(null); setWebQA(null); setRepairResult(null); setPreviewErrors([]);
      if (activeProjectId && plan) {
        const existing = projects.find(item => item.id === activeProjectId);
        if (existing) storeProject({ ...existing, plan, kind, prompt: prompt.trim(), files: updatedFiles, status: 'File regenerated' }, 'Regenerated ' + data.file.path);
      }
      setNotice('Updated only ' + data.file.path + '. ' + (data.summary || 'Review the replacement before building.'));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not regenerate the selected file.');
    } finally { setRegeneratingFile(false); }
  }

  function undoEditorChange() {
    if (!editorUndoStack.length) return;
    setEditorDraft(editorUndoStack[editorUndoStack.length - 1]);
    setEditorUndoStack(stack => stack.slice(0, -1));
  }


  useEffect(() => {
    try { localStorage.setItem('promptx.projects.v1', JSON.stringify(projects)); } catch { setNotice('Storage is full. Export a project archive before saving more files.'); }
  }, [projects]);

  useEffect(() => {
    const receivePreviewMessage = (event: MessageEvent) => {
      if (event.source !== previewFrame.current?.contentWindow || !event.data) return;
      if (event.data.type === 'promptx-preview-audit-result' && event.data.report) {
        setPreviewAudit(event.data.report as PreviewAuditReport);
        return;
      }
      if (event.data.type !== 'promptx-preview-error') return;
      setPreviewErrors(current => [...current, event.data as PreviewMessage].slice(-20));
    };
    window.addEventListener('message', receivePreviewMessage);
    return () => window.removeEventListener('message', receivePreviewMessage);
  }, []);

  useEffect(() => {
    const native = isNativeApp();
    const endpoint = native ? '/api/mobile/auth/me' : '/api/auth/me';
    apiFetch(endpoint, { credentials: 'same-origin' })
      .then(async response => {
        if (native && response.status === 401) await clearMobileToken();
        return response.ok ? response.json() : null;
      })
      .then(data => { if (data?.user) setAccountUser(data.user as AccountUser); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!accountUser) { setGithubConnection(null); setGithubRepos([]); return; }
    apiFetch('/api/integrations/github/status', { credentials: 'same-origin' }).then(r => r.ok ? r.json() : null).then(data => { if (data) setGithubConnection(data.connection || null); }).catch(() => {});
  }, [accountUser]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('github') === 'connected') {
      setNotice('GitHub connected successfully.');
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  async function connectGitHub() {
    if (!accountUser) { setNotice('Sign in to PROMPTX before connecting GitHub.'); setAccountOpen(true); return; }
    setGithubBusy(true);
    try {
      const response = await apiFetch('/api/integrations/github/connect', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: '{}' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'GitHub connection is unavailable.');
      window.location.assign(data.authorizationUrl);
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not start GitHub connection.'); setGithubBusy(false); }
  }

  async function loadGitHubRepositories() {
    setGithubBusy(true);
    try {
      const response = await apiFetch('/api/integrations/github/repositories', { credentials: 'same-origin' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not load repositories.');
      setGithubRepos(data.repositories || []);
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not load repositories.'); }
    finally { setGithubBusy(false); }
  }

  async function createGitHubRepository() {
    setGithubBusy(true);
    try {
      const response = await apiFetch('/api/integrations/github/repositories/create', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: githubRepoName }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not create repository.');
      setGithubRepoName(''); setNotice('Created ' + data.repository.fullName + ' on GitHub.');
      await loadGitHubRepositories();
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not create repository.'); setGithubBusy(false); }
  }

  async function publishActiveProject(fullName: string) {
    const project = projects.find(item => item.id === activeProjectId);
    if (!project || !project.files?.length) { setNotice('Open a project with generated source files before publishing.'); return; }
    setGithubBusy(true);
    try {
      const response = await apiFetch('/api/integrations/github/repositories/publish', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fullName, projectName: project.name, files: project.files }) });
      const data = await response.json();
      if (!response.ok) throw new Error((data.message || 'Could not publish project.') + (Number.isInteger(data.published) && data.published > 0 ? ' Published ' + data.published + ' file(s) before the error.' : ''));
      setNotice('Published ' + data.published + ' files to ' + data.repository + ' (' + data.branch + ').');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not publish project.'); }
    finally { setGithubBusy(false); }
  }

  async function pullGitHubProject(fullName: string) {
    const project = projects.find(item => item.id === activeProjectId);
    if (!project) { setNotice('Open or create a project before pulling source from GitHub.'); return; }
    setGithubBusy(true);
    try {
      const response = await apiFetch('/api/integrations/github/repositories/pull', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fullName }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not pull project files.');
      const baseline = { repository: fullName, branch: data.branch, syncedAt: Date.now(), files: data.files.map((file: GeneratedFile & { sha: string }) => ({ path: file.path, sha: file.sha, content: file.content })) };
      const updated = { ...project, files: data.files, githubSync: baseline, updatedAt: Date.now(), status: 'Imported from GitHub' };
      storeProject(updated, 'Pulled from ' + fullName);
      setGeneratedFiles(data.files);
      setPlan(project.plan);
      setNotice('Pulled ' + data.count + ' files from ' + fullName + ' (' + data.branch + '). GitHub baseline saved.');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not pull project files.'); }
    finally { setGithubBusy(false); }
  }

  async function previewGitHubSync(fullName: string) {
    const project = projects.find(item => item.id === activeProjectId);
    if (!project) { setNotice('Open a project before checking GitHub sync.'); return; }
    if (!project.githubSync || project.githubSync.repository !== fullName) { setNotice('Pull this repository once to establish a safe comparison baseline before syncing.'); return; }
    setGithubBusy(true);
    try {
      const response = await apiFetch('/api/integrations/github/repositories/pull', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fullName }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not compare GitHub source.');
      const baseline = new Map(project.githubSync.files.map(file => [file.path, file]));
      const local = new Map(project.files.map(file => [file.path, file]));
      const remote = new Map((data.files as (GeneratedFile & { sha: string })[]).map(file => [file.path, file]));
      const pushFiles: (GeneratedFile & { expectedSha: string | null })[] = [];
      const conflicts: string[] = [];
      let localOnly = 0, remoteOnly = 0, newRemote = 0, newLocal = 0;
      for (const path of new Set([...baseline.keys(), ...local.keys(), ...remote.keys()])) {
        const base = baseline.get(path), left = local.get(path), right = remote.get(path);
        if (!base) {
          if (left && right) { if (left.content !== right.content) conflicts.push(path); }
          else if (left) { newLocal++; pushFiles.push({ ...left, expectedSha: null }); }
          else if (right) newRemote++;
          continue;
        }
        if (!left || !right) { conflicts.push(path + ' (deleted on one side)'); continue; }
        const localChanged = left.content !== base.content;
        const remoteChanged = right.content !== base.content;
        if (localChanged && remoteChanged && left.content !== right.content) conflicts.push(path);
        else if (localChanged && !remoteChanged) { localOnly++; pushFiles.push({ ...left, expectedSha: right.sha }); }
        else if (remoteChanged && !localChanged) remoteOnly++;
      }
      const preview = { repository: fullName, branch: data.branch, headSha: data.headSha, pushFiles, counts: { local: localOnly, remote: remoteOnly, conflicts: conflicts.length, newRemote, newLocal }, conflicts };
      setGithubSyncPreview(preview);
      setNotice('Sync preview ready. ' + (conflicts.length ? 'Resolve conflicts before applying.' : 'Safe changes can now be applied.'));
    } catch (error) { setGithubSyncPreview(null); setNotice(error instanceof Error ? error.message : 'Could not compare GitHub source.'); }
    finally { setGithubBusy(false); }
  }

  async function applyGitHubSync() {
    const preview = githubSyncPreview;
    const project = projects.find(item => item.id === activeProjectId);
    if (!preview || !project) return;
    if (preview.counts.conflicts) { setNotice('Resolve every conflicting file before applying sync.'); return; }
    setGithubBusy(true);
    try {
      if (preview.pushFiles.length) {
        const response = await apiFetch('/api/integrations/github/repositories/sync', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fullName: preview.repository, branch: preview.branch, expectedHeadSha: preview.headSha, files: preview.pushFiles }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'GitHub rejected the sync. Refresh the preview and try again.');
      }
      const pullResponse = await apiFetch('/api/integrations/github/repositories/pull', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fullName: preview.repository }) });
      const pulled = await pullResponse.json();
      if (!pullResponse.ok) throw new Error(pulled.message || 'Changes were pushed, but the refreshed project could not be loaded. Pull source to refresh.');
      const baseline = { repository: preview.repository, branch: pulled.branch, syncedAt: Date.now(), files: pulled.files.map((file: GeneratedFile & { sha: string }) => ({ path: file.path, sha: file.sha, content: file.content })) };
      const updated = { ...project, files: pulled.files, githubSync: baseline, updatedAt: Date.now(), status: 'Synced with GitHub' };
      storeProject(updated, 'Synced with ' + preview.repository);
      setGeneratedFiles(pulled.files); setPlan(project.plan); setGithubSyncPreview(null);
      setNotice('Sync complete. ' + preview.pushFiles.length + ' local file(s) pushed and GitHub changes pulled.');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not apply GitHub sync.'); }
    finally { setGithubBusy(false); }
  }

  async function disconnectGitHub() {
    setGithubBusy(true);
    try {
      const response = await apiFetch('/api/integrations/github/disconnect', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: '{}' });
      if (!response.ok) throw new Error('Could not disconnect GitHub.');
      setGithubConnection(null); setGithubRepos([]); setNotice('GitHub disconnected.');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not disconnect GitHub.'); }
    finally { setGithubBusy(false); }
  }

  function storeProject(project: Project, label: string, addVersion = true) {
    setProjects(current => {
      const existing = current.find(item => item.id === project.id);
      const version: ProjectVersion = { id: Date.now(), savedAt: Date.now(), label, plan: project.plan, files: project.files };
      const versions = addVersion ? [...(existing?.versions || project.versions || []), version].slice(-12) : (existing?.versions || project.versions || []);
      const saved = { ...project, updatedAt: Date.now(), versions };
      return [saved, ...current.filter(item => item.id !== project.id)];
    });
  }

  function saveCurrentProject() {
    if (!activeProjectId || !plan) return;
    const existing = projects.find(item => item.id === activeProjectId);
    if (!existing) return;
    storeProject({ ...existing, name: plan.projectName || existing.name, kind, prompt: prompt.trim(), status: generatedFiles.length ? 'Source generated' : 'Plan ready', plan, files: generatedFiles }, 'Manual save');
    setNotice('Project saved on this device.');
  }

  function openProject(project: Project) {
    setActiveProjectId(project.id); setPrompt(project.prompt); setKind(project.kind); setPlan(project.plan); setEditorFilePath(''); setGeneratedFiles(project.files || []); setBuildResult(null); setNotice('Project reopened from this device.'); setTab('build');
  }

  function renameProject(project: Project) {
    const nextName = window.prompt('Rename project', project.name);
    if (!nextName?.trim()) return;
    storeProject({ ...project, name: nextName.trim() }, 'Project renamed', false);
  }

  async function deleteProject(project: Project) {
    const scope = project.cloudId ? 'from this device and your cloud account' : 'from this device';
    if (!window.confirm('Delete ' + project.name + ' ' + scope + '? This cannot be undone.')) return;
    if (project.cloudId) {
      if (!accountUser) {
        setNotice('Sign in to delete this cloud project. Your local copy has been kept safe.');
        setAccountOpen(true);
        return;
      }
      setCloudBusy(true);
      try {
        const response = await apiFetch('/api/projects/' + encodeURIComponent(project.cloudId), {
          method: 'DELETE', credentials: 'same-origin',
          headers: { 'content-type': 'application/json' }, body: '{}'
        });
        if (!response.ok && response.status !== 404) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || 'The cloud copy could not be deleted. Your local project was kept.');
        }
      } catch (error) {
        setNotice(error instanceof Error ? error.message : 'The cloud copy could not be deleted. Your local project was kept.');
        return;
      } finally { setCloudBusy(false); }
    }
    setProjects(current => current.filter(item => item.id !== project.id));
    if (activeProjectId === project.id) { setActiveProjectId(null); setPlan(null); setGeneratedFiles([]); }
    setNotice(project.cloudId ? 'Project deleted from this device and your cloud account.' : 'Project deleted from this device.');
  }

  function restoreVersion(project: Project, version: ProjectVersion) {
    const restored = { ...project, plan: version.plan, files: version.files, status: version.files.length ? 'Source generated' : 'Plan ready' };
    storeProject(restored, 'Restored: ' + version.label);
    openProject({ ...restored, versions: project.versions });
    setNotice('Version restored. A new snapshot was saved.');
  }

  function exportProjectBackup(project: Project) {
    const backup = { format: 'PROMPTX_PROJECT_BACKUP_V1', exportedAt: Date.now(), project };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'promptx-project';
    link.href = url; link.download = safeName + '.promptx.json';
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  }

  function importProjectBackup() {
    const picker = document.createElement('input');
    picker.type = 'file'; picker.accept = '.json,application/json';
    picker.onchange = async () => {
      const file = picker.files?.[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) { setNotice('Backup is too large. Maximum file size is 5 MB.'); return; }
      try {
        const backup = JSON.parse(await file.text());
        const project = backup?.project;
        if (backup?.format !== 'PROMPTX_PROJECT_BACKUP_V1' || !project || typeof project.name !== 'string' || typeof project.prompt !== 'string' || !['App', 'Website', '2D Game', '3D Game'].includes(project.kind) || !project.plan || !Array.isArray(project.files) || !Array.isArray(project.versions) || project.files.length > 8 || project.versions.length > 12) {
          throw new Error('This file is not a valid PROMPTX project backup.');
        }
        const validFiles = (files: any[]) => files.every(item => item && typeof item.path === 'string' && typeof item.content === 'string' && typeof item.language === 'string' && item.path.length <= 140 && item.content.length <= 16000 && !item.path.startsWith('/') && !item.path.split('/').some((part: string) => !part || part === '.' || part === '..' || part.startsWith('.')));
        if (!validFiles(project.files) || project.versions.some((version: any) => !version || !Array.isArray(version.files) || version.files.length > 8 || !validFiles(version.files))) throw new Error('The backup contains invalid or unsafe project files.');
        const imported: Project = { ...project, id: Date.now(), updatedAt: Date.now(), versions: project.versions };
        setProjects(current => [imported, ...current]);
        setNotice('Project backup imported successfully.');
      } catch (error) {
        setNotice(error instanceof Error ? error.message : 'Could not import this project backup.');
      }
    };
    picker.click();
  }

  async function submitAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setAccountBusy(true); setNotice('');
    try {
      const native = isNativeApp();
      const authBase = native ? '/api/mobile/auth/' : '/api/auth/';
      const response = await apiFetch(authBase + (accountMode === 'register' ? 'register' : 'login'), { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: accountEmail, password: accountPassword }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Account request failed.');
      if (native) await saveMobileToken(data.token);
      setAccountUser(data.user as AccountUser); setAccountPassword(''); setAccountOpen(false);
      setNotice(accountMode === 'register' ? 'Account created. You are signed in.' : 'Welcome back. You are signed in.');
      await syncCloudProjects(data.user as AccountUser);
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not connect to account services.'); } finally { setAccountBusy(false); }
  }

  async function signOut() {
    setAccountBusy(true);
    try {
      const endpoint = isNativeApp() ? '/api/mobile/auth/logout' : '/api/auth/logout';
      const response = await apiFetch(endpoint, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: '{}' });
      if (!response.ok) throw new Error('Could not sign out.');
      if (isNativeApp()) await clearMobileToken();
      setAccountUser(null); setNotice('Signed out. Your local projects remain on this device.');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not sign out.'); }
    finally { setAccountBusy(false); }
  }

  async function syncCloudProjects(user = accountUser) {
    if (!user) { setNotice('Sign in first to sync projects to the cloud.'); setAccountOpen(true); return; }
    setCloudBusy(true);
    try {
      const synced: Project[] = [];
      for (const project of [...projects]) {
        const payload = JSON.stringify({ project });
        let response = await apiFetch(project.cloudId ? '/api/projects/' + project.cloudId : '/api/projects', { method: project.cloudId ? 'PUT' : 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: payload });
        if (response.status === 404 && project.cloudId) {
          response = await apiFetch('/api/projects', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: payload });
        }
        const data = await response.json(); if (!response.ok) throw new Error(data.message || 'A project could not be synced.');
        synced.push({ ...project, cloudId: data.saved.id });
      }
      const response = await apiFetch('/api/projects', { credentials: 'same-origin' }); const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not load cloud projects.');
      const remote: Project[] = (data.projects || []).map((item: { id: string; project: Project }) => ({ ...item.project, cloudId: item.id }));
      remote.forEach(item => { if (!synced.some(local => local.cloudId === item.cloudId)) synced.push(item); });
      setProjects(synced); setNotice('Cloud sync complete. ' + synced.length + ' project(s) available in this workspace.');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Cloud sync failed.'); } finally { setCloudBusy(false); }
  }
  async function createProject() {
    if (prompt.trim().length < 12) {
      setNotice('Describe your idea in a little more detail first.');
      return;
    }
    setLoading(true);
    setNotice('');
    setPlan(null);
    try {
      const response = await apiFetch('/api/plan', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, prompt: prompt.trim() })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not create the plan.');
      const createdPlan = data.plan as Plan;
      const newProject: Project = { id: Date.now(), name: createdPlan.projectName || name, kind, prompt: prompt.trim(), status: 'Plan ready', plan: createdPlan, files: [], updatedAt: Date.now(), versions: [] };
      setPlan(createdPlan);
      setGeneratedFiles([]);
      setActiveProjectId(newProject.id);
      storeProject(newProject, 'Plan created');
      setNotice('Your project plan is ready. You can now generate its starter source files.');
      setTab('build');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not connect to the planning service.');
    } finally {
      setLoading(false);
    }
  }


  async function generateCode() {
    if (!plan || generating) return;
    setGenerating(true); setNotice(''); setGeneratedFiles([]); setGenerationReport(null);
    setGenerationProgress({ jobId: '', status: 'running', phase: 'queued', message: 'Starting your build…', progress: 2, stages: [] });
    try {
      const response = await apiFetch('/api/generate', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, prompt: prompt.trim(), plan })
      });
      const started = await response.json();
      if (!response.ok) throw new Error(started.message || 'Could not start project generation.');
      const jobId = started.jobId as string;
      if (!jobId) throw new Error('The generation service did not return a job ID.');
      setGenerationProgress(current => current ? { ...current, jobId } : current);
      let completedResult: { files: GeneratedFile[]; generationReport: GenerationReport } | null = null;
      while (!completedResult) {
        await new Promise(resolve => window.setTimeout(resolve, 1000));
        const statusResponse = await apiFetch('/api/generation-jobs/' + encodeURIComponent(jobId), { cache: 'no-store' });
        const statusData = await statusResponse.json();
        if (!statusResponse.ok) throw new Error(statusData.message || 'Could not read generation progress.');
        setGenerationProgress({ jobId, status: statusData.status, phase: statusData.phase, message: statusData.message, progress: statusData.progress, stages: statusData.stages || [] });
        if (statusData.status === 'failed') throw new Error(statusData.error || 'Project generation failed.');
        if (statusData.status === 'completed') completedResult = statusData.result;
      }
      setEditorFilePath(''); setGeneratedFiles(completedResult.files);
      setGenerationReport(completedResult.generationReport || null);
      setNotice('Source files generated and checked. Review them before exporting or building.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not connect to the code-generation service.');
    } finally {
      setGenerating(false); setGenerationProgress(null);
    }
  }



  function exportProject() {
    if (!generatedFiles.length) return;
    const archive = createTarArchive(generatedFiles, plan?.projectName || name);
    const blob = new Blob([archive], { type: 'application/x-tar' });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    const safeName = (plan?.projectName || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'promptx-project';
    anchor.href = objectUrl;
    anchor.download = safeName + '.tar';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(objectUrl);
    setNotice('Project source archive prepared for download.');
  }

  function runPreviewAudit() {
    setPreviewAudit(null);
    if (!previewFrame.current?.contentWindow) { setNotice('The preview is not ready yet. Refresh it and try again.'); return; }
    previewFrame.current.contentWindow.postMessage({ type: 'promptx-run-audit' }, '*');
  }

  async function runWebQA() {
    if (!generatedFiles.length || !['App', 'Website'].includes(kind) || webQALoading) return;
    setWebQALoading(true); setWebQA(null); setNotice('');
    try {
      const response = await apiFetch('/api/qa', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, files: generatedFiles })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Static web QA could not complete.');
      setWebQA(data.qa as WebQAReport);
      setNotice(data.qa.status === 'failed' ? 'Static web QA found issues to fix.' : data.qa.status === 'passed_with_warnings' ? 'Core web checks passed with recommendations.' : 'Static web QA passed.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not run static web QA.');
    } finally { setWebQALoading(false); }
  }

  async function buildProject() {
    if (!generatedFiles.length) return;
    setBuilding(true);
    setBuildResult(null);
    setRepairResult(null);
    setNotice('');
    try {
      const response = await apiFetch('/api/build', {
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


  async function requestAIRepair() {
    if (!generatedFiles.length || !plan || !prompt.trim()) return;
    setRepairing(true); setRepairResult(null); setNotice('');
    const checks = buildResult
      ? buildResult.checks.filter(check => check.status !== 'passed')
      : previewErrors.map(error => ({ name: 'Browser preview runtime', status: 'failed', details: error.message + (error.source ? ' · ' + error.source : '') }));
    try {
      const response = await apiFetch('/api/repair', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ prompt, kind, plan, files: generatedFiles, checks, output: buildResult?.output || '' })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'AI repair could not be completed.');
      setRepairResult(data.repair as RepairResult);
      setNotice('AI proposed ' + data.repair.files.length + ' file change(s). Review them before applying.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not request AI repair.');
    } finally { setRepairing(false); }
  }

  function applyAIRepair() {
    if (!repairResult) return;
    const replacements = new Map(repairResult.files.map(file => [file.path, file]));
    const updatedFiles = generatedFiles.map(file => replacements.get(file.path) || file);
    setGeneratedFiles(updatedFiles); setRepairResult(null); setBuildResult(null);
    setPreviewErrors([]); setEditorFilePath('');
    if (activeProjectId && plan) {
      const existing = projects.find(item => item.id === activeProjectId);
      if (existing) storeProject({ ...existing, plan, kind, prompt: prompt.trim(), files: updatedFiles, status: 'AI repair applied' }, 'Applied AI repair');
    }
    setNotice('Approved AI repair applied. Run QA again to verify the changes.');
  }

  async function refreshSystemHealth() {
    setSystemLoading(true); setSystemError('');
    try {
      const response = await apiFetch('/api/health', { credentials: 'same-origin', cache: 'no-store' });
      const data = await response.json();
      if (!response.ok && response.status !== 503) throw new Error(data.message || 'Health check request failed.');
      setSystemHealth(data as SystemHealth); setSystemCheckedAt(Date.now());
    } catch (error) {
      setSystemHealth(null); setSystemError(error instanceof Error ? error.message : 'Could not reach the PROMPTX API.'); setSystemCheckedAt(Date.now());
    } finally { setSystemLoading(false); }
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-icon"><Command size={18}/></div><span>PROMPTX <b>AI</b></span></div>
      <div className="workspace"><div className="workspace-avatar">P</div><div><b>Personal workspace</b><small>Development studio</small></div></div>
      <div className="side-label">WORKSPACE</div>
      <button className={tab === 'build' ? 'nav active' : 'nav'} onClick={() => setTab('build')}><WandSparkles size={17}/> New build</button>
      <button className={tab === 'projects' ? 'nav active' : 'nav'} onClick={() => setTab('projects')}><FolderKanban size={17}/> My projects <span className="nav-count">{projects.length}</span></button>
      <button className={tab === 'system' ? 'nav active' : 'nav'} onClick={() => { setTab('system'); void refreshSystemHealth(); }}><Activity size={17}/> System status</button>
      <div className="side-label">PLATFORM</div>
      <div className="platform-note"><Layers3 size={16}/><span>Apps · Websites · Games</span></div>
      <div className="sidebar-bottom"><div className="capacity"><div><span>BUILD PIPELINE</span><Activity size={14}/></div><b>AI planning online</b><small>Code generation available</small></div><button className="account account-button" onClick={() => setAccountOpen(true)}><div>{accountUser ? accountUser.email.slice(0,1).toUpperCase() : "PX"}</div><span><b>{accountUser ? accountUser.email : "My account"}</b><small>{accountUser ? "Cloud account" : "Local workspace · Sign in"}</small></span></button></div>
    </aside>
    <nav className="mobile-nav" aria-label="Main navigation">
      <button className={tab === 'build' ? 'mobile-nav-item active' : 'mobile-nav-item'} aria-current={tab === 'build' ? 'page' : undefined} onClick={() => setTab('build')}><WandSparkles size={19}/><span>Build</span></button>
      <button className={tab === 'projects' ? 'mobile-nav-item active' : 'mobile-nav-item'} aria-current={tab === 'projects' ? 'page' : undefined} onClick={() => setTab('projects')}><FolderKanban size={19}/><span>Projects</span><small>{projects.length}</small></button>
      <button className={tab === 'system' ? 'mobile-nav-item active' : 'mobile-nav-item'} aria-current={tab === 'system' ? 'page' : undefined} onClick={() => { setTab('system'); void refreshSystemHealth(); }}><Activity size={19}/><span>Status</span></button>
    </nav>
    <main className="main">
      <header className="topbar"><div><span>Workspace</span><i>/</i><b>{tab === 'build' ? 'New build' : tab === 'projects' ? 'My projects' : 'System status'}</b></div><div className="system"><span className="online-dot"/> <span className="system-label">Planning API ready</span><button className="topbar-account" onClick={() => setAccountOpen(true)} aria-label="Open account">Account</button><div className="avatar">PX</div></div></header>
      {tab === 'build' ? <section className="content">
        {plan && <div className="save-project-bar"><span><Save size={14}/> {activeProjectId ? 'Project workspace' : 'Unsaved workspace'} · auto-saved locally</span><button onClick={saveCurrentProject} disabled={!activeProjectId}><Save size={14}/> Save snapshot</button></div>}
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


        {generating && generationProgress && <div className="generation-progress-panel" role="status" aria-live="polite">
          <div className="generation-progress-heading"><div><div className="eyebrow"><span/> LIVE BUILD PROGRESS</div><strong>{generationProgress.message}</strong></div><b>{generationProgress.progress}%</b></div>
          <div className="generation-progress-track"><span style={{ width: generationProgress.progress + '%' }}/></div>
          <div className="generation-progress-stages">
            <div className={generationProgress.phase === 'manifest' || generationProgress.phase === 'queued' ? 'active' : 'done'}><i>{generationProgress.phase === 'manifest' || generationProgress.phase === 'queued' ? '•' : '✓'}</i><span>Plan file structure</span></div>
            {generationProgress.stages.map((stage, index) => <div className={stage.status === 'completed' ? 'done' : stage.status === 'running' ? 'active' : ''} key={stage.name}><i>{stage.status === 'completed' ? '✓' : stage.status === 'running' ? '•' : index + 1}</i><span>{stage.name}</span><small>{stage.status === 'completed' ? 'Done' : stage.status === 'running' ? 'Working' : stage.fileCount + ' files'}</small></div>)}
            <div className={generationProgress.phase === 'validating' || generationProgress.phase === 'completed' ? 'active' : ''}><i>{generationProgress.phase === 'completed' ? '✓' : '◇'}</i><span>Validate project</span></div>
          </div>
          <p>Each update arrives when a build stage changes. Larger AI stages can take a little while.</p>
        </div>}
        {generationReport && <div className="generation-report">
          <div className="generation-report-heading"><div><div className="eyebrow"><span/> GENERATION QUALITY CHECK</div><strong>{generationReport.fileCount} files · {generationReport.totalCharacters.toLocaleString()} characters</strong></div><span>REVIEW</span></div>
          {generationReport.stages && <div className="generation-stage-list">
            <div className="generation-stage-title">BUILD STAGES</div>
            {generationReport.stages.map((stage, index) => <div className="generation-stage" key={stage.name}>
              <span className="generation-stage-number">{index + 1}</span>
              <div><strong>{stage.name}</strong><small>{stage.goal}</small></div>
              <span className="generation-stage-meta">{stage.fileCount} files</span>
            </div>)}
          </div>}
          <div className="generation-report-checks">{generationReport.checks.map(check => <div key={check.name}><span className={check.status === 'passed' ? 'generation-check passed' : 'generation-check recommended'}>{check.status === 'passed' ? '✓' : '•'}</span><span>{check.name}</span><small>{check.status === 'passed' ? 'Passed' : 'Recommended'}</small></div>)}</div>
          <p>These checks confirm the expected project entry points exist. Run the build/preview checks and review the source before relying on the generated project.</p>
        </div>}
        {generatedFiles.length > 0 && <div className="export-panel">
          <div><div className="eyebrow"><span/> MILESTONE 6 · PROJECT EXPORT</div><h2>Take your source files with you.</h2><p>Download a TAR archive containing the generated files and a PROMPTX project manifest. Extract it locally to continue development.</p></div>
          <button className="primary" onClick={exportProject}><ArrowUpRight size={15}/> Export project archive</button>
        </div>}
        {previewDocument && (kind === 'App' || kind === 'Website') && <div className="preview-panel">
          <div className="preview-heading"><div><div className="eyebrow"><span/> MILESTONE 8 · INTERACTIVE WEB PREVIEW</div><h2>Live browser preview</h2><p>Local generated JavaScript runs in an isolated iframe. Network access, external scripts, forms and navigation are blocked.</p></div><span className="preview-state"><Check size={12}/> ISOLATED</span></div>
          <div className="preview-toolbar"><span><Activity size={13}/> {previewErrors.length ? previewErrors.length + ' runtime issue(s) reported' : 'Preview runtime ready'}</span><div><button onClick={runWebQA} disabled={webQALoading}><ShieldCheck size={13}/> {webQALoading ? 'Checking project...' : 'Run static QA'}</button><button onClick={runPreviewAudit}><Activity size={13}/> Run interaction audit</button><button onClick={() => { setPreviewErrors([]); setPreviewAudit(null); setPreviewRevision(value => value + 1); }}><RefreshCw size={13}/> Refresh preview</button></div></div>
          {webQA && <div className={'build-result ' + (webQA.status === 'failed' ? 'failed' : 'passed')}>
            <div><b>{webQA.status === 'failed' ? 'STATIC QA FOUND ISSUES' : webQA.status === 'passed_with_warnings' ? 'STATIC QA PASSED WITH RECOMMENDATIONS' : 'STATIC QA PASSED'}</b><span>{webQA.testedFiles} files · {webQA.totalCharacters.toLocaleString()} characters</span></div>
            <p>{webQA.summary}</p>
            <div className="qa-checks">{webQA.checks.map((check,index)=><article key={index} className={'qa-check ' + (check.status === 'warning' ? 'skipped' : check.status)}><span>{check.status === 'passed' ? '✓' : check.status === 'failed' ? '!' : '–'}</span><div><b>{check.name}</b><small>{check.details}</small></div><em>{check.status}</em></article>)}</div>
          </div>}
          {previewAudit && <div className="preview-audit"><div className="preview-audit-heading"><b>{previewAudit.status === 'failed' ? 'INTERACTION AUDIT FOUND ISSUES' : previewAudit.status === 'passed_with_warnings' ? 'INTERACTION AUDIT · REVIEW' : 'INTERACTION AUDIT PASSED'}</b><span>{previewAudit.counts.buttons} buttons · {previewAudit.counts.links} links · {previewAudit.counts.forms} forms · {previewAudit.counts.fields} fields</span></div><p>{previewAudit.summary}</p><div className="qa-checks">{previewAudit.checks.map((check,index)=><article key={index} className={'qa-check ' + (check.status === 'warning' ? 'skipped' : check.status)}><span>{check.status === 'passed' ? '✓' : check.status === 'failed' ? '!' : '–'}</span><div><b>{check.name}</b><small>{check.details}</small></div><em>{check.status}</em></article>)}</div><small className="preview-audit-note">This inspects rendered control labels, link targets and form structure. It does not simulate clicks or verify backend actions.</small></div>}
          <iframe key={previewRevision} ref={previewFrame} className="live-preview" title="PROMPTX interactive project preview" sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={previewDocument}/>
          {previewErrors.length > 0 && <div className="preview-errors"><b>PREVIEW CONSOLE</b>{previewErrors.map((error,index)=><article key={index}><strong>{error.message}</strong><small>{error.source || 'Generated preview'}{error.line ? ' · line ' + error.line : ''}</small></article>)}</div>}
        </div>}
        {generatedFiles.length > 0 && <div className="generated-panel">
          <div className="section-heading"><b>PROJECT SOURCE EDITOR</b><span>{generatedFiles.length} files · {editorDirty ? 'unsaved changes' : 'all changes saved'}</span></div>
          <div className="source-editor">
            <aside className="source-explorer">
              <div className="source-explorer-title"><FolderKanban size={13}/> FILE EXPLORER</div>
              {generatedFiles.map(file => <button key={file.path} className={selectedEditorFile?.path === file.path ? 'source-file active' : 'source-file'} onClick={() => selectEditorFile(file)}><FileCode2 size={13}/><span>{file.path}</span></button>)}
            </aside>
            <section className="source-workbench">
              <div className="source-filebar"><span><Code2 size={13}/> {selectedEditorFile?.path || 'Select a file'}</span><span>{selectedEditorFile?.language}</span></div>
              {selectedEditorFile && <div className="source-editor-meta">{selectedEditorFile.purpose}</div>}
              <textarea className="source-code-input" aria-label="Edit source code" spellCheck={false} autoCapitalize="off" autoCorrect="off" value={editorDraft} onChange={event => { setEditorUndoStack(stack => [...stack, editorDraft].slice(-50)); setEditorDraft(event.target.value); }} />
              <div className="file-regeneration">
                <label htmlFor="file-regeneration-instruction">REGENERATE THIS FILE WITH AI</label>
                <input id="file-regeneration-instruction" value={regenerationInstruction} onChange={event => setRegenerationInstruction(event.target.value)} placeholder="Describe what should change in this file..." maxLength={2000}/>
                <button onClick={regenerateSelectedFile} disabled={regeneratingFile || !regenerationInstruction.trim() || !plan || editorDirty}><WandSparkles size={13}/> {regeneratingFile ? 'Regenerating file...' : 'Regenerate selected file'}</button>
                {editorDirty && <small>Save or undo your unsaved edits before regenerating.</small>}
              </div>
              <div className="source-editor-actions"><span>{editorDraft.split('\n').length} lines · {editorDraft.length} characters</span><div><button onClick={undoEditorChange} disabled={!editorUndoStack.length}><Undo2 size={13}/> Undo</button><button className="primary" onClick={saveEditorFile} disabled={!editorDirty}><Save size={13}/> Save changes</button></div></div>
            </section>
          </div>
        </div>}
        {generatedFiles.length > 0 && (kind === '2D Game' || kind === '3D Game') && <div className="build-runner-panel">
          <div><div className="eyebrow"><span/> MILESTONE 4 · ISOLATED BUILD RUNNER</div><h2>Run automated project QA.</h2><p>Checks project configuration, the main scene and scene resources, then runs Godot headless validation in the isolated runner.</p></div>
          <button className="primary" onClick={buildProject} disabled={building}><Rocket size={15}/> {building ? 'Building safely...' : 'Run isolated build check'}</button>
        </div>}
        {(buildResult?.status === 'failed' || previewErrors.length > 0) && generatedFiles.length > 0 && <div className="repair-panel">
          <div><div className="eyebrow"><span/> MILESTONE 10 · AI CODE REPAIR</div><h2>Let PROMPTX investigate.</h2><p>Send failed QA checks or browser preview errors to the AI repair service. It can propose replacements only for existing project files.</p></div>
          <button className="primary" onClick={requestAIRepair} disabled={repairing || !plan}><WandSparkles size={15}/> {repairing ? 'Analysing project...' : 'Suggest AI fixes'}</button>
          {!plan && <small>Open a planned project to enable AI repair.</small>}
        </div>}
        {repairResult && <div className="repair-review">
          <div className="repair-review-heading"><div><b>REVIEW PROPOSED CHANGES</b><span>{repairResult.files.length} file(s) · nothing applied yet</span></div><span className="preview-state">REVIEW</span></div>
          <p>{repairResult.summary}</p>
          {repairResult.files.map(file => {
            const original = generatedFiles.find(item => item.path === file.path);
            return <details key={file.path} className="repair-file"><summary><FileCode2 size={13}/> {file.path}</summary><div className="repair-diff"><div><b>Current version</b><pre>{original?.content || ''}</pre></div><div><b>Proposed replacement</b><pre>{file.content}</pre></div></div></details>;
          })}
          <div className="repair-actions"><button onClick={() => setRepairResult(null)}>Discard suggestions</button><button className="primary" onClick={applyAIRepair}><Check size={14}/> Apply reviewed changes</button></div>
        </div>}
        {buildResult && <div className={buildResult.status === 'passed' ? 'build-result passed' : 'build-result failed'}>
          <div><b>{buildResult.status === 'passed' ? 'QA CHECKS PASSED' : 'QA FOUND ISSUES'}</b><span>{buildResult.engine} · exit code {buildResult.exitCode} · {(buildResult.durationMs / 1000).toFixed(1)}s</span></div>
          <div className="qa-checks">{buildResult.checks.map((check,i)=><article key={i} className={'qa-check ' + check.status}><span>{check.status === 'passed' ? '✓' : check.status === 'failed' ? '!' : '–'}</span><div><b>{check.name}</b><small>{check.details}</small></div><em>{check.status}</em></article>)}</div>
          <details className="qa-output"><summary>Godot validation output</summary><pre>{buildResult.output}</pre></details>
        </div>}
        <div className="section-heading"><b>START WITH A TEMPLATE</b><span>Choose a direction</span></div>
        <div className="starter-grid">{starters.map(item => <button className="starter" key={item.title} onClick={() => setPrompt(item.prompt)}><div><item.icon size={18}/></div><span><b>{item.title}</b><small>{item.prompt}</small></span><ChevronRight size={16}/></button>)}</div>
        <div className="roadmap-strip"><div><Cpu size={18}/></div><span><b>From prompt to production</b><small>Plan → generate source → build in isolation → preview → test → export.</small></span><button onClick={() => setNotice('Roadmap: ' + roadmap.join(' → '))}>View roadmap <ArrowUpRight size={14}/></button></div>
        <p className="disclaimer">PROMPTX generates reviewable source files and can run isolated Godot validation when a trusted runner is configured. A sandboxed static web preview is available for generated HTML projects. Interactive runtime previews and native game previews are still in development.</p>
      </section> : tab === 'projects' ? <section className="content">
        <div className="eyebrow"><span/> YOUR WORKSPACE</div><h1>My <strong>projects.</strong></h1><p className="intro">Your product ideas, organized in one place.</p>
        <div className="project-toolbar"><span>{projects.length} saved project{projects.length === 1 ? '' : 's'} · stored in this browser</span><div className="project-toolbar-actions"><button onClick={() => syncCloudProjects()} disabled={cloudBusy}><Save size={13}/> {cloudBusy ? "Syncing..." : "Sync cloud"}</button><button onClick={importProjectBackup}><FolderKanban size={13}/> Import backup</button><button className="primary" onClick={() => { setActiveProjectId(null); setPrompt(''); setPlan(null); setGeneratedFiles([]); setTab('build'); }}><Plus size={15}/> New project</button></div></div>
        <section className="github-panel">
          <div className="github-panel-heading"><div><span className="eyebrow"><span/> SOURCE CONTROL</span><h2>GitHub <strong>connection.</strong></h2><p>{githubConnection ? 'Connected as @' + githubConnection.login : 'Connect your GitHub account to manage project repositories.'}</p></div>
            {githubConnection ? <button onClick={disconnectGitHub} disabled={githubBusy}>Disconnect</button> : <button className="primary" onClick={connectGitHub} disabled={githubBusy}>{githubBusy ? 'Connecting…' : 'Connect GitHub'}</button>}
          </div>
          {githubConnection && <div className="github-repo-create"><input value={githubRepoName} onChange={event => setGithubRepoName(event.target.value)} placeholder="New public repository name" maxLength={100}/><button onClick={createGitHubRepository} disabled={githubBusy || !githubRepoName.trim()}>Create repository</button><button onClick={loadGitHubRepositories} disabled={githubBusy}>Refresh list</button></div>}
          {githubRepos.length > 0 && <ul className="github-repo-list">{githubRepos.map(repo => <li key={repo.id}><a href={repo.url} target="_blank" rel="noreferrer">{repo.fullName}</a><small>Updated {new Date(repo.updatedAt).toLocaleDateString()}</small></li>)}</ul>}
          {githubConnection && <div className="github-publish-list"><strong>Publish active project</strong>{projects.filter(project => project.id === activeProjectId && project.files?.length > 0).length === 0 ? <small>Open a project with generated source files first.</small> : githubRepos.length === 0 ? <small>Create or refresh a public repository to publish into.</small> : githubRepos.map(repo => <div className="github-publish-row" key={'publish-' + repo.id}><span>{repo.fullName}</span><button onClick={() => publishActiveProject(repo.fullName)} disabled={githubBusy}>{githubBusy ? 'Publishing…' : 'Publish source'}</button></div>)}</div>}
          <div className="github-pull-list"><strong>Pull into active project / sync preview</strong>{githubRepos.map(repo => <div className="github-publish-row" key={'pull-' + repo.id}><span>{repo.fullName}</span><div><button onClick={() => pullGitHubProject(repo.fullName)} disabled={githubBusy || !projects.some(project => project.id === activeProjectId)}>{githubBusy ? 'Working…' : 'Pull source'}</button><button onClick={() => previewGitHubSync(repo.fullName)} disabled={githubBusy || !projects.some(project => project.id === activeProjectId)}>{githubBusy ? 'Checking…' : 'Preview sync'}</button></div></div>)}</div>
          {githubSyncPreview && <div className="github-sync-preview"><strong>Sync preview: {githubSyncPreview.repository}</strong><p>{githubSyncPreview.counts.local} local changes · {githubSyncPreview.counts.remote} GitHub changes · {githubSyncPreview.counts.newLocal} new local files · {githubSyncPreview.counts.newRemote} new GitHub files · {githubSyncPreview.counts.conflicts} conflicts</p>{githubSyncPreview.conflicts.length > 0 && <ul>{githubSyncPreview.conflicts.map(path => <li key={path}>{path}</li>)}</ul>}<button onClick={applyGitHubSync} disabled={githubBusy || githubSyncPreview.counts.conflicts > 0}>{githubBusy ? 'Syncing…' : 'Apply safe sync'}</button><button onClick={() => setGithubSyncPreview(null)} disabled={githubBusy}>Dismiss</button></div>}
          <small className="github-note">Public repositories only. Pulling replaces the active project's generated file list. Review and save a backup first if you need to preserve local edits.</small>
        </section>
        {projects.length === 0 ? <div className="empty"><FolderKanban size={30}/><b>No projects yet</b><small>Create your first project plan to get started.</small></div> : <div className="project-grid">{projects.map(p => <article className="project" key={p.id}><div><span>{p.kind}</span><small>{p.status}</small></div><h3>{p.name}</h3><p>{p.prompt}</p><div className="project-meta"><span>Updated {new Date(p.updatedAt).toLocaleString()}</span><span>{p.files?.length || 0} files · {p.versions?.length || 0} versions</span></div><div className="project-actions"><button onClick={() => openProject(p)}><FolderKanban size={13}/> Open</button><button onClick={() => renameProject(p)}><Pencil size={13}/> Rename</button><button onClick={() => exportProjectBackup(p)}><ArrowUpRight size={13}/> Backup</button><button onClick={() => deleteProject(p)}><Trash2 size={13}/> Delete</button></div>{p.versions?.length > 0 && <details className="version-list"><summary><History size={13}/> Version history ({p.versions.length})</summary>{[...p.versions].reverse().map(v => <div className="version-row" key={v.id}><span><b>{v.label}</b><small>{new Date(v.savedAt).toLocaleString()} · {v.files.length} files</small></span><button onClick={() => restoreVersion(p, v)}>Restore</button></div>)}</details>}</article>)}</div>}
      </section> : <section className="content">
        <div className="eyebrow"><span/> PLATFORM OPERATIONS</div>
        <h1>System <strong>status.</strong></h1>
        <p className="intro">Live read-only checks of the PROMPTX API and service configuration. This is not a full infrastructure metrics monitor.</p>
        <div className="status-toolbar"><span>{systemCheckedAt ? 'Last checked ' + new Date(systemCheckedAt).toLocaleString() : 'No health check has been run yet.'}</span><button className="primary" onClick={refreshSystemHealth} disabled={systemLoading}><RefreshCw size={14}/> {systemLoading ? 'Checking...' : 'Refresh status'}</button></div>
        {systemError ? <div className="status-error"><b>API unreachable</b><span>{systemError}</span></div> : null}
        <div className="status-grid">
          <article className="status-card"><div><Server size={18}/><span>API SERVICE</span></div><b className={systemHealth ? (systemHealth.ok ? 'status-good' : 'status-bad') : 'status-unknown'}>{systemHealth ? (systemHealth.ok ? 'Operational' : 'Degraded') : systemLoading ? 'Checking' : 'Not checked'}</b><small>{systemHealth?.service || 'Waiting for /api/health response'}</small></article>
          <article className="status-card"><div><Database size={18}/><span>POSTGRESQL STORAGE</span></div><b className={!systemHealth ? 'status-unknown' : !systemHealth.accountStorageConfigured ? 'status-neutral' : systemHealth.accountStorageConnected ? 'status-good' : 'status-bad'}>{!systemHealth ? 'Not checked' : !systemHealth.accountStorageConfigured ? 'Not configured' : systemHealth.accountStorageConnected ? 'Connected' : 'Disconnected'}</b><small>Account and cloud-project database connection</small></article>
          <article className="status-card"><div><Bot size={18}/><span>AI PROVIDER</span></div><b className={!systemHealth ? 'status-unknown' : systemHealth.aiConfigured ? 'status-good' : 'status-neutral'}>{!systemHealth ? 'Not checked' : systemHealth.aiConfigured ? 'Configured' : 'Not configured'}</b><small>Server-side key presence only; no secret is exposed</small></article>
          <article className="status-card"><div><Rocket size={18}/><span>ISOLATED BUILD RUNNER</span></div><b className={!systemHealth ? 'status-unknown' : systemHealth.buildRunnerEnabled ? 'status-good' : 'status-neutral'}>{!systemHealth ? 'Not checked' : systemHealth.buildRunnerEnabled ? 'Enabled' : 'Disabled'}</b><small>Godot build validation feature flag</small></article>
        </div>
        <div className="status-footnote"><ShieldCheck size={16}/><span>This page only reads the existing health endpoint. It cannot restart services, change settings, inspect user projects or trigger database operations.</span></div>
      </section>}
      {accountOpen && <div className="account-overlay"><form className="account-dialog" onSubmit={submitAccount}>
        <button type="button" className="account-close" onClick={() => setAccountOpen(false)}>×</button>
        <div className="eyebrow"><span/> PROMPTX ACCOUNT</div>
        <h2>{accountUser ? "Your account" : accountMode === "register" ? "Create your account" : "Welcome back"}</h2>
        {accountUser ? <><p>Signed in as <b>{accountUser.email}</b></p><p className="account-note">Cloud sync is available when the PROMPTX database is configured by the server operator.</p><button type="button" className="primary" onClick={signOut} disabled={accountBusy}>Sign out</button></> : <>
          <label>Email address<input type="email" value={accountEmail} onChange={e => setAccountEmail(e.target.value)} autoComplete="email" required maxLength={254}/></label>
          <label>Password<input type="password" value={accountPassword} onChange={e => setAccountPassword(e.target.value)} autoComplete={accountMode === "register" ? "new-password" : "current-password"} required minLength={accountMode === "register" ? 12 : 1} maxLength={128}/></label>
          {accountMode === "register" && <small className="account-note">Use at least 12 characters. Choose a unique password.</small>}
          <button className="primary" type="submit" disabled={accountBusy}>{accountBusy ? "Please wait..." : accountMode === "register" ? "Create account" : "Sign in"}</button>
          <button type="button" className="account-switch" onClick={() => setAccountMode(accountMode === "register" ? "login" : "register")}>{accountMode === "register" ? "Already have an account? Sign in" : "New to PROMPTX? Create an account"}</button>
        </>}</form></div>}
      <footer><span>PROMPTX AI</span><span>IMAGINE IT. PROMPT IT. BUILD IT.</span><span><Rocket size={12}/> BUILDING THE FUTURE</span></footer>
    </main>
  </div>;
}
