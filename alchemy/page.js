const $=id=>document.getElementById(id)
const columns=[['name','Item'],['cost','Craft cost'],['sale','AH price'],['profit','Profit'],['roi','ROI'],['sold','Est. sold 24h'],['score','Racket Score']]
const stars=new Set(saved('stars',[]))
let order=[['score',-1]],expanded=null,batch=1,historyToken=0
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
function scoreBadge(score){
 const tone=score==null?'':score>=75?'good':score<40?'bad':''
 return `<button class="score ${tone}" data-info aria-haspopup="dialog" aria-label="Racket Score ${num(score)}. Racket Score Explained" title="Racket Score Explained">${num(score)}</button>`
}
function row(e){
 const p=e.p,trend=p.trend
 const im=catalog.icons[e.r.item]
 const icon=im?'https://render.worldofwarcraft.com/forever-us/icons/56/'+im:'../assets/trade_alchemy.jpg'
 const values=[
 '<div class="cell">'+star(e.id)+'<button class="item" aria-expanded="'+(expanded===e.id)+'"><img alt="" loading="lazy" src="'+icon+'">'+e.name+'</button></div>',
 e.blocked?'Review':(e.estimate&&e.cost!=null?'≈ ':'')+money(e.cost),
 money(e.sale)+(trend==null?'':'<span title="Change over 3 hours" class="trend '+tint(trend)+'">'+(trend>0?'+':'')+trend.toFixed(1)+'%</span>'),
 '<b class="'+tint(e.profit)+'">'+money(e.profit,false)+'</b>',
 '<span class="'+tint(e.roi)+'">'+(e.roi==null?missing:e.roi.toFixed(1)+'%')+'</span>',num(e.sold),
 scoreBadge(e.score)]
 return '<tr class="recipe '+(expanded===e.id?'selected':'')+'" data-id="'+e.id+'">'+values.map((v,i)=>'<td data-label="'+columns[i][1]+'">'+v+'</td>').join('')+'</tr>'+
 (expanded===e.id?'<tr><td colspan="7" class="detail" id="detail">'+details(e)+'</td></tr>':'')
}
function details(e){
 const r=e.r,x=computeRow(r,batch),p=e.p
 const cap=e.profit>0&&e.sold&&p.recent?Math.min(Math.ceil(e.sold*.02/r.qty),Math.ceil(p.recent*.1/r.qty)):0
 return `<div class="details"><section class="craft"><h3>${r.name}</h3>
 <p>${r.cat} · Skill ${r.skill||'unknown'} · Makes ${r.qty}</p>
 ${e.blocked?'<p class="bad">Recipe under review · pricing paused</p>':''}
 <div class="batch">Crafts <div class="step"><button data-step="-1" aria-label="Decrease crafts">−</button><input aria-label="Crafts" type="number" id="batch" value="${batch}" min="1" max="9999"><button data-step="1" aria-label="Increase crafts">+</button></div>${r.qty>1?'→ '+fmt(batch*r.qty)+' units':''}</div>
 ${cap?'<div class="rec">Recommended crafting amount: <button data-count="'+cap+'" title="Use this quantity">'+fmt(cap)+'</button></div>':''}
 <div class="ingredients"><span>Material</span><span>Each</span><span>Total</span>
 ${x.parts.map(a=>`<span title="${a.method}"><img alt="" src="${catalog.icons[a.id]?'https://render.worldofwarcraft.com/forever-us/icons/56/'+catalog.icons[a.id]:'../assets/trade_alchemy.jpg'}">${fmt(a.n)} × ${catalog.names[a.id]}</span><span title="${a.method}">${money(a.total==null?null:a.total/a.n)}</span><span title="${a.method}">${a.estimate?'≈ ':''}${money(a.total)}</span>`).join('')}</div>
 <div class="summary"><span>Materials ${money(x.cost)}</span><span>Revenue ${money(x.gross)}</span><span>AH fee ${money(x.fee)}</span></div>
 <h3>Net profit &nbsp;<span class="${tint(x.profit)}">${x.profit>0?'+':''}${money(x.profit,false)}</span></h3>
 <a class="wowhead" target="_blank" rel="noopener" title="View Item on Wowhead (opens in a new tab)" href="https://www.wowhead.com/forever/item=${r.item}">View Item <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13L13 3M4 3H13V12"/></svg><img src="../assets/wowhead.png" alt="on Wowhead" width="18" height="18"></a></section>
 <section class="activity">${activity(e,false)}</section></div>`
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
 const old=document.querySelector('.selected')?.getBoundingClientRect().top
 const value=focused?$('batch').value:null
 $('body').innerHTML=list.map(row).join('')
 if(focused&&$('batch'))$('batch').value=value
 const pos=document.querySelector('.selected')?.getBoundingClientRect().top
 if(old!=null&&pos!=null&&expanded){
  if(matchMedia('(max-width:600px)').matches)window.scrollBy(0,pos-old)
  else document.querySelector('.tableBox').scrollTop+=pos-old
 }
 syncCharts()
 if(focused)$('batch')?.focus({preventScroll:true})
 $('empty').hidden=!!list.length
}
$('body').addEventListener('error',e=>{if(e.target.tagName==='IMG'&&!e.target.src.endsWith('trade_alchemy.jpg'))e.target.src='../assets/trade_alchemy.jpg'},true)
$('body').onclick=e=>{
 const b=e.target.closest('button')
 if(b?.hasAttribute('data-info'))return
 if(b?.dataset.step||b?.dataset.count){
  setBatch(b.dataset.count||batch+Number(b.dataset.step));return
 }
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
function setBatch(n){
 batch=Math.max(1,Math.min(9999,Math.floor(+n||1)))
 $('detail').innerHTML=details(computeRow(catalog.recipes.find(r=>r.id===expanded)))
 syncCharts()
}
$('body').onchange=e=>{if(e.target.id==='batch')setBatch(e.target.value)}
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
document.querySelector('.clearSearch').onclick=()=>{
 $('find').value=''
 filter()
 $('find').focus()
}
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
 const group=(title,rows,tone='')=>`<h3>${title}</h3><ul>${rows.map(([label,value])=>`<li>${label}<b class="${tone}">${value}</b></li>`).join('')}</ul>`
 $('help').innerHTML=`<div class="guide"><h2>Racket Score</h2><small>0–100 · Higher is better</small>
 ${group('Maximum points',[
  ['Net profit per craft','+30'],['Estimated sales','+30'],['Return on investment','+20'],['Demand vs. supply','+15'],['Price stability','+5']
 ],'up')}
 ${group('Risk penalties',[
  ['Price down over 12% in 3h','−20%'],['Price up over 50% in 3h','−20%'],['Only one listing','−20%'],['Next price over 50% higher','−20%'],['No estimated sales in 3h','−20%']
 ],'down')}
 ${group('Score limits',[
  ['No estimated sales in 24h','20 max'],['No net profit','0'],['Missing data','—']
 ])}</div>`
 modal.showModal()
}
$('sources').onclick=()=>{
 $('help').innerHTML='<h2>Recipe checks</h2><p>181 Alchemy recipes from the <a href="https://auctionhouse.tk.gg/data/">Battle.net-derived feed</a> reviewed December 20, 2026. Season of Discovery excluded. Changes require review before pricing.</p><p>26 material changes matched <a href="https://worldofwarcraft.blizzard.com/en-us/news/24315281/wow-forever-hotfixes-december-18-2026">Blizzard hotfixes</a> and <a href="https://www.method.gg/wow-forever/all-alchemy-recipes-and-best-alchemy-consumables-in-wow-forever">Method</a>. Remaining ingredients matched <a href="https://guildloot.de/en/beruf/forever/alchemy/">GuildLoot</a>. Profit assumes a sale at the current ask after the selected AH fee. Deposits, cooldowns and extra procs are excluded. Estimated sales may include cancellations. Skill and source information is partial. Skill filters exclude unknown levels.</p><p>Unit vial prices assume packs of five. Costs use lowest asks until the expanded view can check stack depth. Estimated sales require complete periods. * RP market assignments are inferred by the provider.</p>'
 modal.showModal()
}
document.onkeydown=e=>{if(!modal.open&&!$('large').open&&e.key==='/'&&!e.target.matches('input')){e.preventDefault();$('find').focus()}}
changeMarket();checkRecipes();setInterval(stamp,60000)
