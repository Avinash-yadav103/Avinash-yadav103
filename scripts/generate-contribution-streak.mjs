import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const user = 'Avinash-yadav103';
const dayMs = 86400000;
const iso = d => new Date(d).toISOString().slice(0,10);
const attr = (tag,key) => tag.match(new RegExp('(?:^|\\s)'+key+'="([^"]*)"'))?.[1];
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const headers = {'User-Agent':'public-profile-streak',Accept:'application/vnd.github+json'};
async function graph(query, variables) {
  if (!process.env.GITHUB_TOKEN) throw Error('No GraphQL token');
  const r=await fetch('https://api.github.com/graphql',{method:'POST',headers:{...headers,'Content-Type':'application/json',Authorization:'Bearer '+process.env.GITHUB_TOKEN},body:JSON.stringify({query,variables}),signal:AbortSignal.timeout(30000)});
  if(!r.ok) throw Error('GraphQL HTTP '+r.status);
  const j=await r.json();if(j.errors?.length||!j.data?.user)throw Error('GraphQL could not access contribution calendar');
  return j.data.user;
}
async function getStart() {
  const r=await fetch('https://api.github.com/users/'+user,{headers,signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error('Account request HTTP '+r.status);
  const j=await r.json();if(!j.created_at)throw Error('Missing account creation date');
  return iso(j.created_at);
}
export function parseCalendar(html) {
  const tips=new Map();
  for(const m of html.matchAll(/<tool-tip\b([^>]*)>([\s\S]*?)<\/tool-tip>/gi)){
    const id=attr(m[1],'for');if(!id)continue;
    const content=m[2].replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').trim();
    const count=content.match(/([\d,]+)\s+contributions?\b/i);
    if(count)tips.set(id,Number(count[1].replaceAll(',','')));
    else if(/\bno contributions?\b/i.test(content))tips.set(id,0);
  }
  const result=new Map();
  for(const m of html.matchAll(/<(?:td|rect)\b[^>]*>/gi)){
    const date=attr(m[0],'data-date');if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const direct=attr(m[0],'data-count');
    const n=direct!==undefined?Number(direct):tips.get(attr(m[0],'id'));
    if(Number.isInteger(n)&&n>=0)result.set(date,n);
    else if(attr(m[0],'data-level')==='0')result.set(date,0);
  }
  return result;
}
async function publicCalendar(year, end) {
  const url='https://github.com/users/'+user+'/contributions?from='+year+'-01-01&to='+end;
  const r=await fetch(url,{headers:{'User-Agent':'public-profile-streak',Accept:'text/html','Accept-Language':'en-US'},signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error('Public calendar HTTP '+r.status);
  return parseCalendar(await r.text());
}
function validate(map,start,end){
  for(let t=Date.parse(start);t<=Date.parse(end);t+=dayMs) {
    if(!map.has(iso(t)))throw Error('Missing contribution day '+iso(t));
  }
}
export function calculate(map,start,today) {
  const yesterday=iso(Date.parse(today)-dayMs);
  validate(map,start,yesterday);
  const last=map.has(today)?today:yesterday;
  let total=0,longest=0,run=0,runStart=null,bestStart=null,bestEnd=null,activeDays=0;
  for(let t=Date.parse(start);t<=Date.parse(last);t+=dayMs){
    const d=iso(t), n=map.get(d);
    if(!Number.isInteger(n)||n<0)throw Error('Invalid day count '+d);
    total+=n;
    if(n>0){activeDays++;if(run===0)runStart=d;run++;if(run>longest){longest=run;bestStart=runStart;bestEnd=d;}}
    else {run=0;runStart=null;}
  }
  let t=Date.parse((map.get(today)||0)>0?today:yesterday),current=0,currentEnd=null,currentStart=null;
  while(t>=Date.parse(start)&&(map.get(iso(t))||0)>0){
    if(!currentEnd)currentEnd=iso(t);currentStart=iso(t);current++;t-=dayMs;
  }
  return {total,longest,current,activeDays,bestStart,bestEnd,currentStart,currentEnd,start,last};
}
function fmtDate(date){
  return new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
}
export function render(stats){
  const {current,longest,total,activeDays,bestStart,bestEnd,currentStart,currentEnd,start,last}=stats;
  const range=(a,b)=>a?fmtDate(a)+' – '+fmtDate(b):'No active streak';
  const cells=[
    ['TOTAL CONTRIBUTIONS',total.toLocaleString('en-US'),'Across calendar history','#8DA8FF'],
    ['CURRENT STREAK',current+' days',range(currentStart,currentEnd),'#5EEAD4'],
    ['LONGEST STREAK',longest+' days',range(bestStart,bestEnd),'#F4C66B']
  ];
  return '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="210" viewBox="0 0 900 210" role="img" aria-label="'+esc('GitHub contributions — '+total+' total, '+current+' day current streak, '+longest+' day longest streak')+'"><title>GitHub contribution streaks</title><rect x="1" y="1" width="898" height="208" rx="17" fill="#111C31" stroke="#35465F"/><g font-family="Arial,Helvetica,sans-serif"><text x="30" y="32" fill="#5EEAD4" font-size="15" font-weight="700" letter-spacing="2">CONTRIBUTION STREAKS</text>'+cells.map(([label,value,detail,color],i)=>{const x=28+i*284;return '<g transform="translate('+x+' 47)"><rect width="276" height="119" rx="11" fill="#182A43"/><text x="138" y="26" text-anchor="middle" fill="#B7C7DF" font-size="12" font-weight="700">'+esc(label)+'</text><text x="138" y="68" text-anchor="middle" fill="'+color+'" font-size="34" font-weight="700">'+esc(value)+'</text><text x="138" y="93" text-anchor="middle" fill="#BACAE0" font-size="12">'+esc(detail)+'</text></g>'}).join('')+'<text x="30" y="192" fill="#9EADC5" font-size="12">'+esc('Publicly visible GitHub calendar · '+activeDays+' active days · '+fmtDate(start)+' to '+fmtDate(last))+'</text></g></svg>\n';
}
async function load(){
  const start=await getStart(),today=iso(Date.now()),days=new Map();
  for(let year=Number(start.slice(0,4));year<=Number(today.slice(0,4));year++){
    const from=year===Number(start.slice(0,4))?start:year+'-01-01';
    const end=year===Number(today.slice(0,4))?today:year+'-12-31';
    const requiredEnd=end===today?iso(Date.parse(today)-dayMs):end;
    let map;
    try{
      const u=await graph('query($user:String!,$from:DateTime!,$to:DateTime!){user(login:$user){contributionsCollection(from:$from,to:$to){contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}',{user,from:from+'T00:00:00Z',to:end+'T23:59:59Z'});
      map=new Map(u.contributionsCollection.contributionCalendar.weeks.flatMap(w=>w.contributionDays).map(d=>[d.date,d.contributionCount]));
      validate(map,from,requiredEnd);
    }catch(e){
      console.warn('GraphQL unavailable for '+year+'; using public calendar: '+e.message);
      map=await publicCalendar(year,end);
      validate(map,from,requiredEnd);
    }
    for(const [date,count] of map)if(date>=from&&date<=end)days.set(date,count);
  }
  const stats=calculate(days,start,today);
  fs.mkdirSync('assets',{recursive:true});
  fs.writeFileSync('assets/contribution-streak.svg',render(stats));
  console.log(JSON.stringify(stats));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await load();
