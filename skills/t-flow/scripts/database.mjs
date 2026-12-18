import path from 'node:path';

export const databaseFile = 'design/database.md';
export const declaresDatabase = text => /^\s*database\s*[:：]\s*true\s*$/im.test(text);
const normalize = text => text.replace(/\r\n?/g,'\n').trim();
const schemaDDL = /\b(?:create|alter|drop|rename|truncate)\s+(?:(?:temporary|unique|unlogged|clustered|nonclustered)\s+)*(?:table|index)\b/i;

// Mask ordinary comments, literals and quoted identifiers, but check executable MySQL comments.
function sqlCode(sql) {
  return sql.replace(/'(?:''|\\[\s\S]|[^'\\])*'|"(?:""|[^"])*"|`(?:``|[^`])*`|--[^\r\n]*|\/\*[\s\S]*?\*\//g,
    token => /^\/\*(?:M)?!/i.test(token) ? ' '+token.replace(/^\/\*M?!\d*/i,'').slice(0,-2)+' ' : ' ');
}

export function checkSQL(text, file) {
  const code=sqlCode(text);
  if (/\b(?:foreign\s+key|references)\b/i.test(code))
    throw Error(file+' 禁止使用数据库外键（FOREIGN KEY / REFERENCES），请使用逻辑关联与应用层校验');
  return schemaDDL.test(code);
}

export function checkDesignSQL(text) {
  for (const [,sql] of text.matchAll(/^```(?:sql|mysql|postgresql|pgsql|tsql)\b[^\n]*\n([\s\S]*?)^```/gim)) {
    if (checkSQL(sql,'design.md')) throw Error('表结构 SQL 应统一放入 '+databaseFile+'，在 design.md 中引用');
  }
}

export function databaseScripts(text, safe) {
  const sections=new Map();
  for (const section of normalize(text).split(/^##[ \t]+/m).slice(1)) {
    const [heading,...lines]=section.split('\n');
    const title=heading.trim();
    if (sections.has(title)) throw Error(databaseFile+' 重复章节 '+title);
    sections.set(title,lines.join('\n').trim());
  }
  const scripts=new Map();
  for (const title of ['表与字段','索引与逻辑关联','迁移与规范核对','正向 DDL','回滚 SQL']) {
    const body=sections.get(title);
    if (!body || /待填写|<待补充>/.test(body)) throw Error(databaseFile+' 请补全章节 ## '+title);
    if (!['正向 DDL','回滚 SQL'].includes(title)) continue;
    const blocks=[...body.matchAll(/^```sql[ \t]+path=([^\n]+)\n([\s\S]*?)^```[ \t]*$/gmi)];
    if (!blocks.length) throw Error(title+' 需要 sql path=项目相对路径.sql 代码块');
    let hasDDL=false;
    for (const [,raw,sql] of blocks) {
      const file=raw.trim();
      if (!/\.sql$/i.test(file) || file.includes('\\') || path.posix.normalize(file)!==file ||
          /^(?:\.git|\.t-flow|docs\/t-flow)\//i.test(file) || scripts.has(file))
        throw Error(title+' 脚本路径非法或重复 '+file);
      safe(file);
      if (!/;\s*$/.test(sqlCode(sql))) throw Error(file+' 需要完整 SQL 语句并以分号结束');
      if (checkSQL(sql,file)) hasDDL=true;
      scripts.set(file,normalize(sql));
    }
    if (title==='正向 DDL' && !hasDDL) throw Error('正向 DDL 缺少表或索引变更');
  }
  if ((text.match(/^[ \t]*```(?:sql|mysql|postgresql|pgsql|tsql)\b/gim)||[]).length!==scripts.size)
    throw Error(databaseFile+' 所有 SQL 块须归入正向 DDL 或回滚 SQL 并标注 path');
  return scripts;
}

export function checkDatabasePlan(scripts,tasks) {
  const modules=new Set(tasks.flatMap(t=>t.modules));
  for (const file of scripts.keys()) {
    if (!modules.has(file)) throw Error('计划 modules 缺少已确认的 SQL 文件 '+file);
  }
}

export function checkImplementation(sqlFiles,scripts,read,lite) {
  for (const file of sqlFiles) {
    const text=read(file);
    const ddl=checkSQL(text,file);
    if (scripts.has(file)) {
      if (normalize(text)!==scripts.get(file)) throw Error(file+' 与已确认的 '+databaseFile+' 不一致，请复用确认稿或 reopen design');
    } else if (ddl) {
      throw Error(file+' 存在未设计的表结构变更，请'+(lite?' promote 升级完整模式':' reopen design 补充 '+databaseFile));
    }
  }
}
