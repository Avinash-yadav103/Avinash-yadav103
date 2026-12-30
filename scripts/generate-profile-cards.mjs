import fs from 'node:fs';
const username = 'Avinash-yadav103';
const colors = ['#F1E05A','#3572A5','#3178C6','#E34C26','#DA5B0B','#563D7C','#F34B7D','#00ADD8','#94A3B8'];
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const text = (x,y,s,size=15,fill='#E2D2EC',extra='') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;
const svg = (w,h,title,body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#21192F"/><stop offset="1" stop-color="#171321"/></linearGradient></defs><rect x="1" y="1" width="${w-2}" height="${h-2}" rx="17" fill="url(#bg)" stroke="#5D436C"/><g font-family="Arial,Helvetica,sans-serif">${body}</g></svg>\n`;
export function render(data) {
  const langs = Object.entries(data.languages).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
  const top = langs.slice(0,8);
  const other = data.total - top.reduce((sum,[,n])=>sum+n,0);
  const rows = [...top,...(other>0?[['Other / unspecified',other]]:[])];
  const metrics = [['PUBLIC REPOSITORIES',data.total],['STARRED REPOSITORIES',data.starred],['PYTHON REPOSITORIES',data.languages.Python||0]];
  const overview = svg(900,300,'GitHub public repository statistics',
    text(30,36,'GITHUB OVERVIEW',15,'#F7A8CB','font-weight="700" letter-spacing="2"')+
    metrics.map(([label,num],i)=>{const y=72+i*72;return `<rect x="28" y="${y}" width="315" height="63" rx="10" fill="#302343"/>`+text(44,y+20,label,12,'#D6C1E8','font-weight="700"')+text(44,y+49,num,29,'#F8FAFC','font-weight="700"')}).join('')+
    text(376,36,'PRIMARY LANGUAGES',15,'#F7A8CB','font-weight="700" letter-spacing="2"')+
    rows.map(([label,n],i)=>{const y=64+i*23;return text(376,y+10,label,13,'#E9DDF1')+`<rect x="565" y="${y}" width="270" height="10" rx="5" fill="#473556"/><rect x="565" y="${y}" width="${Math.round(270*n/Math.max(data.total,1))}" height="10" rx="5" fill="${colors[i]}"/>`+text(869,y+10,n,13,'#E9DDF1','text-anchor="end"')}).join('')+
    text(376,285,'Counts by repository primary language, not code volume.',11,'#C7B4D1')
  );
  const thresholds=[['REPOSITORIES',data.total,50,'Builder'],['STARRED REPOS',data.starred,20,'Community'],['PYTHON REPOS',data.languages.Python||0,10,'Python'],['LANGUAGE GROUPS',langs.length,5,'Versatility']];
  const cups = thresholds.map(([label,n,goal,name],i)=>{
    const x=19+i*220,earned=n>=goal,color=earned?['#F6CA9C','#EAA9D3','#BFA7F9','#CFB1F9'][i]:'#A591B0';
    return `<g transform="translate(${x} 50)"><rect width="202" height="170" rx="12" fill="#302343"/><circle cx="101" cy="43" r="29" fill="${color}" opacity=".12"/><g transform="translate(101 43)" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M-12 -14H12V-2C12 5 7 10 0 10S-12 5 -12 -2Z" fill="${color}" fill-opacity=".2"/><path d="M-12 -10H-21V-5Q-21 4 -12 4M12 -10H21V-5Q21 4 12 4M0 10V19M-9 19H9"/></g>`+text(101,91,name,19,'#F1F5F9','font-weight="700" text-anchor="middle"')+text(101,116,label,11,'#D9C4E8','text-anchor="middle" letter-spacing=".5"')+text(101,143,n+' / '+goal,20,color,'font-weight="700" text-anchor="middle"')+text(101,160,earned?'MILESTONE MET':'IN PROGRESS',10,color,'text-anchor="middle"')+'</g>';
  }).join('');
  const trophy = svg(900,252,'Custom repository milestones, not official GitHub achievements',text(30,31,'REPOSITORY MILESTONES',15,'#F7A8CB','letter-spacing="2" font-weight="700"')+cups+text(30,240,'Custom goals derived from public repository data; not official GitHub badges.',11,'#C7B4D1'));
  return {overview,trophy};
}
async function fetchPublic() {
  const all=[];
  for(let page=1;;page++){
    const response=await fetch(`https://api.github.com/users/${username}/repos?type=owner&per_page=100&page=${page}`,{headers:{Accept:'application/vnd.github+json','User-Agent':'public-profile-cards',...(process.env.GITHUB_TOKEN?{Authorization:`Bearer ${process.env.GITHUB_TOKEN}`}:{})}});
    if(!response.ok)throw new Error('GitHub API '+response.status);
    const batch=await response.json();if(!Array.isArray(batch))throw new Error('Unexpected response');
    all.push(...batch);if(batch.length<100)break;
  }
  const repos=all.filter(r=>!r.private && r.owner?.login.toLowerCase()===username.toLowerCase());
  if(!repos.length)throw new Error('No public repositories returned; retaining previous cards');
  const languages={}; for(const r of repos){if(r.language)languages[r.language]=(languages[r.language]||0)+1;}
  return {total:repos.length,starred:repos.filter(r=>r.stargazers_count>0).length,languages};
}
if(process.argv[1] && import.meta.url.endsWith('/'+process.argv[1].split('/').pop())){
  const data=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):await fetchPublic();
  const {overview,trophy}=render(data);
  fs.mkdirSync('assets',{recursive:true});
  fs.writeFileSync('assets/github-overview.svg',overview);
  fs.writeFileSync('assets/repository-milestones.svg',trophy);
}
