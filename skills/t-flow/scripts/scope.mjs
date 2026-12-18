import fs from 'node:fs';
import path from 'node:path';

export function createScopeCheck({read,safe,json,shellQuote}) {
function shellCommands(source){
 const commands=[];let words=[],word='',quote=null;
 const flush=()=>{if(word){words.push(word);word='';}};
 const finish=()=>{flush();if(words.length)commands.push(words);words=[];};
 for(let i=0;i<source.length;i++){
  const c=source[i];
  if(c==='\\'&&quote!=="'"&&i+1<source.length){word+=source[++i];continue;}
  if(quote){if(c===quote)quote=null;else word+=c;continue;}
  if(c==="'"||c==='"'){quote=c;continue;}
  if(c==='#'&&!word){while(i<source.length&&source[i]!=='\n')i++;finish();continue;}
  if(/[;&|\n]/.test(c)){finish();continue;}
  if(/\s/.test(c))flush();else word+=c;
 }
 finish();return commands;
}
function broadTestCommand(args,seen=new Set()){
 const executable=path.basename(args[0]||'').replace(/\.(?:exe|cmd|bat)$/i,''),positive=v=>!!v&&!/^(?:!|\^?(?:\.\*|\.\+)\$?$|not\b|\*|\^\(\?!|\.\.?\/?$|\.\/\.\.\.)/i.test(v);
 if(executable.endsWith('.sh')&&!seen.has(args[0])){try{seen.add(args[0]);return shellCommands(read(args[0])).filter(a=>!a[0]?.startsWith('#')).some(a=>broadTestCommand(a,seen));}catch{}}
 if(['bash','sh','zsh'].includes(executable)){
  const inline=args.indexOf('-c');if(inline>=0)return shellCommands(args[inline+1]||'').some(a=>broadTestCommand(a,seen));
  const script=args.slice(1).find(a=>!a.startsWith('-'));if(script&&!seen.has(script)){try{const f=safe(script);if(fs.statSync(f).isFile()){seen.add(script);return shellCommands(read(script)).filter(a=>!a[0]?.startsWith('#')).some(a=>broadTestCommand(a,seen));}}catch{}}
 }
 const index=args.findIndex(v=>/^pytest(?:\.exe)?$/.test(path.basename(v))),runner=index>=0?'pytest':executable;
 const options=index>=0?args.slice(index+1):args.slice(1);
 const selected=names=>options.some((v,i)=>names.some(name=>v===name?positive(options[i+1]):v.startsWith(name+'=')&&positive(v.slice(name.length+1))));
 const excluded=new Set(['--ignore','--ignore-glob','--exclude','--exclude-pattern','--testPathIgnorePatterns']);
 const file=options.some((v,i)=>!v.startsWith('-')&&!v.startsWith('!')&&!excluded.has(options[i-1])&&/\.(?:py|[cm]?[jt]sx?)(?:::[^\s]+)?$/.test(v));
 if(runner==='pytest'&&options.includes('--collect-only'))return false;
 if(runner==='pytest'||(/^python[\d.]*$/.test(runner)&&options.some((v,i)=>v==='-m'&&options[i+1]==='pytest')))return !(file||selected(['-k']));
 if(['mvn','mvnw'].includes(runner)&&options.some(v=>['test','verify','integration-test','package','install','deploy'].includes(v))){
  if(options.some(v=>/^-D(?:skipTests|maven\.test\.skip)(?:=true)?$/.test(v)))return false;
  const selectors=options.filter(v=>/^-D(?:test|it\.test)=/.test(v)).flatMap(v=>v.slice(v.indexOf('=')+1).split(','));
  return !selectors.some(positive);
 }
 if(['gradle','gradlew'].includes(runner)&&options.some(v=>/^(?:.*:)?(?:test|check|build)$/.test(v)))return !options.some((v,i)=>v==='-x'&&options[i+1]==='test')&&!selected(['--tests']);
 if(['jest','vitest'].includes(runner)&&options.some(v=>['--listTests','list'].includes(v)))return false;
 if(['jest','vitest'].includes(runner))return !(file||selected(['-t','--testNamePattern','--related','--findRelatedTests']));
 if(runner==='node'&&options.includes('--test'))return !(file||selected(['--test-name-pattern']));
 if(['npm','pnpm','yarn','npx'].includes(runner)){
  const tool=options.findIndex(v=>['jest','vitest'].includes(v));if(tool>=0)return broadTestCommand(options.slice(tool),seen);
  const i=options.findIndex(v=>/^test(?::|$)/.test(v));if(i>=0){
   try{const script=json('package.json').scripts?.[options[i]];if(script&&!seen.has(script)){seen.add(script);const forwarded=options.slice(i+1).filter(v=>v!=='--');return shellCommands(script+' '+forwarded.map(shellQuote).join(' ')).some(a=>broadTestCommand(a,seen));}}catch{}
   return !(file||selected(['-t','--testNamePattern','--test-name-pattern']));
  }
 }
 if(runner==='go'&&options.includes('test'))return !selected(['-run'])&&!options.some(v=>/\.go$/.test(v));
 return false;
}
return broadTestCommand;
}
