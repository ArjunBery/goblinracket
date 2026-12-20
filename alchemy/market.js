const api='https://auctionhouse.tk.gg/api/'
const saved=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('gr:'+key))??fallback}catch{return fallback}}
function save(key,value){try{localStorage.setItem('gr:'+key,JSON.stringify(value))}catch{}}
const hour=3600000
const houses=[]
for(const region of ['us','eu']){
 for(const [group,start] of [['PvP',110],['Normal',111],['Hardcore',112],['RP*',119],['RP PvP*',123]]){
  for(const [f,delta] of [['Horde',start<119?3:1],['Alliance',0],['Blackwater',start<119?6:2]])
   houses.push({key:region+'-2-'+(start+delta),label:[region.toUpperCase(),group,f].join(' · '),fee:f==='Blackwater'?15:5})
 }
}
const state={prices:new Map(),books:new Map(),time:0,key:'',message:'',check:saved('check',null),loading:false}
function json(url){return fetch(api+url,{signal:AbortSignal.timeout(18000)}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()})}
async function checkRecipes(){
 if(state.check?.time>Date.now()-7*24*hour)return
 try{
  const test=audit(await json('recipes'))
  state.check={time:Date.now(),pending:[...test.pending],added:test.added}
  save('check',state.check)
 }catch{state.auditError=true}
 refresh()
}
let generation=0,socket,timer,ping,retry
function use(data){
 if(data.house.key!==state.key||state.time>data.t)return
 const prices=parseMarket(data)
 if(data.t!==state.time){state.books.clear();histories.clear()}
 state.prices=prices;state.time=data.t
}
async function update(version){
 const key=state.key,gen=generation
 if(state.loading)return
 state.loading=true
 try{
  const data=await json('m/'+key+(version?'?v='+version:''))
  if(gen!==generation)return
  use(data)
  data.items=data.items.filter(i=>catalog.names[i.id]).map(({id,s,v,o})=>({id,s,v,o}))
  save('snapshot',{data,at:Date.now()})
  state.message=''
 }catch{
  if(gen===generation)state.message=state.time?'Market unavailable. Showing saved prices.':'No market snapshot available. Recipes are still searchable.'
 }finally{
  if(gen===generation){
   state.loading=false
   clearTimeout(timer);timer=setTimeout(()=>update(),hour)
   refresh()
  }
 }
}
function subscribe(){
 const gen=generation
 if(typeof WebSocket==='undefined')return
 try{socket=new WebSocket('wss://auctionhouse.tk.gg/api/live')}catch{return}
 const ws=socket
 ws.onopen=()=>{
  if(gen!==generation)return
  ws.send(JSON.stringify({type:'sub',key:state.key}))
  ping=setInterval(()=>{if(ws.readyState===1)ws.send('ping')},30000)
 }
 ws.onmessage=e=>{
  if(gen!==generation||e.data==='pong')return
  try{const msg=JSON.parse(e.data)
   if(msg.type==='snapshot'&&msg.key===state.key&&Number.isFinite(msg.t)&&msg.t>state.time)update(msg.t)
  }catch{}
 }
 ws.onclose=()=>{if(gen===generation){clearInterval(ping);retry=setTimeout(subscribe,60000)}}
}
function switchMarket(key){
 generation++;histories.clear();clearTimeout(timer);clearInterval(ping);clearTimeout(retry);socket?.close()
 Object.assign(state,{key,prices:new Map(),books:new Map(),time:0,message:'',loading:false})
 save('market',key)
 const cache=saved('snapshot',null)
 if(key===baseline.house.key)use(baseline)
 if(cache?.data?.house?.key===key)use(cache.data)
 if(state.time&&cache?.data?.house?.key===key&&cache.at>Date.now()-hour){
  timer=setTimeout(()=>update(),cache.at+hour-Date.now())
 }else update()
 subscribe();refresh()
}
// Share history and order books across recipes in this market snapshot.
const histories=new Map()
let requestAfter=0
async function inspect(r){
 const token=++historyToken
 if(!r||!state.time)return
 const key=state.key,time=state.time
 for(const id of new Set([r.item,...r.r.map(a=>a[0])])){
  if(histories.has(id))continue
  await new Promise(resolve=>setTimeout(resolve,Math.max(0,requestAfter-Date.now())))
  if(token!==historyToken)return
  requestAfter=Date.now()+1100
  loadHistory(id,token,key,time)
 }
}
async function loadHistory(id,token,key,time){
  try{
   const d=await json('m/'+key+'/item/'+id+'?hours=720')
   if(key!==state.key||time!==state.time)return
   if(d.house.key!==key||d.item.id!==id||!d.series?.t)throw Error('Invalid item')
   histories.set(id,indexHours(d.series))
   if(d.bookT===time&&d.book?.length)state.books.set(id,d.book)
  }catch{
   if(token!==historyToken)return
   histories.set(id,null)
  }
  if(token===historyToken)refresh()
}
