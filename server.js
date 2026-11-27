const http = require('http');
const fs = require('fs');
const path = require('path');

const DATA = path.join(__dirname, 'plans.json');
function load(){ try{ return JSON.parse(fs.readFileSync(DATA,'utf8')); }catch{ return []; } }
function save(p){ fs.writeFileSync(DATA, JSON.stringify(p,null,2)); }

const RECIPES = [
 {name:'Jollof Remix', needs:['rice','tomato','pepper'], time:35, vibe:'party'},
 {name:'Leftover Fried Rice', needs:['rice','egg','carrot'], time:20, vibe:'quick'},
 {name:'Yam and Egg Sauce', needs:['yam','egg','tomato'], time:25, vibe:'classic'},
 {name:'Beans Porridge Remix', needs:['beans','plantain','pepper'], time:40, vibe:'hearty'},
 {name:'Chicken Pepper Soup', needs:['chicken','pepper','onion'], time:30, vibe:'spicy'},
 {name:'Garri and Groundnut Special', needs:['garri','groundnut','sugar'], time:5, vibe:'no-cook'},
 {name:'Indomie Upgrade', needs:['noodles','egg','sardine'], time:12, vibe:'student'},
 {name:'Plantain Frittata', needs:['plantain','egg','onion'], time:18, vibe:'brunch'},
 {name:'Okra Soup Rescue', needs:['okra','fish','pepper'], time:28, vibe:'traditional'},
 {name:'Bread Pizza', needs:['bread','tomato','cheese'], time:15, vibe:'weird'},
 {name:'Rice and Beans Combo', needs:['rice','beans','onion'], time:45, vibe:'filling'},
 {name:'Catfish Pepper Soup', needs:['fish','pepper','onion'], time:32, vibe:'spicy'},
];

function planMeals(items, days){
  const have = items.map(s=>s.toLowerCase().trim()).filter(Boolean);
  const scored = RECIPES.map(r=>{
    const hit = r.needs.filter(n=>have.some(h=>h.includes(n)||n.includes(h))).length;
    return {...r, score: hit, missing: r.needs.filter(n=>!have.some(h=>h.includes(n)||n.includes(h)))};
  }).sort((a,b)=>b.score-a.score);
  const plan=[]; const used=new Set();
  for(let d=0; d<days; d++){
    const pick = scored.find(r=>!used.has(r.name)) || scored[d % scored.length];
    used.add(pick.name);
    plan.push({day:d+1, meal:pick.name, time:pick.time, vibe:pick.vibe, missing:pick.missing});
  }
  const shop = [...new Set(plan.flatMap(p=>p.missing))];
  return {plan, shop};
}

const HTML = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>LeftoverChef Agent</title>
<style>
body{font-family:system-ui;background:#0b0b10;color:#fff;margin:0;padding:24px}
h1{font-size:34px} .red{color:#e61428}
.card{background:#16161f;border:1px solid #2a2a38;border-radius:16px;padding:20px;max-width:720px;margin:16px auto}
textarea,input,select{width:100%;padding:12px;border-radius:10px;border:1px solid #333;background:#0f0f16;color:#fff;margin:6px 0 14px}
button{background:#e61428;color:#fff;border:0;padding:14px 22px;border-radius:12px;font-weight:700;cursor:pointer}
.meal{border-top:1px solid #2a2a38;padding:10px 0}
small{color:#9a9aa8}
</style></head><body>
<div class="card">
<h1>Leftover<span class="red">Chef</span> Agent</h1>
<p>Tell me what is left in your kitchen. I will plan your meals and save the plan.</p>
<label>Your leftovers (comma separated)</label>
<textarea id="items" rows="3" placeholder="rice, egg, tomato, plantain, pepper"></textarea>
<label>How many days?</label>
<select id="days"><option>3</option><option selected>5</option><option>7</option></select>
<button onclick="go()">Plan my meals</button>
<div id="out"></div>
</div>
<script>
async function go(){
 const items=document.getElementById('items').value.split(',');
 const days=+document.getElementById('days').value;
 const r=await fetch('/plan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items,days})});
 const j=await r.json();
 document.getElementById('out').innerHTML='<h3>Your plan</h3>'+j.plan.map(p=>'<div class="meal"><b>Day '+p.day+': '+p.meal+'</b> <small>'+p.time+' min, '+p.vibe+(p.missing.length?', buy: '+p.missing.join(', '):', nothing to buy')+'</small></div>').join('')+(j.shop.length?'<p><b>Shopping list:</b> '+j.shop.join(', ')+'</p>':'<p>Nothing to buy. Kitchen cleared.</p>')+'<p><small>Plan saved on this Sprite. Total plans saved: '+j.total+'</small></p>';
}
</script></body></html>`;

const server = http.createServer(async (req,res)=>{
  if(req.url==='/' && req.method==='GET'){ res.writeHead(200,{'Content-Type':'text/html'}); return res.end(HTML); }
  if(req.url==='/health'){ res.writeHead(200,{'Content-Type':'application/json'}); return res.end(JSON.stringify({ok:true,agent:'LeftoverChef'})); }
  if(req.url==='/plan' && req.method==='POST'){
    let body=''; req.on('data',c=>body+=c); req.on('end', async ()=>{
      try{
        const {items=[],days=5}=JSON.parse(body||'{}');
        const result=planMeals(items, Math.min(7,Math.max(1,days)));
        const plans=load(); plans.push({at:new Date().toISOString(), items, ...result}); save(plans);
        // GitHub connector: if a token is configured on the Sprite, back up plans to a gist-like repo file
        let backedUp=false;
        if(process.env.GITHUB_TOKEN && process.env.GITHUB_REPO){
          try{
            const [owner,repo]=process.env.GITHUB_REPO.split('/');
            const content=Buffer.from(JSON.stringify(plans,null,2)).toString('base64');
            let sha;
            const get=await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/leftoverchef-plans.json`,{headers:{Authorization:`Bearer ${process.env.GITHUB_TOKEN}`,'User-Agent':'LeftoverChef'}});
            if(get.ok){ sha=(await get.json()).sha; }
            const put=await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/leftoverchef-plans.json`,{method:'PUT',headers:{Authorization:`Bearer ${process.env.GITHUB_TOKEN}`,'User-Agent':'LeftoverChef','Content-Type':'application/json'},body:JSON.stringify({message:'LeftoverChef plan backup',content,sha})});
            backedUp=put.ok;
          }catch(e){ backedUp=false; }
        }
        res.writeHead(200,{'Content-Type':'application/json'});
        res.end(JSON.stringify({...result,total:plans.length,backedUp}));
      }catch(e){ res.writeHead(400,{'Content-Type':'application/json'}); res.end(JSON.stringify({error:String(e)})); }
    });
    return;
  }
  res.writeHead(404); res.end('not found');
});
const PORT=process.env.PORT||8080;
server.listen(PORT,()=>console.log('LeftoverChef on',PORT));
