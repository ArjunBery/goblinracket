const $=id=>document.getElementById(id)
const columns=[['name','Item'],['cost','Craft cost'],['sale','AH price'],['profit','Profit'],['roi','ROI'],['sold','Est. sold 24h'],['score','Racket Score']]
const stars=new Set(saved('stars',[]))
let order=[['score',-1]],expanded=null,batch=1,historyData=null,historyToken=0
const fmt=n=>n.toLocaleString('en-US')
const missing='—'
function money(n,colored=true){
 if(n==null)return missing
 const v=Math.abs(Math.round(n)),g=Math.floor(v/10000),s=Math.floor(v/100)%100,c=v%100
 const piece=(value,unit)=>'<span class="'+(colored?unit:'')+'">'+fmt(value)+unit+'</span>'
 return (n<0?'−':'')+[g&&piece(g,'g'),s&&piece(s,'s'),(c||!v)?piece(c,'c'):''].filter(Boolean).join(' ')
}
function tint(v){return v==null?'':v>0?'up':v<0?'down':''}
function toggle(id){return $(id).getAttribute('aria-pressed')==='true'}
function num(v){return v==null?missing:fmt(v)}
function star(id){return '<button class="star" data-star="'+id+'" aria-label="Favorite recipe" aria-pressed="'+stars.has(id)+'">'+(stars.has(id)?'★':'☆')+'</button>'}
function stamp(){
 const mins=Math.max(0,Math.floor((Date.now()-state.time)/60000))
 $('stamp').dataset.age=mins>120?'old':mins>75?'late':'new'
 $('stamp').textContent=state.time?'● '+(mins<60?mins+'m':Math.floor(mins/60)+'h '+mins%60+'m')+' ago':state.loading?'Loading market…':'No snapshot'
 $('stamp').title=state.time?new Date(state.time).toLocaleString():''
}
function computeRow(r,n=1){
 return compute(r,state.prices,state.books,+$('fee').value,state.check?.pending.includes(r.id),n)
}
function row(e){
 const p=e.p,trend=p.trend
 const im=catalog.icons[e.r.item]
 const icon=im?'https://render.worldofwarcraft.com/forever-us/icons/56/'+im:'../assets/trade_alchemy.jpg'
 const title=e.why.parts?'Profit, demand, ROI, supply and stability. Expand for details.':e.why.reason||'Missing price or market history'
 const values=[
 '<div class="cell">'+star(e.id)+'<button class="item" aria-expanded="'+(expanded===e.id)+'"><img alt="" loading="lazy" src="'+icon+'">'+e.name+'</button></div>',
 e.blocked?'Review':(e.estimate&&e.cost!=null?'≈ ':'')+money(e.cost),
 money(e.sale)+(trend==null?'':'<span title="Change over 3 hours" class="trend '+tint(trend)+'">'+(trend>0?'+':'')+trend.toFixed(1)+'%</span>'),
 '<b class="'+tint(e.profit)+'">'+money(e.profit,false)+'</b>',
 '<span class="'+tint(e.roi)+'">'+(e.roi==null?missing:e.roi.toFixed(1)+'%')+'</span>',num(e.sold),
 '<span title="'+title+'" class="score '+(e.score==null?'':e.score>=75?'good':e.score<40?'bad':'')+'">'+num(e.score)+'</span>']
 return '<tr class="recipe '+(expanded===e.id?'selected':'')+'" data-id="'+e.id+'">'+values.map((v,i)=>'<td data-label="'+columns[i][1]+'">'+v+'</td>').join('')+'</tr>'+
 (expanded===e.id?'<tr><td colspan="7" class="detail" id="detail">'+details(e)+'</td></tr>':'')
}
function chart(series){
 const nums=series.filter(Number.isFinite)
 if(nums.length<2)return 'Insufficient history'
 const lo=Math.min(...nums),hi=Math.max(...nums)
 const pts=series.map((v,i)=>v==null?'|':(i*320/(series.length-1))+','+(hi===lo?32:60-56*(v-lo)/(hi-lo))).join(' ')
 return '<svg class="chart" viewBox="0 0 320 64" preserveAspectRatio="none" aria-hidden="true">'+pts.split('|').map(s=>'<polyline points="'+s+'"/>').join('')+'</svg>Low '+money(lo)+' · High '+money(hi)
}
function details(e){
 const r=e.r,p=e.p,x=computeRow(r,batch),w=e.why
 const cap=e.profit>0&&e.sold&&p.recent?Math.min(Math.ceil(e.sold*.02/r.qty),Math.ceil(p.recent*.1/r.qty)):0
 const history=historyData?.series
 return '<div class="details"><section><h3>'+r.name+'</h3><p>'+r.cat+' · Skill '+(r.skill||'unknown')+(r.source?' · '+r.source:'')+' · Makes '+r.qty+'</p>'+
 (e.blocked?'<p class="bad">Recipe change detected. Pricing paused pending verification.</p>':'')+
 '<label class="batch">Crafts <input id="batch" type="number" min="1" max="9999" value="'+batch+'"> → '+fmt(batch*r.qty)+(batch*r.qty===1?' unit':' units')+'</label>'+
 x.parts.map(t=>'<div class="mat"><span>'+fmt(t.n)+' × '+catalog.names[t.id]+'</span><small>'+t.method+' · '+money(t.total==null?null:t.total/t.n)+' each</small><span>'+money(t.total)+'</span></div>').join('')+
 '<p>Materials <b>'+money(x.cost)+'</b> · Revenue '+money(x.gross)+' · Fee '+money(x.fee)+'</p><h3>Net profit &nbsp; '+money(x.profit)+'</h3>'+
 (x.estimate?'<p>≈ Uses the cheapest ask until matching stack prices are available. Actual cost may be higher.</p>':'')+
 '<small>'+(r.patch?'Blizzard hotfix checked · ':'')+'Recipe #'+r.id+' · <a target="_blank" rel="noopener" href="https://www.wowhead.com/forever/item='+r.item+'">View item ↗</a></small></section>'+
 '<section><h3>Market activity</h3><p>'+num(p.listed)+' listed · '+num(p.recent)+' est. sold in 3h · '+num(e.sold)+' in 24h</p>'+
 (cap?'<p>Trial batch up to '+cap+' craft'+(cap===1?'':'s')+' based on recent demand. Check supply before buying.</p>':'')+
 '<p><b>Racket Score &nbsp; '+num(e.score)+'</b></p>'+
 (w.parts?'<p>'+w.parts.map((v,i)=>['Profit','Sales','ROI','Supply','Stability'][i]+' '+v.toFixed(1)).join(' · ')+'</p>'+(w.risks.length?'<p>Risk discounts · '+w.risks.join(', ')+'</p>':''):'<p>'+(w.reason||'Missing price or incomplete market history.')+'</p>')+
 '<small>7-day hourly asking prices</small>'+(history?chart(history.ask):historyData===false?'History unavailable':'Loading…')+
 (history?'<small>Estimated daily sales · Last 7 full UTC days</small><p>'+daily(historyData.daily)+'</p>':'')+'</section></div>'
}
function daily(d){
 if(!d?.rows)return missing
 return d.rows.filter(r=>r[d.f.indexOf('d')]<Math.floor(state.time/86400000)*86400000).slice(-7).map(r=>'<span title="'+new Date(r[d.f.indexOf('d')]).toISOString().slice(0,10)+'">'+(r[d.f.indexOf('hours')]===24?num(r[d.f.indexOf('vol')]):missing)+'</span>').join(' · ')||missing
}
async function inspect(r){
 const token=++historyToken
 historyData=null
 deepen(r)
 if(!r||!state.time){historyData=false;return}
 try{
  const data=await json('m/'+state.key+'/item/'+r.item+'?hours=168')
  if(token===historyToken)historyData=data.series?data:false
 }catch{if(token===historyToken)historyData=false}
 if(token===historyToken)refresh()
}
let lastTime=0
function refresh(){
 stamp()
 if(expanded&&lastTime!==state.time)inspect(catalog.recipes.find(r=>r.id===expanded))
 lastTime=state.time
 const text=$('find').value.trim().toLowerCase(),category=$('category').value
 const list=catalog.recipes.filter(r=>(!category||category===r.cat)&&(!toggle('stars')||stars.has(r.id))&&
 (!$('skill').value||(r.skill&&r.skill<=+$('skill').value))&&
 (!text||r.name.toLowerCase().includes(text)||r.r.some(([i])=>catalog.names[i].toLowerCase().includes(text))))
 .map(r=>computeRow(r)).filter(e=>(!toggle('profit')||e.profit>0)&&(!$('budget').value||(e.cost!=null&&e.cost<=+$('budget').value*10000)))
 list.sort((a,b)=>{
  for(const [key,dir] of order){
   const x=a[key],y=b[key]
   if(x===y)continue
   if(x==null)return 1
   if(y==null)return -1
   return dir*(typeof x==='string'?x.localeCompare(y):x-y)
  }
  return a.name.localeCompare(b.name)
 })
 $('heads').innerHTML=columns.map(([k,name])=>{
  const idx=order.findIndex(o=>o[0]===k)
  return '<th class="'+(idx>=0?'active':'')+'"><button title="Click to sort. Shift-click to break ties." data-key="'+k+'">'+name+(idx<0?'':(order[idx][1]===1?' ↑':' ↓')+(order.length>1?idx+1:''))+'</button></th>'
 }).join('')
 $('count').textContent=list.length+' of '+catalog.recipes.length+' recipes · '+list.filter(e=>e.profit>0).length+' profitable'
 $('note').textContent='≈ Estimated cost · AH each · 3h trend · '+$('fee').value+'% cut'
 const msg=[state.message,state.time&&Date.now()-state.time>2*hour?'Prices are over 2 hours old. Verify in game.':'',state.auditError?'Using reviewed recipes. Feed check unavailable.':'',state.check?.pending.length?state.check.pending.length+' recipe changes awaiting review.':'',state.check?.added?state.check.added+' new recipes awaiting review.':''].filter(Boolean)
 $('warn').hidden=!msg.length;$('warn').textContent=msg.join(' ')
 const focused=document.activeElement?.id==='batch'
 $('body').innerHTML=list.map(row).join('')
 if(focused)$('batch')?.focus({preventScroll:true})
 $('empty').hidden=!!list.length
}
$('body').addEventListener('error',e=>{if(e.target.tagName==='IMG'&&!e.target.src.endsWith('trade_alchemy.jpg'))e.target.src='../assets/trade_alchemy.jpg'},true)
$('body').onclick=e=>{
 const tr=e.target.closest('.recipe')
 if(!tr)return
 const id=Number(tr.dataset.id)
 if(e.target.closest('.star')){
  if(!stars.delete(id))stars.add(id)
  save('stars',[...stars])
 }else{
  expanded=expanded===id?null:id;batch=1
  inspect(catalog.recipes.find(r=>r.id===expanded))
 }
 refresh()
 if(expanded===id)$('detail')?.scrollIntoView({block:'nearest'})
}
$('body').onchange=e=>{
 if(e.target.id==='batch'){
  batch=Math.max(1,Math.min(9999,Math.floor(+e.target.value||1)))
  $('detail').innerHTML=details(computeRow(catalog.recipes.find(r=>r.id===expanded)))
 }
}
$('heads').onclick=e=>{
 const k=e.target.dataset.key
 if(!k)return
 const i=order.findIndex(x=>x[0]===k)
 if(i===0&&e.shiftKey)order.length=1
 else if(i===0||i===1&&e.shiftKey)order[i][1]*=-1
 else order=[...(e.shiftKey?[order[0]]:[]),[k,k==='name'?1:-1]]
 filter()
}
function filter(){
 expanded=null;inspect();refresh();document.querySelector('.tableBox').scrollTop=0
}
for(const category of [...new Set(catalog.recipes.map(r=>r.cat))].sort())$('category').add(new Option(category,category))
for(const h of houses)$('market').add(new Option(h.label,h.key))
$('market').value=saved('market','us-2-113')||'us-2-113'
function changeMarket(){
 expanded=null;inspect()
 const h=houses.find(h=>h.key===$('market').value)||houses[0]
 $('fee').value=saved('cut:'+h.key,h.fee);switchMarket(h.key)
}
$('market').onchange=changeMarket
$('find').value=new URLSearchParams(location.search).get('q')||''
for(const key of ['find','category','skill','budget'])$(key).oninput=filter
$('fee').onchange=()=>{save('cut:'+state.key,$('fee').value);refresh()}
for(const id of ['stars','profit'])$(id).onclick=()=>{$(id).setAttribute('aria-pressed',!toggle(id));filter()}
$('advanced').onclick=()=>{
 $('more').hidden=!$('more').hidden
 $('advanced').textContent=$('more').hidden?'Filters +':'Filters −'
 $('advanced').setAttribute('aria-expanded',!$('more').hidden)
}
$('reset').onclick=$('clear').onclick=()=>{
 for(const key of ['find','category','skill','budget'])$(key).value=''
 for(const id of ['stars','profit'])$(id).setAttribute('aria-pressed',false)
 filter()
}
const modal=document.querySelector('dialog')
$('close').onclick=()=>modal.close()
$('explain').onclick=()=>{
 $('help').innerHTML='<h2>Racket Score</h2><p>Up to 30 points for net profit per craft, 30 for estimated sales, 20 for ROI, 15 for low supply relative to demand and 5 for price stability. Higher is better.</p><p>Demand blends 24h volume with the last 3 hours. Each flagged risk reduces the score by 20%. No sales caps it at 20. Unprofitable crafts score zero. A dash means insufficient data.</p><p>Profit uses current asks, normal output and the chosen AH cut. It assumes everything sells. Deposits, cooldowns, specializations and extra procs are excluded. Sales are inferred from listings and may include cancellations.</p><p>Click a column to sort. Shift-click another to break ties.</p>'
 modal.showModal()
}
$('sources').onclick=()=>{
 $('help').innerHTML='<h2>Recipe checks</h2><p>181 Alchemy recipes from the <a href="https://auctionhouse.tk.gg/data/">Battle.net-derived feed</a> reviewed December 20, 2026. Season of Discovery excluded. Changes require review before pricing.</p><p>26 material changes matched <a href="https://worldofwarcraft.blizzard.com/en-us/news/24315281/wow-forever-hotfixes-december-18-2026">Blizzard hotfixes</a> and <a href="https://www.method.gg/wow-forever/all-alchemy-recipes-and-best-alchemy-consumables-in-wow-forever">Method</a>. Remaining ingredients matched <a href="https://guildloot.de/en/beruf/forever/alchemy/">GuildLoot</a>. Skill and source information is partial. Skill filters exclude unknown levels.</p><p>Unit vial prices assume packs of five. Costs use lowest asks until the expanded view can check stack depth. Estimated sales require complete periods. * RP market assignments are inferred by the provider.</p>'
 modal.showModal()
}
document.onkeydown=e=>{if(!modal.open&&e.key==='/'&&!e.target.matches('input')){e.preventDefault();$('find').focus()}}
changeMarket();checkRecipes();setInterval(stamp,60000)
