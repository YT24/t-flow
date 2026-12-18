import {suitesOf} from './plan.mjs';

// Only strip legacy runner metadata. Keep user notes, manual observations and failures.
const obsolete = new Set([
  'evidence','evidencePath','evidenceRef','evidenceHash','runId','reuse',
  'log','logs','logPath','logFile','logHash','attempts','attemptPath'
]);

export function resultFields(row) {
  return Object.fromEntries(Object.entries(row).filter(([key])=>!obsolete.has(key)));
}

export function resultOnly(report) {
  return {...resultFields(report),tests:report.tests.map(resultFields)};
}

export function resultsFor(state,tasks,prd,validateRun) {
  const results=Object.values(state.validation||{});
  const suites=suitesOf(tasks);
  const invalid=new Map();
  for (const r of results) {
    try { validateRun(r); } catch(e) { invalid.set(r,e.message); }
  }
  function matches(r,t,ac) {
    if (!r.acceptance?.includes(ac)) return false;
    if (r.taskIds ? !r.taskIds.includes(t.id) : r.node==='execute' && r.id!==t.id) return false;
    // Legacy records cannot claim another task solely through a common AC.
    if (!r.taskIds && !t.modules.every(m=>r.inputs?.[m])) return false;
    const level=prd.rows.get(ac)?.level || t.level;
    return !level || r.level===level;
  }
  function covers(t,ac) {
    const required=suites.filter(s=>s.tasks.includes(t.id) && s.acceptance.includes(ac));
    // An expired acceptance run cannot be substituted by an implementation check.
    if (state.currentNode!=='execute' && results.some(r=>r.node==='verify' && r.status==='passed' && !r.suite && matches(r,t,ac) && invalid.has(r))) return false;
    const valid=results.filter(r=>!invalid.has(r)&&matches(r,t,ac));
    if (required.length) return required.every(s=>valid.some(r=>r.suite===s.id));
    return valid.length>0;
  }
  function taskMissing(t) {
    return t.acceptance.filter(ac=>!covers(t,ac));
  }
  function requireTask(t) {
    if (results.some(r=>r.status!=='passed' && (r.node==='execute' && r.id===t.id || r.suite && r.taskIds?.includes(t.id))))
      throw Error('任务 '+t.id+' 最新验证未通过，仅重测失败范围后再完成');
    const missing=taskMissing(t);
    if (missing.length) throw Error('任务 '+t.id+' 缺少最新通过的验证结果，验证输入已变化或未测；仅补测: '+missing.join(', '));
  }
  const failed=results.filter(r=>r.status!=='passed');
  const changed=[...invalid.keys()].filter(r=>r.status==='passed');
  function outcome(ac) {
    const relevant=results.filter(r=>r.acceptance?.includes(ac));
    const failure=relevant.find(r=>r.status==='failed');
    if (failure) return {status:'failed',reason:failure.failure?.type||'验证失败'};
    if (relevant.some(r=>r.status==='not_run')) return {status:'not_run',reason:'执行中断'};
    const linked=tasks.filter(t=>t.acceptance.includes(ac));
    if (!linked.length || !linked.every(t=>covers(t,ac)))
      return {status:'not_run',reason:relevant.some(r=>invalid.has(r))?'输入变化或覆盖不足':'缺少有效验证'};
    const level=prd.rows.get(ac)?.level;
    if (level==='manual' || linked.some(t=>t.level==='manual'))
      return {status:'not_run',reason:'需人工观察'};
    if (!relevant.some(r=>!invalid.has(r)&&(r.level||r.node==='verify')))
      return {status:'not_run',reason:'需确认业务验证方式'};
    return {status:'passed'};
  }
  function requireDelivery(report) {
    for (const r of failed) throw Error('最新验证未通过 '+r.id+'，请在 '+r.node+' 重测');
    for (const test of report.tests.filter(t=>t.required&&t.status==='passed')) {
      const acs=test.acceptance||[];
      const named=results.filter(r=>r.node==='verify'&&r.id===test.id);
      const matching=(named.length?named:results).filter(r=>acs.length?acs.every(a=>r.acceptance?.includes(a)):r.id===test.id);
      if (!matching.length) throw Error('用例缺少实际验证结果 '+test.id+'，请 run 执行');
      if (!matching.some(r=>!invalid.has(r))) throw Error('用例验证结果已失效 '+test.id+'，请重测');
      for (const ac of acs) {
        const linked=tasks.filter(t=>t.acceptance.includes(ac));
        if (!linked.length || !linked.every(t=>covers(t,ac))) throw Error('用例缺少实际验证结果 '+ac);
        if ((prd.rows.get(ac)?.level==='manual'||linked.some(t=>t.level==='manual')) && !test.observation?.trim())
          throw Error('缺少人工观察 '+ac);
      }
    }
  }
  const pending=suites.filter(s=>!results.some(r=>r.suite===s.id&&!invalid.has(r)));
  const missing=tasks.flatMap(t=>taskMissing(t).map(ac=>({task:t.id,ac})));
  const summary={
    valid:results.filter(r=>!invalid.has(r)).map(r=>r.id),
    failed:failed.map(r=>({id:r.id,ac:r.acceptance,type:r.failure?.type||r.status})),
    changed:changed.map(r=>({id:r.id,ac:r.acceptance,reason:invalid.get(r)})),
    missing, suites:pending.map(s=>s.id)
  };
  return {summary,requireTask,requireDelivery,outcome};
}

