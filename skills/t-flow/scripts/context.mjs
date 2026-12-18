import {suitesOf} from './plan.mjs';
import {databaseFile} from './database.mjs';

export function taskContext({state,options,tasks,prd,summary,readOptional,base,artifacts,blockers}) {
  const stage=state.currentNode;
  const flags=options.filter(x=>x.startsWith('--'));
  const id=options.find(x=>!x.startsWith('--'));
  const filters=flags.filter(x=>['--failed','--missing','--changed'].includes(x));
  const compact=flags.includes('--compact');
  if (flags.some(x=>x!=='--compact'&&!filters.includes(x))) throw Error('未知 context 选项');
  const candidates=tasks.filter(t=>!['done','blocked'].includes(t.status) &&
    t.dependsOn.every(d=>tasks.some(other=>other.id===d&&other.status==='done')));
  const selected=id?tasks.find(t=>t.id===id):stage==='execute'&&!filters.length?
    candidates.find(t=>t.status==='in_progress')||candidates[0]:null;
  if (id&&!selected) throw Error('未知任务 '+id);
  const scoped=new Set(selected?.acceptance || (['verify','execute','archive'].includes(stage)?[...prd.rows.keys()]:[]));
  const filtered=new Set(filters.flatMap(flag=>summary?.[flag.slice(2)]?.flatMap(r=>r.ac)||[]));
  const acceptance=[...prd.rows].filter(([ac])=>scoped.has(ac)&&(!filters.length||filtered.has(ac)))
    .map(([ac,{line,text}])=>({ac,line,text}));
  const paths={specify:['clarify-log.md'],adr:['prd.md'],ui:['prd.md'],design:['prd.md','adr.md','ui.md'],
    plan:['prd.md','design.md',databaseFile],execute:['plan.md','design.md',databaseFile],verify:['prd.md','verify/test-results.json',databaseFile],
    archive:['test-report.md','spec-delta.md','archive/spec-sync.json']};
  const readFiles=[],sections=[];
  const designingSchema=stage==='design' && artifacts.includes(base+'/'+databaseFile);
  for (const path of paths[stage]||[]) {
    const content=readOptional(path);
    if (content===undefined) continue;
    const file=base+'/'+path;
    if (['design.md','plan.md'].includes(path)&&acceptance.length) {
      const lines=content.split('\n').flatMap((line,i)=>{
        const ids=line.match(/\bAC-\d+-\d+\b/g)||[];
        return acceptance.some(row=>ids.includes(row.ac))?[i+1]:[];
      });
      if (lines.length) { sections.push({file,lines});continue; }
    }
    if (!compact||path!=='prd.md'||!acceptance.length) readFiles.push(file);
  }
  const task=selected?{...selected,suites:undefined}:null;
  const suites=suitesOf(tasks).filter(s=>!selected||s.tasks.includes(selected.id))
    .filter(s=>!filters.length||s.acceptance.some(ac=>filtered.has(ac))).map(s=>s.id);
  const next=blockers.length?'修复阻塞项后再次 context':
    selected&&stage==='execute'?(task.status==='in_progress'?'实现并验证 '+task.id:'task start '+task.id):
    stage==='verify'?'verify-missing':stage==='execute'?'advance':'check';
  const results=summary&&Object.fromEntries(Object.entries(summary)
    .filter(([key])=>!filters.length||filters.includes('--'+key))
    .map(([key,list])=>{
      if (!selected) return [key,list];
      if (key==='suites') return [key,list.filter(id=>suites.includes(id))];
      if (key==='valid') return [key,list.filter(id=>Object.values(state.validation||{}).some(r=>r.id===id&&r.taskIds?.includes(selected.id)))];
      return [key,list.filter(row=>row.task?row.task===selected.id:row.ac?.some(ac=>scoped.has(ac)))];
    }));
  return {changeId:state.changeId,profile:state.profile||'full',stage,blockers,task,acceptance,
    readFiles:[...new Set([...readFiles,...(task?.modules||[])])],sections,suites,results,
    requiredArtifacts:compact&&!designingSchema?undefined:artifacts,next};
}
