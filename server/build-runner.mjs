import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, rm, chmod } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const MAX_FILES=8, MAX_TOTAL=60000, MAX_FILE=16000, OUTPUT_LIMIT=8000, TIMEOUT_MS=90000;
function validateFiles(files){
 if(!Array.isArray(files)||files.length<2||files.length>MAX_FILES)throw new Error('INVALID_BUILD_FILES');
 const seen=new Set();let total=0;
 for(const file of files){
  if(!file||typeof file.path!=='string'||typeof file.content!=='string')throw new Error('INVALID_BUILD_FILES');
  const parts=file.path.split('/');
  if(file.path.length>140||file.path.startsWith('/')||file.path.includes('\\\\')||parts.some(part=>!part||part==='.'||part==='..'||part.startsWith('.')||['node_modules','secrets','credentials'].includes(part.toLowerCase()))||!/^[a-zA-Z0-9_./-]+$/.test(file.path))throw new Error('UNSAFE_BUILD_PATH');
  if(seen.has(file.path))throw new Error('DUPLICATE_BUILD_PATH');seen.add(file.path);
  if(file.content.length>MAX_FILE)throw new Error('BUILD_FILE_TOO_LARGE');total+=file.content.length;
 }
 if(total>MAX_TOTAL)throw new Error('BUILD_OUTPUT_TOO_LARGE');
}
function runDocker(args,timeoutMs){return new Promise((resolve,reject)=>{
 const child=spawn('docker',args,{stdio:['ignore','pipe','pipe'],windowsHide:true});let stdout='',stderr='',timedOut=false;
 const timer=setTimeout(()=>{timedOut=true;child.kill('SIGTERM');setTimeout(()=>child.kill('SIGKILL'),2000).unref();},timeoutMs);
 const collect=(target,chunk)=>{const next=target+chunk.toString('utf8');return next.length>OUTPUT_LIMIT?next.slice(-OUTPUT_LIMIT):next;};
 child.stdout.on('data',chunk=>{stdout=collect(stdout,chunk);});child.stderr.on('data',chunk=>{stderr=collect(stderr,chunk);});
 child.on('error',error=>{clearTimeout(timer);reject(new Error(error.code==='ENOENT'?'DOCKER_NOT_INSTALLED':'DOCKER_START_FAILED'));});
 child.on('close',code=>{clearTimeout(timer);if(timedOut)return reject(new Error('BUILD_TIMEOUT'));resolve({ok:code===0,exitCode:code,output:(stderr+'\n'+stdout).trim().slice(-OUTPUT_LIMIT)});});
});}
function parseMainScene(text){const match=text.match(/^\s*run\/main_scene\s*=\s*["']res:\/\/([^"']+)["']/m);return match?.[1]||null;}
function sceneResourcePaths(text){return [...text.matchAll(/path\s*=\s*["']res:\/\/([^"']+)["']/g)].map(match=>match[1]);}
export async function runIsolatedBuild(files,kind){
 const startedAt=Date.now();validateFiles(files);
 if(!['2D Game','3D Game'].includes(kind)){const error=new Error('BUILD_TYPE_NOT_READY');error.status=501;throw error;}
 const fileMap=new Map(files.map(file=>[file.path,file.content]));const checks=[];
 const addCheck=(name,status,details)=>checks.push({name,status,details});
 const projectText=fileMap.get('project.godot');if(typeof projectText!=='string')throw new Error('GODOT_PROJECT_FILE_REQUIRED');
 addCheck('Project configuration','passed','project.godot is present.');
 const mainScene=parseMainScene(projectText);
 if(!mainScene)addCheck('Main scene','failed','Set application/run/main_scene to a res:// scene in project.godot.');
 else if(!fileMap.has(mainScene))addCheck('Main scene','failed','Configured main scene was not included: '+mainScene);
 else addCheck('Main scene','passed','Configured main scene exists: '+mainScene);
 const scenes=files.filter(file=>file.path.endsWith('.tscn'));const missing=[];
 for(const scene of scenes)for(const ref of sceneResourcePaths(scene.content))if(!fileMap.has(ref))missing.push(scene.path+' -> '+ref);
 if(missing.length)addCheck('Scene resource references','failed','Missing: '+missing.slice(0,8).join('; '));
 else addCheck('Scene resource references','passed',scenes.length?'All supplied res:// scene references resolve.':'No scene files supplied.');
 addCheck('Scene files',scenes.length?'passed':'failed',scenes.length?scenes.length+' scene file(s) supplied.':'At least one .tscn scene is required.');
 const image=process.env.PROMPTX_GODOT_RUNNER_IMAGE;
 if(!image){const error=new Error('BUILD_RUNNER_NOT_CONFIGURED');error.status=503;throw error;}
 const root=await mkdtemp(path.join(os.tmpdir(),'promptx-build-'));let engineResult;
 try{
  await chmod(root,0o777);await mkdir(path.join(root,'.godot'),{recursive:true});
  for(const file of files){const destination=path.resolve(root,file.path);if(!destination.startsWith(root+path.sep))throw new Error('UNSAFE_BUILD_PATH');await mkdir(path.dirname(destination),{recursive:true});await writeFile(destination,file.content,{encoding:'utf8',flag:'wx',mode:0o644});}
  if(!checks.some(check=>check.status==='failed')){
   engineResult=await runDocker(['run','--rm','--network','none','--read-only','--cpus','1','--memory','512m','--memory-swap','512m','--pids-limit','64','--cap-drop','ALL','--security-opt','no-new-privileges','--user','1000:1000','--tmpfs','/tmp:rw,noexec,nosuid,size=64m','--tmpfs','/workspace/.godot:rw,nosuid,size=128m','--mount','type=bind,src='+root+',dst=/workspace,rw','--workdir','/workspace',image,'godot','--headless','--path','/workspace','--editor','--quit'],TIMEOUT_MS);
   addCheck('Godot headless import and parse',engineResult.ok?'passed':'failed',engineResult.ok?'Godot 4 completed headless editor validation.':'Godot exited with code '+engineResult.exitCode+'.');
  }else addCheck('Godot headless import and parse','skipped','Resolve static project checks before engine validation.');
 }finally{await rm(root,{recursive:true,force:true});}
 const failed=checks.some(check=>check.status==='failed');
 return{status:failed?'failed':'passed',engine:'Godot 4',exitCode:engineResult?.exitCode??(failed?1:0),durationMs:Date.now()-startedAt,checks,output:engineResult?.output||'Static checks completed. Godot engine validation was skipped until static checks pass.'};
}