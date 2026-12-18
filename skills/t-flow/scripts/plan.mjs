export const levels = ['static','build','unit','component','integration','e2e','manual'];
const acPattern = /\bAC-\d+-\d+\b/g;
const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9-]{0,79}$/;
const unique = list => [...new Set(list)];
const strings = list => Array.isArray(list) && list.length && list.every(v=>typeof v==='string' && v.trim());

export function requirements(text, pattern, strict) {
  const reqs = unique(text.match(new RegExp(pattern,'g')) || []);
  const rows = new Map(), problems = [], headings = new Set();
  const standard = pattern === 'REQ-\\d+';
  const lines = text.split(/\r?\n/);
  for (const [i, line] of lines.entries()) {
    const ids = line.match(acPattern) || [];
    const heading = line.match(/^#{1,6}\s+(REQ-\d+)\b/)?.[1] || (!ids.length && line.match(/^\s*(REQ-\d+)\b/)?.[1]);
    if (heading && headings.has(heading)) problems.push('重复需求标题 '+heading);
    if (heading) headings.add(heading);
    if (strict && standard && /\b(?:REQ|AC)-/.test(line.replace(acPattern,'').replace(/\bREQ-\d+\b/g,'')))
      problems.push('编号格式错误，行 '+(i+1));
    for (const ac of ids) {
      if (strict && ids.length>1) problems.push('每行只定义一条验收标准 '+ac);
      if (rows.has(ac)) problems.push('重复验收标准 '+ac);
      const req = 'REQ-'+ac.split('-')[1];
      if (standard && !reqs.includes(req)) problems.push('缺少对应需求 '+req);
      const level=line.match(/\[(static|build|unit|component|integration|e2e|manual)\]/i)?.[1].toLowerCase();
      if (strict && standard && /\bREQ-\d+\b/.test(line) && !line.match(/\bREQ-\d+\b/g).includes(req))
        problems.push('需求与验收编号不匹配 '+ac);
      rows.set(ac,{line:i+1,text:line,req,level});
    }
  }
  if (strict && !reqs.length) problems.push('PRD 未包含任何需求编号');
  if (strict && standard) for (const req of reqs)
    if (![...rows.values()].some(row=>row.req===req)) problems.push(req+' 缺少验收标准');
  return {reqs,rows,problems};
}

export function validateTasks(list) {
  if (!Array.isArray(list) || !list.length) throw Error('tasks.json 必须是非空数组');
  const byId=new Map(list.map(t=>[t.id,t]));
  if (byId.size!==list.length) throw Error('任务 ID 重复');
  const seen=new Set(),active=new Set();
  function visit(t) {
    if (active.has(t)) throw Error('任务依赖循环 '+t.id);
    if (seen.has(t)) return;
    if (typeof t.id!=='string'||!idPattern.test(t.id||'') || !t.title || !Array.isArray(t.dependsOn) ||
        !strings(t.acceptance) || !['pending','in_progress','blocked','done'].includes(t.status))
      throw Error('任务字段不完整 '+t.id);
    if (!strings(t.modules)) throw Error('任务 '+t.id+' 的 modules 必须是非空路径数组');
    active.add(t);
    for (const id of t.dependsOn) {
      if (!byId.has(id) || id===t.id) throw Error('任务依赖非法 '+t.id);
      visit(byId.get(id));
    }
    active.delete(t);
    seen.add(t);
  }
  list.forEach(visit);
  return list;
}

export function suitesOf(tasks) {
  return tasks.flatMap(t=>(t.suites??[]).map(s=>({...s,tasks:s.tasks??[t.id]})));
}

export function mapping(prd,tasks,safe,strict) {
  const problems=[...prd.problems], ids=new Set(), suites=suitesOf(tasks);
  for (const s of suites) {
    if (typeof s.id!=='string'||!idPattern.test(s.id||'') || ids.has(s.id) || tasks.some(t=>t.id===s.id) ||
        !strings(s.tasks) || !strings(s.inputs) || !strings(s.acceptance) || !strings(s.command) ||
        !levels.includes(s.level) || s.level==='manual') throw Error('套件定义非法或重复 '+s.id);
    ids.add(s.id);
    s.inputs.forEach(p=>safe(p));
    const linked=tasks.filter(t=>s.tasks.includes(t.id));
    const all=new Map(tasks.map(t=>[t.id,t]));
    const dependsOnMember=t=>t.dependsOn.some(id=>s.tasks.includes(id)||dependsOnMember(all.get(id)));
    if (linked.some(dependsOnMember)) problems.push('必测套件依赖未完成将阻塞前置任务 '+s.id);
    if (linked.length!==s.tasks.length || linked.some(t=>!t.acceptance.some(a=>s.acceptance.includes(a))) ||
        s.acceptance.some(a=>!linked.some(t=>t.acceptance.includes(a))))
      problems.push('套件任务或 AC 映射错误 '+s.id);
  }
  for (const t of tasks) {
    t.modules.forEach(p=>safe(p));
    if (t.level && !levels.includes(t.level)) problems.push('未知验证方式 '+t.id);
    for (const ac of t.acceptance) {
      const row=prd.rows.get(ac);
      if (!row && (strict || prd.rows.size)) problems.push(t.id+' 未知验收标准 '+ac);
      const matches=suites.filter(s=>s.tasks.includes(t.id)&&s.acceptance.includes(ac));
      if (strict && !t.level && !row?.level && !matches.length) problems.push(t.id+' 缺少验证方式 '+ac);
      if (row?.level && t.level && row.level!==t.level) problems.push(t.id+' 验证方式与 PRD 不符 '+ac);
      if (matches.some(s=>(row?.level||t.level) && (row?.level||t.level)!==s.level))
        problems.push('套件验证方式不符 '+ac);
    }
  }
  const missing=[...prd.rows.keys()].filter(ac=>!tasks.some(t=>t.acceptance.includes(ac)));
  if (missing.length) problems.push('未规划 AC '+missing.join(', '));
  return {requirements:prd.reqs.length,criteria:prd.rows.size,tasks:tasks.length,suites:suites.length,missing,problems};
}

// Keep the surrounding constraints when the PRD isn't a self-contained list of AC rows.
export function contractData(text,prd,tasks,acs,taskIds,suite) {
  const related=tasks.filter(t=>taskIds.includes(t.id));
  const context=text.split(/\r?\n/).filter(line=>!line.match(acPattern)).join('\n');
  return {
    context,criteria:acs.map(ac=>prd.rows.get(ac)?.text),
    tasks:related.map(({id,modules,acceptance,level,dependsOn})=>({id,modules,acceptance,level,dependsOn})),
    suite
  };
}
