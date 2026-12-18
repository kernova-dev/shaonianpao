// 浏览器端只在一次户外跑内持有绝对位置，既不调用地图网络服务，也不把学生定位交给教师页
const MapStudent=(()=>{
  const G=GeoFence,A=Academy,C=CampusStore
  const labels={wait:'等待定位',in:'有效区内',out:'有效区外',edge:'靠近边界',weak:'信号不稳',lost:'定位中断',off:'定位未开启',pause:'已暂停'}
  const mark=k=>`<b class="gs-state gs-${k}"><i></i>${labels[k]||labels.wait}</b>`
  let id='',here=null,route=[],stamp=0
  function clear(){id='';here=null;route=[];stamp++}
  function begin(r){clear();id=r.id}
  function signal(r,state){
    if(!G.isFence(r.campus?.rule.geo))return
    if(id!==r.id)begin(r)
    if(r.areaState!==state||here){here=null;stamp++}
    r.areaState=state
  }
  function fix(r,receipt){
    const a=receipt.area
    if(!a)return
    if(r.id!==id)begin(r)
    r.areaState=a.state
    if(a.state==='out'&&r.campus.rule.coverage===100)r.exited=true
    if(a.state==='in')r.confirmedIn=true
    here=a.point
    if(receipt.trackPoint)route.push([receipt.trackPoint,receipt.status==='anchor'])
    stamp++
  }
  function issue(r,rule){
    if(r.exited)return rule.school===A.pilotId?'已在田径场外定位，仅计个人运动':'有区外定位，仅计个人运动'
    if(r.partial)return '定位存在中断，本次不计校园跑'
    if(['weak','lost','off','wait'].includes(r.areaState))return labels[r.areaState]+'，等待有效定位'
    if(r.areaState==='edge')return '定位误差覆盖边界，待核验'
    if(!r.meters)return '等待有效位移'
    if(!r.confirmedIn)return '未确认进入有效跑区'
    return ''
  }
  function drawing(f,p=null,path=[],height=168){
    const pts=f.areas.flatMap(a=>a.pts),w=340
    const {map,scale}=G.fit(pts,w,height,19)
    const coords=q=>map(q).map(x=>+x.toFixed(2))
    const shapes=f.areas.map(a=>`<polygon points="${a.pts.map(coords).join(' ')}" fill="#0aaa78" fill-opacity=".16" stroke="#0c855c" stroke-width="2" stroke-linejoin="round"/>`).join('')
    let dot='',note=''
    if(p){
      const [x,y]=coords(p)
      if(x>5&&x<w-5&&y>5&&y<height-5)dot=`<g transform="translate(${x} ${y})"><circle r="10" fill="#1365f4" opacity=".16"/><circle r="5.5" fill="#1365f4" stroke="white" stroke-width="2"/></g>`
      else note='当前位置在图外'
    }
    const line=path.length>1?`<path d="${path.map(([q,b],i)=>(b||!i?'M':'L')+coords(q).join(' ')).join('')}" stroke="#e8641c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`:''
    const meters=[1,2,5,10,20,50,100,200,500,1000,2000,5000].filter(v=>v*scale<65).pop()||1
    return `<div class="gs-plan"><svg viewBox="0 0 ${w} ${height}" aria-label="校园跑区相对位置图，北向上" role="img">
      ${shapes}${line}${dot}
      <g fill="#416860" font-size="10" text-anchor="middle"><text x="319" y="20">N</text><path d="M319 23l-5 12 5-3 5 3z"/></g>
      <path d="M14 ${height-17}v4h${meters*scale}v-4" fill="none" stroke="#416860" stroke-width="1.6"/><text x="14" y="${height-21}" font-size="10" fill="#416860">${meters} m</text>
      </svg><small>${note||'跑区示意 · 上北下南'}</small></div>`
  }
  function paint(r,pathPlot){
    const box=$('#geoLive'),f=r.campus?.rule.geo
    if(!box||!G.isFence(f))return
    const state=r.since==null?'pause':r.areaState||'wait',key=stamp+'-'+state
    if(box.dataset.key===key)return
    box.dataset.key=key
    const last=id===r.id?(here||route.at(-1)?.[0]):null
    const q=last&&G.fit(f.areas.flatMap(a=>a.pts),340,168,19).map(last)
    const away=q&&(q[0]<5||q[0]>335||q[1]<5||q[1]>163)
    const chart=away&&r.points.length>1?pathPlot(r.points):drawing(f,state==='pause'||id!==r.id?null:here,id===r.id?route:[])
    box.innerHTML=`<div class="gs-line">${mark(state)}<span>区内 ${Math.floor(r.inside||0)} 米 · V${f.version}</span></div>`+chart
  }
  function card(r){
    if(!G.isFence(r.geo))return ''
    return act('geoInspect',icon('Navigation',19)+`<span><b>GPS 跑区已启用 · V${r.geo.version}</b><small>${esc(r.map.name)} · ${esc(r.geo.areas.map(a=>a.name).join('、'))}</small></span><strong>查看跑区</strong>`+icon('ChevronRight',15),'gs-card')
  }
  // 在一条内部水平截线上取样。即使是不规则多边形，也不依赖可能位于图外的形心
  function sample(f,scenario){
    const pts=f.areas[0].pts,all=f.areas.flatMap(a=>a.pts),ref=G.frame(pts[0])
    if(scenario===1)return ref.ll([Math.min(...all.map(p=>ref.xy(p)[0]))-6,0])
    if(scenario===2)return pts[0]
    const poly=pts.map(ref.xy),ys=[...new Set(poly.map(p=>p[1]))].sort((a,b)=>a-b)
    let best=0,pos=pts[0]
    for(let i=1;i<ys.length;i++){
      const y=(ys[i-1]+ys[i])/2,xs=[]
      poly.forEach(([u,v],k)=>{
        const [x2,y2]=poly[(k+1)%poly.length]
        if((v>y)!==(y2>y))xs.push(u+(x2-u)*(y-v)/(y2-v))
      })
      xs.sort((a,b)=>a-b)
      for(let k=1;k<xs.length;k+=2)if(xs[k]-xs[k-1]>best){
        best=xs[k]-xs[k-1];pos=ref.ll([(xs[k]+xs[k-1])/2,y])
      }
    }
    return pos
  }
  function inspect(scenario=0){
    const r=C.studentSchool(schoolId).rule,f=r.geo
    if(!G.isFence(f)){dismiss();go(5);toast('当前校区未启用 GPS 跑区');return}
    const p=sample(f,scenario),result=G.tracker(f).locate(p,scenario===2?4:0)
    modal('GPS 跑区',`<div class="gs-detail">
      <div class="gs-line"><b>${esc(r.map.name)} · V${f.version}</b>${mark(result.state)}</div>
      ${drawing(f,p,207)}
      <div class="gs-tests">${['场内','场外','边界附近'].map((s,i)=>act('geoInspect:'+i,s,selected(i===scenario),pressed(i===scenario))).join('')}</div>
      <p>蓝点为试判样本，不读取当前位置，也不计成绩。${scenario===2?'定位误差可能覆盖边界，需等信号稳定。':scenario===1?r.coverage===100?'场外运动仅计个人里程。':'场外路段不计入有效里程。':'当前样本在绿色跑区内。'}</p>
      <div class="gs-rules"><b>${esc(f.areas.map(a=>a.name).join('、'))}</b><span>${r.coverage===100?'须全程在场内':'区内占比至少 '+r.coverage+'%'} · 至少 ${A.km(r.min)} 公里 · ${A.stamp(r.start)}–${A.stamp(r.end)}</span></div>
      <p>启用浏览器定位后请保持前台运行。位置仅在本机判定，跑区尚未实测校准，成绩仅供演示。</p>
      ${act('geoStart',icon('Navigation',17)+(Running.draft()?'查看未完成的运动':'定位开跑'),'primary wide')+act('raceSetup','体验模拟跑','link wide')}
    </div>`,'gs-sheet')
  }
  Object.assign(actions,{geoInspect:i=>inspect(i||0)})
  return {clear,begin,signal,fix,issue,paint,card,inspect,drawing}
})()