export function generateReport(changeId,prd,results,previous) {
  if (!prd.rows.size) throw Error('自动报告需要逐条 AC');
  if (previous && (previous.changeId!==changeId || !Array.isArray(previous.tests))) throw Error('已有报告格式错误');
  const tests=(previous?.tests||[]).filter(t=>!t.generated || t.observation || t.acceptance?.some(a=>prd.rows.has(a)));
  // Preserve user-authored cases, failures and observations. Refresh only generated rows.
  for (const [ac,row] of prd.rows) {
    const id=row.req+'-'+ac;
    const item={id,acceptance:[ac],required:true,generated:true,...results.outcome(ac)};
    const existing=tests.find(t=>t.id===id);
    if (existing?.generated && existing.observation && item.status!=='passed' && item.reason!=='需人工观察') {
      existing.status=item.status;
      existing.reason=item.reason;
    } else if (existing?.generated && !existing.observation) Object.assign(existing,{reason:undefined},item);
    else if (!tests.some(t=>t.required&&t.acceptance?.includes(ac))) {
      if (existing) throw Error('用例 ID 冲突 '+id);
      tests.push(item);
    }
  }
  return resultOnly({changeId,tests});
}

export function renderReport(report) {
  const rows=report.tests.flatMap(t=>(t.acceptance?.length?t.acceptance:['—']).map(ac=>
    '| '+[t.id,ac,t.status,t.observation||t.reason||''].map(v=>String(v).replaceAll('|','\\|').replace(/\r?\n/g,' ')).join(' | ')+' |'));
  const passed=report.tests.filter(t=>t.required&&t.status==='passed').length;
  return '# 测试结果\n\n| 用例 | AC | 结果 | 观察或原因 |\n|---|---|---|---|\n'+rows.join('\n')+
    '\n\n必测用例通过 '+passed+'/'+report.tests.filter(t=>t.required).length+'，交付以工作流校验为准。\n';
}

export function diagnose(text,error,secret,changed) {
  if (secret) return 'sensitive-output';
  if (changed) return 'input-changed';
  if (error?.code==='ETIMEDOUT'||/timed? ?out/i.test(text)) return 'timeout';
  if (error?.code==='ENOENT'||/module not found|cannot find module|No module named/i.test(text)) return 'dependency';
  if (/SyntaxError|compilation failed|error TS\d+/i.test(text)) return 'compile';
  if (/ECONNREFUSED|ENOTFOUND|permission denied/i.test(text)) return 'environment';
  if (/assert|expected|actual/i.test(text)) return 'assertion';
  return 'execution';
}
