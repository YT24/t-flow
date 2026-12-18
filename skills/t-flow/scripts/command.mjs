import path from 'node:path';
import {levels} from './plan.mjs';

export function parseCommand(rest,{suite,stage,fixing,shellQuote,secretFindings}){
  if(suite){
   if(rest.includes('--')||rest.includes('--ac')||rest.includes('--level'))throw Error('不得覆盖计划套件命令、AC 或层级');
   rest.push(...suite.inputs.flatMap(p=>['--input',p]),...suite.acceptance.flatMap(a=>['--ac',a]),'--',...suite.command);
  }
  const sep=rest.indexOf('--');
  if(sep<0||sep===rest.length-1)throw Error('用法: run <id> [--input <路径>]... [--expect <正则>]... [--reject <正则>]... [--min-output <字符数>] [--timeout <秒>] [--force] -- <命令>');
  const flags=rest.slice(0,sep),cmdArgs=rest.slice(sep+1),extraInputs=[];
  let complete=false,level=suite?.level;
  let timeoutMs=30*60*1000,expects=[],rejects=[],minOutput=0,repair=null,fullReason=null;const requestedAC=[];
  for(let i=0;i<flags.length;i++){
   if(flags[i]==='--force')continue;
   else if(flags[i]==='--complete'&&stage==='execute'&&!fixing&&!suite)complete=true;
   else if(flags[i]==='--level'&&levels.includes(flags[i+1]))level=flags[++i];
   else if(flags[i]==='--full'&&flags[i+1])fullReason=flags[++i];
   else if(flags[i]==='--ac'&&flags[i+1])requestedAC.push(flags[++i]);
   else if(fixing&&flags[i]==='--repair'&&flags[i+1])repair=flags[++i];
   else if(flags[i]==='--input'&&flags[i+1])extraInputs.push(flags[++i]);
   else if(flags[i]==='--expect'&&flags[i+1])expects.push(flags[++i]);
   else if(flags[i]==='--reject'&&flags[i+1])rejects.push(flags[++i]);
   else if(flags[i]==='--min-output'&&flags[i+1]){const n=Number(flags[++i]);if(!Number.isSafeInteger(n)||n<0)throw Error('--min-output 需为非负数');minOutput=n;}
   else if(flags[i]==='--timeout'&&flags[i+1]){const sec=Number(flags[++i]);if(!Number.isFinite(sec)||!Number.isSafeInteger(sec*1000)||sec<=0)throw Error('--timeout 需为正数秒');timeoutMs=sec*1000;}
   else throw Error('无法识别的参数 '+flags[i]);
  }
  const patterns=expects.map(pat=>{try{return new RegExp(pat,'m');}catch(e){throw Error('--expect 不是合法正则: '+pat+' ('+e.message+')');}});
  const rejectPatterns=rejects.map(pat=>{try{return new RegExp(pat,'m');}catch(e){throw Error('--reject 不是合法正则: '+pat+' ('+e.message+')');}});
  // Bash 包装的测试必须传播管道和中间命令的失败，嵌套 Bash 通过导出的 SHELLOPTS 继承。
  const scopeCommand=[...cmdArgs];
  const bash=/^bash(?:\.exe)?$/i.test(path.basename(cmdArgs[0]));
  if(bash)cmdArgs.splice(1,0,'-e','-o','pipefail');
  const runEnv=bash||repair?{...process.env,SHELLOPTS:[...new Set([...(process.env.SHELLOPTS||'').split(':').filter(Boolean),'errexit','pipefail'])].join(':')}:process.env;
  const command=cmdArgs.map(shellQuote).join(' ');
  const commandSecrets=secretFindings(command);if(commandSecrets.length)throw Error('命令包含疑似凭证（'+commandSecrets.join(', ')+'），已拒绝执行；请改用环境变量，不回显匹配内容');
  return {flags,cmdArgs,extraInputs,complete,level,timeoutMs,expects,rejects,minOutput,repair,fullReason,requestedAC,patterns,rejectPatterns,scopeCommand,runEnv,command};
}
