// 同一所学校共享名册和考核标准，每个校区分别维护地图与已发布版本
const CampusStore=(()=>{
  const server=typeof module!=='undefined'
  const A=server?require('./academy.js'):Academy
  const M=server?require('./matching.js'):Matching
  const L=server?require('./luliang.js'):Luliang
  const G=server?require('./geo-fence.js'):GeoFence
  const profiles=new Map()
  const colors=['#05795a','#1464ae','#7b4db8','#ab5512']
  const clean=(v,label='名称',limit=24)=>{
    const val=String(v??'').trim().replace(/ +/g,' ')
    if(!val||val.length>limit||/^[=+@-]|[<>"'&`\\\x00-\x1f]/.test(val))throw Error('请填写'+label+'，限 '+limit+' 字，避免公式或特殊符号。')
    return val
  }
  const norm=v=>v.normalize('NFKC').replace(/\s/g,'').toLowerCase()
  const locked=(id,site)=>id===L.id&&site==='main'
  const profile=i=>profiles.get(i)
  function syncCatalog(){
    for(const u of A.read('teachers',[])){
      if(!u.approved||!u.institution||!Number.isSafeInteger(u.school)||u.school<4||u.school>10000)continue
      const i=u.school,p=u.institution
      try{
        const name=clean(p.name,'学校名称')
        profiles.set(i,{name,campus:clean(p.campus,'校区'),address:clean(p.address,'所在地',48),dept:clean(p.dept,'部门'),date:p.date})
        A.schoolNames[i]=name
        if(!A.schoolOrder.includes(i))A.schoolOrder.push(i)
        M.schools[i]={name,short:name.slice(0,4),icon:'School',grounds:['跑步场地','篮球场','足球场'],point:['待设置','待设置','待设置']}
      }catch{}
    }
  }
  function checkApplication(p,except){
    const name=clean(p.name,'学校全称')
    if(name.length<2)throw Error('请填写完整的学校名称。')
    if(A.schoolNames.some(v=>norm(v)===norm(name)))throw Error('该学校已入驻，请使用教师注册加入，或在地图管理中添加校区。')
    if(A.read('teachers',[]).some(u=>u.id!==except&&u.institution&&norm(u.institution.name)===norm(name)))throw Error('此学校已有待审申请，可使用原申请账号登录查看。')
    return {name,campus:clean(p.campus,'首个校区名称',18),address:clean(p.address,'校区所在地',48),dept:clean(p.dept,'申请部门'),date:A.day()}
  }
  function approve(id){
    syncCatalog()
    const users=A.read('teachers',[]),u=users.find(x=>x.id===id)
    if(!u?.institution||u.approved)throw Error('申请状态已变更，请重新登录。')
    u.institution=checkApplication(u.institution,id)
    u.school=A.schoolNames.length
    u.approved=true
    A.persist('teachers',users)
    syncCatalog()
    return u
  }
  const frame=(w,h)=>[[0,0],[w,0],[w,h],[0,h]]
  const blank=(name,address='')=>({name,address,art:'park',width:1100,height:668,boundary:frame(1100,668),areas:[],fields:[],version:0})
  const emptySite=(id,name,address='')=>({id,live:null,draft:blank(name,address),revision:0})
  const field=(id,name,sport,point,meet,formats)=>({id,name,sport,point,meet,formats:formats||M.sports[sport].formats.map((_,k)=>k),open:true})
  function exampleFields(i){
    const school=M.schools[i]
    const pts=i>=4?[[745,92],[740,487],[833,223]]:[[841,98],[659,295],[887,176]]
    if(i===L.id)return [
      [0,0,[137,157]],[0,1,[451,865]],[1,0,[949,1117]],[1,1,[327,164]],[2,0,[164,544],[0]],[2,1,[145,327],[1,2]]
    ].map(([s,v,p,f],n)=>field('f'+n,L.venues[s][v][0],s,p,L.venues[s][v][1],f))
    return pts.map((p,s)=>field('f'+s,i>=4?['田径场','篮球场','足球场'][s]:school.grounds[s],s,p,i>=4?['看台下方','球场入口','西侧看台'][s]:school.point[s]))
  }
  function initial(s){
    const i=s.id,llu=i===L.id,p=profile(i)
    if(i>=4)return [emptySite('main',p?.campus||'主校区',p?.address)]
    const live={...blank(llu?'新校区':'主校区',llu?'山西省吕梁市离石区学院路 1 号':''),art:'map',version:1,fields:exampleFields(i),areas:A.copy(A.selected(s.rule))}
    if(llu)Object.assign(live,{art:'llu-map',width:L.width,height:L.height,boundary:frame(L.width,L.height)})
    const main={id:'main',live,draft:null,revision:0}
    return llu?[main,emptySite('old','旧校区'),emptySite('jiaokou','交口分院')]:[main]
  }
  function sites(s){
    const list=s.sites||initial(s)
    const origin=list.find(x=>x.id==='main')
    if(origin?.live&&!origin.live.edited)origin.live.areas=A.copy(A.selected(s.rule))
    return list
  }
  const site=(s,id)=>sites(s).find(x=>x.id===id)
  const choice=i=>A.read('site.'+i,'main')
  // 学生端只读本校区启用的地图。未在卫星图标注场地时，保留原示意图场地供约球
  function visible(s){
    return sites(s).map(x=>{
      const m=x.survey?.live
      if(!m||!m.fields.length&&x.live)return x
      return {...x,live:G.diagram(m)}
    }).filter(x=>x.live)
  }
  function current(s,id=choice(s.id)){
    const live=visible(s)
    return live.find(x=>x.id===id)||live[0]||null
  }
  function select(i,id){
    if(!visible(A.school(i)).some(x=>x.id===id))throw Error('该校区尚未发布，请先选择已开放的校区。')
    A.write('site.'+i,id)
  }
  const title=x=>(x.draft||x.live).name
  function unique(list,name,except){
    if(list.some(x=>x.id!==except&&[x.live,x.draft].some(m=>m&&norm(m.name)===norm(name))))throw Error('本校已存在同名校区，请换一个名称。')
  }
  function append(i,name,address){
    const s=A.school(i),list=sites(s)
    name=clean(name,'校区名称',18)
    unique(list,name)
    const item=emptySite(A.uid(),name,address?clean(address,'校区所在地',48):'')
    list.push(item)
    s.sites=list
    A.persist('school'+i,s)
    return item.id
  }
  const contained=(pts,boundary)=>pts.every((p,k)=>A.contains(p,boundary)&&A.portion(p,pts[(k+1)%pts.length],[boundary])>1-1e-7)
  const inBox=(m,p)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[1]>=0&&p[0]<=m.width&&p[1]<=m.height
  function validateMap(i,id,m,publish=false){
    m.name=clean(m.name,'校区名称',18)
    if(m.address)m.address=clean(m.address,'校区所在地',48)
    if(!Number.isFinite(m.width)||!Number.isFinite(m.height)||!m.boundary.every(p=>inBox(m,p))||!A.validPolygon(m.boundary))throw Error('校区边界需要 3 至 32 个不交叉、间距足够的点。')
    if(locked(i,id)){
      if(m.art!=='llu-map'||m.width!==L.width||m.height!==L.height||JSON.stringify(m.areas)!==JSON.stringify(L.zones))throw Error('新校区试点已锁定塑胶田径场，不能调整有效区。')
      if(m.name!=='新校区')throw Error('试点校区名称已锁定。')
    }
    const seen=new Set()
    if(m.areas.length>12||m.fields.length>60)throw Error('每校区可设置 12 个跑区、60 个场地。')
    if(i===L.id&&(m.areas.length>1||m.areas.some(a=>a.name!=='塑胶田径场')))throw Error('吕梁学院每个校区仅可划定一个塑胶田径场。')
    for(const f of m.fields){
      f.name=clean(f.name,'场地名称',18)
      f.meet=clean(f.meet,'集合点',32)
      const tag=f.sport+norm(f.name)
      if(seen.has(tag))throw Error('同类场地名称重复，请加上方位或编号。')
      seen.add(tag)
      const sport=M.sports[f.sport]
      if(!sport||!f.formats?.length||!f.formats.every(n=>Number.isInteger(n)&&sport.formats[n]))throw Error('请为场地选择支持的运动规格。')
      if(!inBox(m,f.point)||!A.contains(f.point,m.boundary))throw Error('「'+f.name+'」超出校区边界，请先移动场地或调整边界。')
    }
    for(const a of m.areas){
      a.name=clean(a.name,'有效区名称',18)
      if(seen.has('a'+norm(a.name)))throw Error('请为各跑区设置不同的名称。')
      seen.add('a'+norm(a.name))
      if(!locked(i,id)&&!A.validPolygon(a.pts))throw Error('跑区需要 3 至 32 个点，边线不能交叉或重叠，面积不能过小。')
      if(!a.pts.every(p=>inBox(m,p))||!contained(a.pts,m.boundary))throw Error('「'+a.name+'」超出校区边界，请检查每段边线。')
    }
    if(publish&&!m.areas.length&&!m.fields.length)throw Error('请先标注运动场地或划定校园跑有效区域。')
    return m
  }
  // 刷新最新学校数据后仅替换指定校区，避免草稿覆盖刚上传的运动记录
  function save(i,id,map,rev,action='draft'){
    const s=A.school(i),list=sites(s),x=list.find(v=>v.id===id)
    if(!x||rev!==x.revision)throw Error('其他页面已更新地图，请重新加载后再编辑。')
    if(action==='discard'){
      if(!x.live)throw Error('首次发布前请使用清空标注。')
      x.draft=null
    }else{
      const m=validateMap(i,id,A.copy(map),action==='publish')
      unique(list,m.name,id)
      if(action==='publish'){
        m.edited=true
        m.version=(x.live?.version||0)+1
        m.published=A.day()
        x.live=m
        x.draft=null
      }else x.draft=m
    }
    x.revision++
    s.sites=list
    A.persist('school'+i,s)
    return x
  }
  function survey(s,x){
    return A.copy(x.survey?.draft||x.survey?.live||{crs:'GCJ-02',center:locked(s.id,x.id)?G.track:[105,35],
      zoom:locked(s.id,x.id)?16:4,boundary:[],fields:[],areas:[]})
  }
  function saveSurvey(i,id,input,revision,action='draft'){
    const s=A.school(i),list=sites(s),x=list.find(o=>o.id===id)
    if(!x||revision!==(x.survey?.revision||0))throw Error('其他页面已更新卫星地图，请重新打开本校区。')
    const state=x.survey||{revision:0,version:0,draft:null,live:null}
    if(action==='discard')state.draft=null
    else if(action==='pause'){
      state.draft=state.draft||state.live
      state.live=null
    }else{
      const m=A.copy(input),base=x.live||x.draft
      m.name=base.name
      m.address=base.address
      const seen=new Set()
      for(const f of m.fields){
        f.name=clean(f.name,'场地名称',18)
        f.meet=clean(f.meet,'集合地点',32)
        const sport=M.sports[f.sport],tag=f.sport+norm(f.name)
        if(!Number.isInteger(f.sport)||!sport||!f.formats?.length||!f.formats.every(n=>Number.isInteger(n)&&sport.formats[n]))throw Error('请至少选择一种适用的运动规格。')
        if(seen.has(tag))throw Error('同类场地不能重名，请加上方位或编号。')
        seen.add(tag)
      }
      for(const [k,a] of m.areas.entries()){
        a.color=colors[k%colors.length]
        a.name=clean(a.name,'有效区名称',18)
        const tag='a'+norm(a.name)
        if(seen.has(tag))throw Error('请用不同的名称区分跑区。')
        seen.add(tag)
      }
      G.validate(m,i,id)
      if(action==='publish'){
        if(!m.areas.length&&!m.fields.length)throw Error('请先标注运动场地或划定有效跑区。')
        m.version=++state.version
        m.published=A.day()
        state.live=m
        state.draft=null
      }else state.draft=m
    }
    state.revision++
    x.survey=state
    s.sites=list
    if(!A.persist('school'+i,s))throw Error('浏览器已禁止本地存储，请允许后重试。')
    return x
  }
  function ruleFor(s,id=choice(s.id)){
    const r=A.copy(s.rule),x=site(s,id),live=x?.survey?.live
    const m=live?.areas.length&&!x?.live?.areas.length?G.diagram(live):x?.live||(live?G.diagram(live):null)
    r.map={id,name:m?.name||'未发布校区',version:m?.version||0,width:m?.width||1100,height:m?.height||668,art:m?.art||'map',
      custom:!m||!!m.edited&&!locked(s.id,id),ready:!!m?.areas.length}
    r.areas=m?A.copy(m.areas):[]
    if(r.map.custom){r.geo=null;r.custom=[];r.zones=[]}
    if(live?.areas.length){
      r.geo={kind:'polygon',crs:'GCJ-02',school:s.id,site:id,version:live.version,enabled:true,areas:A.copy(live.areas)}
      if(!G.matches(r))r.geo=null
    }else if(x?.survey?.version)r.geo=null
    return r
  }
  function studentSchool(i){
    const s=A.school(i)
    return {...s,rule:ruleFor(s,current(s)?.id||'main')}
  }
  function available(x,sport,format){
    return (x?.live?.fields||[]).filter(f=>f.open&&f.sport===sport&&f.formats.includes(format))
  }
  function image(m){
    if(m.art==='gps-plan')return G.paper
    if(['map','llu-map','park'].includes(m.art))return img(m.art)
    const src=A.read('art.'+m.art,'')
    return /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(src)?src:''
  }
  // 对示意图生成判定用的测试轨迹。米数取固定样本值，不把图上像素换算成实地距离
  function trials(rule,areaIndex=0){
    const m=rule.map,polys=rule.areas.map(a=>a.pts),poly=polys[areaIndex]||polys[0]
    if(!poly)return []
    // 以相邻顶点高度之间的水平截线找内部点，凹多边形的重心可能在区域外
    const ys=[...new Set(poly.map(p=>p[1]))].sort((a,b)=>a-b)
    let anchor,best=0
    for(let i=1;i<ys.length;i++){
      const y=(ys[i]+ys[i-1])/2,xs=[]
      poly.forEach(([x1,y1],j)=>{
        const [x2,y2]=poly[(j+1)%poly.length]
        if((y1>y)!==(y2>y))xs.push(x1+(y-y1)*(x2-x1)/(y2-y1))
      })
      xs.sort((a,b)=>a-b)
      for(let j=1;j<xs.length;j+=2){
        const score=(xs[j]-xs[j-1])*(ys[i]-ys[i-1])
        if(score>best){best=score;anchor=[(xs[j]+xs[j-1])/2,y]}
      }
    }
    const segmentDist=(p,a,b)=>{
      const dx=b[0]-a[0],dy=b[1]-a[1]
      const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy)))
      return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)
    }
    const clearance=(p,shape)=>Math.min(...shape.map((v,i)=>segmentDist(p,v,shape[(i+1)%shape.length])))
    const loop=(p,radius)=>Array.from({length:24},(_,k)=>[p[0]+radius*Math.cos(k*Math.PI/12),p[1]+radius*Math.sin(k*Math.PI/12)])
    const ring=poly.map(v=>v.map((n,k)=>n*.81+anchor[k]*.19))
    const centerline=contained(ring,poly)?ring:loop(anchor,clearance(anchor,poly)*.78)
    const point=p=>p.map(v=>+v.toFixed(4)).join(' ')
    const line=pts=>'M'+pts.map(point).join(' L')+' Z'
    const inside=line(centerline)
    const plans=[{title:'区内环跑',loop:true,legs:[{meters:400,path:inside}]}]
    let outer,radius=0
    for(let j=1;j<19;j++)for(let k=1;k<19;k++){
      const x=m.width*j/19,y=m.height*k/19,p=[x,y],limit=Math.min(x,y,m.width-x,m.height-y)
      if(limit<=radius||polys.some(a=>A.contains(p,a)))continue
      const d=Math.min(limit,...polys.map(a=>clearance(p,a)))
      if(d>radius){radius=d;outer=p}
    }
    if(!outer)return plans
    const other=loop(outer,Math.min(radius*.72,m.width*.1)),outside=line(other)
    const a=point(centerline[0]),b=point(other[0])
    plans.push({title:'中途出区',loop:true,legs:[{meters:200,path:inside},{meters:100,path:'M'+a+' L'+b},{meters:600,path:outside},{meters:100,path:'M'+b+' L'+a}]},
      {title:'区外环跑',loop:true,legs:[{meters:400,path:outside}]})
    return plans
  }
  syncCatalog()
  if(!server)window.addEventListener('storage',e=>{if(e.key==='shaonianpao.v1.teachers')syncCatalog()})
  return {syncCatalog,profile,checkApplication,approve,clean,locked,sites,site,visible,current,choice,select,title,append,save,validateMap,available,blank,frame,exampleFields,colors,ruleFor,studentSchool,image,trials,survey,saveSurvey}
})()
if(typeof module!=='undefined')module.exports=CampusStore
