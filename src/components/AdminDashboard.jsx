import React, {useEffect,useRef,useState} from 'react';
import {Button} from './UI.jsx';
const date=value=>Number.isFinite(value)?new Date(value).toLocaleString('he-IL',{timeZone:'Asia/Jerusalem'}):'—';
const n=value=>Number.isFinite(value)?value.toLocaleString('he-IL',{maximumFractionDigits:1}):'—';
const accuracy=row=>row.correct+row.wrong?n(100*row.correct/(row.correct+row.wrong))+'%':'—';
const common=[['uid','מזהה משתמש'],['email','אימייל'],['name','שם']];
const usage=[['sessions','ביקורים (תחליף לספירת כניסות)'],['activeDays','ימים פעילים'],['started','מבחנים שהתחילו'],['completed','מבחנים שהושלמו'],['seen','שאלות שנצפו'],['answered','תשובות'],['correct','נכון'],['wrong','שגוי'],['accuracy','דיוק',accuracy],['hints','רמזים'],['seconds','זמן פעיל בדקות',r=>n(r.seconds/60)],['last','פעילות אחרונה',r=>date(r.last)]];
const typeNames={'Math':'חשבון','Reading comprehension':'הבנת הנקרא','Verbal reasoning':'חשיבה מילולית','Quantitative reasoning':'חשיבה כמותית','Figural reasoning':'חשיבה צורנית','Unknown':'לא ידוע'};
const outcomeNames={'Correct':'נכון','Wrong':'שגוי','Unknown':'לא ידוע','Not answered':'ללא תשובה'};
const translatedNotes = {
  'Login counts':['ספירת כניסות','לא נשמרו אירועי כניסה מפורשים. ביקורים הם תחליף בלבד: רענון, לשונית חדשה ושחזור התחברות עשויים להתחיל ביקור נוסף. הכניסה האחרונה באימות היא תאריך, לא ספירה.'],
  'Coverage':['כיסוי','רק נתונים שהועלו ונשמרו נכללים, בדרך כלל עד 85 ימים. פעילות שלא הועלתה או שכבר נמחקה עשויה להיות חסרה. אין כאן ספירה לכל חיי החשבון.'],
  'Question types':['תחומי שאלות','משתמשים בתחום שנשמר באירוע. שאלות ממבחן קבוע מסווגות מהמאגר. בתרגול ישן ללא סיווג התחום נשאר לא ידוע.'],
  'Questions':['שאלות','רשומה אחת לכל משתמש, מבחן ושאלה. שליחה חוזרת באותו מבחן אינה נספרת שוב; ניסיון במבחן חדש כן נספר. שאלה שנצפתה או קיבלה רמז נכללת גם ללא מענה.'],
  'Hints and dwell':['רמזים וזמן פעיל','רמזים סופרים בקשות. זמן פעיל נמדד כשהחלון גלוי ובמוקד; לשוניות ומכשירים עשויים לחפוף. זמן החזרה לאחר תשובה נפרד מזמן החשיבה לפניה.'],
  'Date filter':['מסנן תאריכים','התחלה כלולה וסיום אינו כלול. זמן פעיל שחוצה גבול נחתך לטווח. תאריכי אימות החשבון הם נתוני חשבון; ימים פעילים מחושבים לפי שעון ישראל.'],
  'Outcomes':['תוצאות','נכון ושגוי נספרים רק כשהתוצאה נשמרה במפורש. דיוק מחושב ללא תוצאה לא ידועה. שאלה ללא תשובה אינה תשובה שגויה.'],
};
function Table({rows,columns,label}) {
  const [page,setPage]=useState(0);
  useEffect(()=>setPage(0),[rows]);
  const pages=Math.max(1,Math.ceil(rows.length/50));
  return <div className="admin-table-wrap" role="region" aria-label={label} tabIndex={0}><table className="admin-table"><caption>{label} · {rows.length} רשומות</caption><thead><tr>{columns.map(([key,title])=><th key={key} scope="col">{title}</th>)}</tr></thead><tbody>{rows.slice(page*50,(page+1)*50).map((row,i)=><tr key={`${row.uid??''}:${row.questionId??''}:${i}`}>{columns.map(([key,,format])=><td key={key}>{format?format(row):typeof row[key]==='number'?n(row[key]):String(row[key]??'—')}</td>)}</tr>)}</tbody></table>{pages>1&&<nav className="admin-pagination" aria-label="עמודי הטבלה"><Button variant="text" disabled={page===0} onClick={()=>setPage(page-1)}>הקודם</Button><span>עמוד {page+1} מתוך {pages}</span><Button variant="text" disabled={page+1>=pages} onClick={()=>setPage(page+1)}>הבא</Button></nav>}{!rows.length&&<p className="empty">אין נתונים להצגה.</p>}</div>;
}
function downloadCsv(rows,columns,name) {
  const safe=value=>{const s=String(value??'');return /^\s*[=+@-]/.test(s)?`'${s}`:s;};
  const csv=[columns.map(c=>c[1]),...rows.map(row=>columns.map(([key,,format])=>format?format(row):row[key]))].map(row=>row.map(v=>'"'+safe(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function AdminDashboard({client,home}) {
  const initial=useRef(Date.now());
  const [from,setFrom]=useState(new Date(initial.current-30*86400000).toISOString().slice(0,16));
  const [to,setTo]=useState(new Date(initial.current).toISOString().slice(0,16));
  const [data,setData]=useState(null),[loading,setLoading]=useState(false),[error,setError]=useState(''),[tab,setTab]=useState('summary'),[search,setSearch]=useState('');
  const generation=useRef(0);
  async function load() {
    const request=++generation.current;setLoading(true);setError('');
    try {const start=Date.parse(from+'Z'),end=Date.parse(to+'Z');if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end||end-start>85*86400000)throw Object.assign(new Error(),{code:'invalid-argument'});
      const result=await client.report({from:new Date(start).toISOString(),to:new Date(end).toISOString()});if(generation.current===request)setData(result);
    } catch(e){if(generation.current===request){setData(null);setError(e.status===403?'אין לחשבון הזה הרשאת ניהול.':e.code==='invalid-argument'?'בחרו טווח תקין של עד 85 ימים.':'לא הצלחנו לטעון את הנתונים. בדקו את החיבור ונסו שוב.');}}
    finally {if(generation.current===request)setLoading(false);}
  }
  useEffect(()=>{void load();return()=>{generation.current++;};},[client]);
  const report=data?.report;
  const people=new Map(report?.summaries.map(p=>[p.uid,p])??[]);
  const matches=row=>!search||[row.uid,row.email,row.name,people.get(row.uid)?.email,people.get(row.uid)?.name].some(v=>String(v??'').toLowerCase().includes(search.toLowerCase()));
  const summaries=report?.summaries.filter(matches)??[];
  const tabs={summary:'סיכום',users:'משתמשים',types:'תחומי שאלות',questions:'שאלות',memberships:'מנויים',explanations:'הסברים',notes:'הגדרות והערות'};
  const tables={
    summary:{rows:summaries,columns:[...common,...usage]},
    users:{rows:summaries,columns:[...common,...usage,['unknownOutcomes','תוצאה לא ידועה'],['math','תשובות בחשבון (שלב א׳)'],['reading','תשובות בקריאה'],['unknownType','תחום לא ידוע'],['quizSeconds','שניות באימון'],['explanations','דרכי פתרון שנפתחו'],['passages','קטעי קריאה שנפתחו'],['results','צפיות בתוצאות'],['help','פתיחת עזרה'],['first','פעילות ראשונה',r=>date(r.first)],['created','יצירת החשבון',r=>date(r.created)],['lastLogin','כניסה אחרונה באימות',r=>date(r.lastLogin)],['disabled','חשבון חסום',r=>r.disabled?'כן':'לא']]},
    types:{rows:report?.byType.filter(matches)??[],columns:[...common.slice(0,2),['type','תחום',r=>typeNames[r.type]??r.type],...usage.filter(([key])=>['seen','answered','correct','wrong','accuracy','hints','seconds'].includes(key))]},
    questions:{rows:report?.questions.filter(matches)??[],columns:[['uid','משתמש'],['attemptId','מבחן'],['testId','סוג מבחן'],['questionId','שאלה'],['type','תחום',r=>typeNames[r.type]??r.type],['outcome','תוצאה',r=>outcomeNames[r.outcome]??r.outcome],['hints','רמזים'],['dwell','שניות פעילות'],['preAnswerDwell','שניות לפני מענה'],['reviewDwell','שניות בחזרה'],['seenAt','נצפתה',r=>date(r.seenAt)],['answerAt','נענתה',r=>date(r.answerAt)]]},
    memberships:{rows:(data?.memberships??[]).filter(matches),columns:[['uid','משתמש'],['email','אימייל',r=>people.get(r.uid)?.email??'—'],['trial_attempt_id','מבחן ניסיון'],['trial_started_at','תחילת ניסיון',r=>date(r.trial_started_at)],['status','מצב',r=>r.beta_activated_at!=null?'מנוי בטא פעיל':r.trial_attempt_id?'ניסיון נוצל':'טרם התחיל'],['beta_activated_at','הפעלת מנוי',r=>date(r.beta_activated_at)],['offer_version','גרסת ההצעה']]},
    explanations:{rows:data?.explanationUsage??[],columns:[['bucket','חלון שימוש'],['count','ניסיונות יצירה']]},
    notes:{rows:[{topic:'כיסוי הנתונים',note:'עד 85 ימים של נתונים שנשמרו והועלו. אין כאן ספירה לכל חיי החשבון. ביקורים הם תחליף לספירת כניסות, ואינם כניסות מפורשות.'},{topic:'טווח התאריכים',note:'מסנן התאריכים חל על נתוני השימוש. מנויים ומכסות הסברים מציגים את המצב הנוכחי.'},{topic:'זמן',note:'מסנן הזמן לפי UTC; הזמנים בטבלאות מוצגים לפי שעון ישראל. התאריך האחרון בטווח אינו נכלל.'},...(data?.notes??[]).map(([topic,note])=>{const translated=translatedNotes[topic];return {topic:translated?.[0]??topic,note:translated?.[1]??note};}),...Object.entries(report?.diagnostics??{}).map(([topic,note])=>({topic:({duplicates:'אירועים כפולים',invalidEvents:'אירועים לא תקינים',conflictingAnswers:'תשובות סותרות',batches:'חבילות פעילות'})[topic]??topic,note}))],columns:[['topic','נושא'],['note','הגדרה']]},
  };
  const table=tables[tab];
  return <section className="admin-dashboard section"><div className="admin-heading"><div><p className="eyebrow">למנהלים בלבד · תצוגה לקריאה בלבד</p><h1>ניהול מחנה האימונים</h1></div><Button variant="text" onClick={home}>חזרה למחנה</Button></div>
    <form className="admin-filters panel" onSubmit={e=>{e.preventDefault();void load();}}><label>מתאריך ושעה (UTC)<input type="datetime-local" value={from} onChange={e=>setFrom(e.target.value)} required/></label><label>עד תאריך ושעה (UTC)<input type="datetime-local" value={to} onChange={e=>setTo(e.target.value)} required/></label><Button type="submit" disabled={loading}>{loading?'טוענים נתונים…':'רענון הנתונים'}</Button></form>
    {loading&&<p role="status">אוספים את נתוני השימוש והחשבונות…</p>}{error&&<p className="error panel" role="alert">{error}</p>}
    {data&&<><p className="admin-coverage">עודכן: {date(data.generatedAt)} · נתוני שימוש שהועלו ונשמרו בלבד. הסיכומים זהים לחישוב בסקריפט הגיליון.</p>
      <div className="admin-cards">{[['משתמשים',summaries.length],['מבחנים שהושלמו',summaries.reduce((s,p)=>s+p.completed,0)],['שאלות שנענו',summaries.reduce((s,p)=>s+p.answered,0)],['הסברים במטמון',data.explanationCache?.saved??0]].map(([label,value])=><div className="panel" key={label}><span>{label}</span><strong>{n(value)}</strong></div>)}</div>
      <label className="admin-search">חיפוש משתמש<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="שם, אימייל או מזהה משתמש"/></label>
      <nav className="admin-tabs" aria-label="מסכי ניהול">{Object.entries(tabs).map(([id,label])=><Button variant="text" key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</Button>)}</nav>
      <div className="admin-export"><Button variant="text" onClick={()=>downloadCsv(table.rows,table.columns,`admin-${tab}.csv`)}>הורדת התצוגה כ־CSV</Button></div>
      <Table rows={table.rows} columns={table.columns} label={tabs[tab]}/>
    </>}
  </section>;
}
