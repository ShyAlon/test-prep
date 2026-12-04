import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';

export function database() {
  const sqlite = new DatabaseSync(':memory:');
  const migrations = new URL('../../worker/migrations/',import.meta.url);
  for(const file of readdirSync(migrations).filter(file=>file.endsWith('.sql')).sort()) sqlite.exec(readFileSync(new URL(file,migrations),'utf8'));
  const statement=(sql,args=[])=>({bind:(...values)=>statement(sql,values),first:async()=>sqlite.prepare(sql).get(...args)??null,all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>({meta:sqlite.prepare(sql).run(...args)})});
  return {prepare:sql=>statement(sql),batch:async statements=>{
    sqlite.exec('BEGIN');
    try {const results=[];for(const s of statements)results.push(await s.run());sqlite.exec('COMMIT');return results;}
    catch(error){sqlite.exec('ROLLBACK');throw error;}
  }};
}
