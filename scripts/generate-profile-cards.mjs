import fs from 'node:fs';
const username = 'Avinash-yadav103';
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const languageColors = {
  JavaScript:'#f1e05a', TypeScript:'#3178c6', HTML:'#e34c26', CSS:'#563d7c',
  Python:'#3572a5', 'Jupyter Notebook':'#da5b0b', 'C++':'#f34b7d',
  C:'#555555', Java:'#b07219', Go:'#00add8', Rust:'#dea584', Shell:'#89e051',
  PHP:'#4f5d95', Dart:'#00b4ab', 'Other / unspecified':'#6e7681'
};
export function render(data) {
  const langs=Object.entries(data.languages).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,7);
  const other=data.total-langs.reduce((sum,[,n])=>sum+n,0);
  const rows=[...langs,...(other>0?[['Other / unspecified',other]]:[])];
  const color=label=>languageColors[label]||'#8b949e';
  const panel=(x,w)=>`<rect x="${x}" y="1" width="${w}" height="204" rx="8" fill="#161b22" stroke="#30363d"/>`;
  const tx=(x,y,s,size=15,fill='#c9d1d9',attr='')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${attr}>${esc(s)}</text>`;
  const icons=[
    '<path d="M3 2h11v11H4a2 2 0 0 1-2-2V3a1 1 0 0 1 1-1Zm1 9h10M5 4v5"/>',
    '<path d="m8 1 2.1 4.6 5 .6-3.7 3.4 1 4.9L8 12l-4.4 2.5.9-4.9L.8 6.2l5-.6Z"/>',
    '<path d="m5 4-4 4 4 4m6-8 4 4-4 4m-2-10-2 12"/>'
  ];
  let offset=444;
  const segments=rows.map(([label,n],i)=>{const end=i===rows.length-1?868:offset+424*n/Math.max(data.total,1);const out=`<rect x="${offset}" y="60" width="${Math.max(0,end-offset)}" height="10" fill="${color(label)}"/>`;offset=end;return out;}).join('');
  const labels=rows.map(([label,n],i)=>{const x=444+Math.floor(i/4)*218,y=96+(i%4)*23;return `<circle cx="${x+5}" cy="${y-4}" r="5" fill="${color(label)}"/>`+tx(x+17,y,label,12)+tx(x+207,y,(100*n/Math.max(data.total,1)).toFixed(1)+'%',12,'#8b949e','text-anchor="end"');}).join('');
  const metrics=[['Public repositories',data.total],['Repos with stars',data.starred],['Python repositories',data.languages.Python||0]];
  const overview=`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="206" viewBox="0 0 900 206" role="img" aria-label="GitHub public repository stats and primary languages"><title>GitHub stats and languages</title><defs><clipPath id="langBar"><rect x="444" y="60" width="424" height="10" rx="5"/></clipPath></defs>${panel(1,405)}${panel(418,481)}<g font-family="Arial,Helvetica,sans-serif">${tx(24,33,'GitHub stats',20,'#e6edf3','font-weight="600"')}${tx(440,33,'Top languages',20,'#e6edf3','font-weight="600"')}${metrics.map(([label,n],i)=>{const y=72+i*37;return `<g transform="translate(25 ${y-13})" stroke="#c6a0e4" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" fill="none">${icons[i]}</g>`+tx(50,y,label,15)+tx(380,y,n,16,'#e6edf3','font-weight="600" text-anchor="end"');}).join('')}${tx(24,185,'Public repositories only',11,'#8b949e')}<g clip-path="url(#langBar)">${segments}</g>${labels}${tx(444,191,'Share of repositories by primary language',11,'#8b949e')}</g></svg>\n`;
  return {overview};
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
  const {overview}=render(data);
  fs.mkdirSync('assets',{recursive:true});
  fs.writeFileSync('assets/github-overview.svg',overview);
}
