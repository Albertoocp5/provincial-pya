// Grupos de la liga: salen de la semilla (web/season.json, generada por scripts/semilla.py
// a partir del calendario de Afición FAB).
const divisions = Object.fromEntries(Object.keys(JSON.parse(assets['/season.json']).groups).map(g=>[g,g]));
const day = 86400000;
const json = (data,status=200) => Response.json(data,{status,headers:{'cache-control':'private, no-store'}});
const dateAt = x => new Date(x).toISOString().slice(0,10);
const read = async (bucket,key) => (await bucket.get(key))?.json();

async function feed(bucket,update){
  const calendar=await read(bucket,fabCalendarKey);
  if(calendar){
    const records=fabCalendarFeed(calendar);
    if(update)await recordForecasts(bucket,records,calendar);
    return records;
  }
  // Sin calendario FAB todavía: no hay marcadores.
  return Object.fromEntries(Object.keys(divisions).map(group=>[group,{source:'Afición FAB',events:{},lastGood:null,error:null}]));
}
const syncSummary=records=>Object.fromEntries(Object.entries(records).map(([group,r])=>[group,{events:Object.keys(r.events).length,lastGood:r.lastGood||null,error:r.error||null}]));
async function articles(request,bucket,url) {
  const user=request.headers.get('oai-authenticated-user-id');
  if(!user)return json({error:'Abre la web con tu cuenta de ChatGPT.'},401);
  const prefix='articles/'+encodeURIComponent(user)+'/';
  if(request.method==='GET'){
    const items=[];
    let cursor;
    do{
      const page=await bucket.list({prefix,cursor,include:['customMetadata']});
      for(const item of page.objects)items.push({id:item.key.slice(prefix.length),...item.customMetadata});
      cursor=page.truncated?page.cursor:null;
    }while(cursor);
    const id=url.searchParams.get('id');
    if(id&&/^[a-z0-9-]{36}$/.test(id))return json(await read(bucket,prefix+id)||null);
    return json(items.sort((a,b)=>String(b.updated).localeCompare(String(a.updated))));
  }
  if(request.method!=='POST'||request.headers.get('origin')!==url.origin||!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Solicitud no válida'},403);
  const p=await request.json();
  if(!/^[a-z0-9-]{36}$/.test(p.id)||typeof p.title!=='string'||!p.title.trim()||p.title.length>150||typeof p.body!=='string'||!p.body.trim()||p.body.length>30000||!['Borrador','Publicado'].includes(p.status))return json({error:'Revisa título, texto y estado.'},400);
  const updated=new Date().toISOString();
  const article={id:p.id,title:p.title,body:p.body,status:p.status,updated,revision:crypto.randomUUID()};
  const old=await bucket.head(prefix+p.id);
  if(old && old.customMetadata?.revision!==p.revision)return json({error:'Hay una versión más reciente. Abre el artículo antes de guardar.'},409);
  const saved=await bucket.put(prefix+p.id,JSON.stringify(article),{customMetadata:{title:article.title,status:article.status,updated,revision:article.revision},...(old?{onlyIf:{etagMatches:old.etag}}:{})});
  return saved?json(article):json({error:'El artículo cambió en otra ventana.'},409);
}
async function mcp(request,bucket){
  const {method,id,params}=await request.json();
  const wrap=result=>json({jsonrpc:'2.0',id,result});
  if(method==='server/discover')return wrap({supportedVersions:['2026-07-28'],capabilities:{tools:{}}});
  if(method==='initialize')return wrap({protocolVersion:params?.protocolVersion,capabilities:{tools:{}},serverInfo:{name:'Provincial Córdoba',version:'1.0'}});
  if(method==='tools/list')return wrap({tools:['actualizar_marcadores','comprobar_actualizacion'].map(name=>({name,description:name==='actualizar_marcadores'?'Consulta los resultados de la liga y guarda los cambios verificados.':'Lee la fecha de la sincronización guardada para cada grupo.',inputSchema:{type:'object',properties:{},additionalProperties:false}}))});
  if(method==='tools/call'&&['actualizar_marcadores','comprobar_actualizacion'].includes(params?.name)){
    const records=await feed(bucket,params.name==='actualizar_marcadores');
    return wrap({content:[{type:'text',text:JSON.stringify(syncSummary(records))}],isError:Object.values(records).some(x=>x.error)});
  }
  if(id===undefined)return new Response(null,{status:202});
  return json({jsonrpc:'2.0',id,error:{code:-32601,message:'Método no disponible'}});
}
export default {async fetch(request,env){
  const url=new URL(request.url);
  try{
    if(url.pathname==='/mcp' && request.method==='POST')return mcp(request,env.BUCKET);
    if(url.pathname==='/api/articles')return articles(request,env.BUCKET,url);
    if(url.pathname==='/api/results-saved' && request.method==='GET')return json(await feed(env.BUCKET,false));
    if(url.pathname==='/api/results' && request.method==='GET')return json(await feed(env.BUCKET,true));
    if(url.pathname==='/api/sync-status' && request.method==='GET')return json(syncSummary(await feed(env.BUCKET,false)));
    if(url.pathname==='/api/pronosticos')return json(await predictionHistory(env.BUCKET));
    if(url.pathname==='/api/actas')return json({error:'La importación de Canastio se ha retirado.'},410);
    if(url.pathname==='/api/actas-fab')return fabImport(request,env);
    if(url.pathname==='/api/calendario-fab')return fabCalendarImport(request,env);
    if(url.pathname==='/api/jugadas-fab')return fabTimeline(request,env,url);
    if(url.pathname==='/api/avanzadas')return fabAdvanced(request,env,url);
    if(url.pathname==='/season.json')return json(seasonWithImports(...await Promise.all([readImports(env.BUCKET),read(env.BUCKET,fabCalendarKey)])));
    if(url.pathname==='/n1-data.js')return new Response(individualAsset(...await Promise.all([readImports(env.BUCKET),read(env.BUCKET,fabCalendarKey)])),{headers:{'content-type':'application/javascript; charset=utf-8','cache-control':'private, no-store'}});
    const route=url.pathname==='/'?'/index.html':url.pathname;
    if(!Object.hasOwn(assets,route))return new Response('Página no encontrada',{status:404});
    const mime={html:'text/html',js:'application/javascript',css:'text/css',json:'application/json'};
    return new Response(assets[route],{headers:{'content-type':mime[route.split('.').at(-1)]+'; charset=utf-8','cache-control':'private, no-cache','x-content-type-options':'nosniff'}});
  }catch{return json({error:'No se ha podido completar la operación.'},503)}
}};
async function recordForecasts(bucket,records,calendar){
  const at=new Date().toISOString(),dayLocal=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const key='predictions/'+dayLocal+'.json';
  if(await bucket.head(key))return;
  const season=seasonWithImports(await readImports(bucket),calendar);
  const normal=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  const match=g=>g.group+normal(g.home)+'/'+normal(g.away);
  const byMatch=new Map(Object.values(records).flatMap(r=>Object.values(r.events||{})).map(e=>[match(e),e]));
  for(const g of season.games){const e=byMatch.get(match(g));if(!e||g.status==='Final')continue;const score=String(e.score||'').match(/^(\d+)\s*[-:]\s*(\d+)$/);if(score)g.score=score.slice(1).map(Number);if(e.localStartsAt)g.date=e.localStartsAt.slice(0,10)}
  const model=forecast(season.games.filter(g=>g.date<=dayLocal));
  const items=season.games.filter(g=>!g.score&&g.date>dayLocal&&g.date<=dateAt(Date.now()+8*day)).map(g=>({url:g.url,home:Math.round(100*model.estimate(g).p)}));
  if(items.length)await bucket.put(key,JSON.stringify({at,items}),{onlyIf:{etagDoesNotMatch:'*'}});
}
async function predictionHistory(bucket){
  const seed=JSON.parse(assets['/first-predictions.json']);
  const list=await bucket.list({prefix:'predictions/'});
  return [seed,...await Promise.all(list.objects.map(o=>read(bucket,o.key)))].filter(Boolean);
}
