// 分段里程与插画缩放无关。不同校区各自使用底图的绘图坐标
const CampusRoutes=(()=>{
  const samplePlaces={
    lib:[306,255,'图书馆南门'],tower:[518,400,'钟楼广场'],ginkgo:[570,620,'银杏大道南口'],
    house:[843,545,'宿舍园门口'],east:[744,351,'东区路口'],gate:[765,205,'操场西门'],
    track:[787,188,'跑道白线'],bridge:[105,491,'星月桥西'],lake:[285,487,'星月桥东'],bench:[452,411,'湖畔长椅'],
    blossom:[153,282,'樱花小径'],north:[659,86,'北门林荫道']
  }
  const sampleRoads={
    lt:['lib','tower','Q347 267 351 296 Q353 327 414 332 Q405 382 518 400'],
    tg:['tower','gate','Q621 403 649 363 Q675 319 604 298 Q599 277 668 254 Q740 230 698 194 Q716 180 765 205'],
    ti:['tower','ginkgo','Q595 409 637 476 Q676 533 570 620'],
    ih:['ginkgo','house','Q635 568 641 515 Q651 492 757 503 Q774 531 843 545'],
    he:['house','east','Q728 513 775 468 L759 421 Q725 401 717 359 L744 351'],
    eg:['east','gate','Q709 345 654 349 Q658 312 604 298 Q599 277 668 254 Q740 230 698 194 Q716 180 765 205'],
    br:['bridge','lake','Q152 444 205 458 Q244 464 285 487'],
    lb:['lake','bench','Q382 485 431 500 Q513 466 473 423 L452 411'],
    bt:['bench','tower','Q478 405 518 400'],
    tb:['tower','blossom','Q453 399 418 347 Q371 332 345 302 L340 277 Q292 247 153 282'],
    bx:['blossom','bridge','L72 293 L26 314 L13 392 Q25 483 105 491'],
    ll:['blossom','lib','Q228 258 306 255'],
    gn:['gate','north','L702 184 Q639 173 621 133 Q612 100 659 86'],
    nl:['north','lib','Q589 71 502 57 Q443 62 460 87 L468 193 Q442 238 384 243 L306 255'],
    lg:['lib','blossom','Q228 258 153 282'],
    bhi:['lake','ginkgo','Q389 484 431 500 Q484 565 400 602 L336 637 Q464 664 570 620']
  }
  const sampleCourse='M787 188 C658 151 707 54 824 72 L968 111 C1105 153 1026 252 911 220 Z'
  function list(llu=isLlu()){
    if(llu)return Luliang.routes
    return [
      ['图书馆下课线','自习结束，经过钟楼广场和林荫路，到操场西门。','树荫 · 饮水机',[['lt',450],['tg',750]]],
      [ground()+'四圈','从白线出发，沿环形跑道跑四圈，最后回到白线。','路灯 · 补水点',Array.from({length:4},()=>['lap',400])],
      ['钟楼晚风线','从图书馆到宿舍，穿过钟楼广场，再沿银杏大道向南。','平路 · 休息椅',[['lt',450],['ti',700],['ih',850]]],
      ['星月湖环线','过桥后沿湖岸向东，经过长椅和钟楼广场，从樱花小径绕回桥西。','环线 · 湖景',[['br',240],['lb',490],['bt',170],['tb',840],['bx',660]]],
      ['银杏大道慢跑线','穿过银杏大道，再沿宿舍园前的小路慢跑。','树荫 · 秋日限定',[['ti',700],['ih',900]]],
      ['宿舍短跑线','从宿舍园到东区路口，沿林荫路抵达操场西门。','短途 · 路灯',[['he',340],['eg',460]]],
      ['环校一周','从操场出发，经北门、图书馆、星月桥、银杏大道和宿舍园回到操场。','隐藏路线 · 环线',[['gn',480],['nl',720],['lg',380],['bx',660],['br',240],['bhi',670],['ih',850],['he',340],['eg',460]]]
    ]
  }
  function describe(i,llu=isLlu()){
    const {places,roads,course}=llu?Luliang:{places:samplePlaces,roads:sampleRoads,course:sampleCourse}
    const [title,desc,tag,items]=list(llu)[i]
    let total=0
    const legs=items.map(([key,meters],j)=>{
      const [from,to,line]=key==='lap'?['track','track',course]:roads[key]
      const [x,y,start]=places[from]
      const end=i===1?'第 '+(j+1)+' 圈 · 白线':places[to][2]
      const leg={from,to,start,end,meters,offset:total,path:i===1?course:'M'+x+' '+y+' '+line}
      total+=meters
      return leg
    })
    const first=legs[0],last=legs.at(-1)
    return {title,desc,tag,legs,total,start:first.start,end:last.end,loop:first.from===last.to,km:(total/1000).toFixed(2)}
  }
  function line(i,labels=true){
    const places=isLlu()?Luliang.places:samplePlaces
    const {legs,loop}=describe(i)
    const paths=i===1?[legs[0]]:legs
    const segments=paths.map(l=>l.path).join(' ')
    function pin(spot,t,c){
      const [x,y]=places[spot]
      return `<g transform="translate(${x} ${y})"><circle r="32" fill="${c}" stroke="white" stroke-width="7"/><text text-anchor="middle" y="13" font-size="38" font-weight="800" fill="white">${t}</text></g>`
    }
    return `<svg class="route-lines" aria-hidden="true" viewBox="0 0 ${isLlu()?'1080 1480':'1100 668'}" preserveAspectRatio="none">
      <g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="${segments}" stroke="#fff" stroke-width="27"/>
      ${paths.map((l,j)=>`<path d="${l.path}" stroke="#006a59" stroke-width="16" data-segment="${j}"/>`).join('')}
      <path d="${segments}" stroke="#89ffd0" stroke-width="7" stroke-dasharray="4 31"/></g>
      ${labels?pin(legs[0].from,loop?'环':'起','#038659')+paths.map((l,j)=>j===paths.length-1?loop?'':pin(l.to,'终','#ed6b27'):pin(l.to,j+1,'#235989')).join(''):''}
      <g class="route-marker" visibility="hidden"><circle r="46" fill="#ff761840"/><circle r="26" fill="#ff7618" stroke="white" stroke-width="11"/></g>
    </svg>`
  }
  function map(i,cls=''){
    const route=describe(i)
    if(isLlu())return CampusGuide.map(i,'route-map '+cls,route.title+' · 演示路线',line(i,cls!=='route-thumbnail'),`data-plan="${i}"`)
    return `<div class="route-map ${cls}" data-plan="${i}" role="img" aria-label="${route.title}，从${route.start}到${route.end}">${pic('map','route-base') +line(i)}</div>`
  }
  function shortcut(){
    if(CampusStudent.managed()&&!isLlu())return CampusStudent.shortcut()
    return act('routeList',map(3,'route-thumbnail')+'<span><b>校园跑步路线</b><small>'+(isLlu()?'弘礼楼小环线 · 个人探索':'星月湖环线 · 2.40 公里')+'</small></span>'+icon('ChevronRight',19,'push'),'paper running-routes')
  }
  function catalogue(){
    if(CampusStudent.managed()&&!isLlu())return CampusStudent.map()
    modal('校园跑步路线',`<p class="route-intro">${campus().name} · ${isLlu()?'校园跑只认塑胶田径场。以下路线用于个人探索预演，里程为示例。':'点击路线可查看每一段路怎么走。'}</p>
      <div class="route-list">${list().map((item,i)=>{
        const r=describe(i),locked=i===6&&db.lit.length!==6
        return act('rPlan:'+i,map(i,'route-thumbnail')+`<span><b>${r.title}</b><small>${r.km} 公里 · ${r.tag}</small><small>${locked?'集齐 6 个地标后解锁':r.start+' → '+(r.loop?'回到起点':r.end)}</small></span>`+icon(locked?'Lock':'ChevronRight',16,'push'),'route-card',locked?'disabled':'')
      }).join('')}</div><p class="fine">${isLlu()?'按公开校园图绘制，距离未经实测，不能用作导航。':'虚构校园示意路线，不能用作实地导航。'}</p>`,'route-sheet')
  }
  let pace=450
  let choice=3
  function detail(i){
    choice=i
    const r=describe(i)
    modal(r.title,`${map(i)}
      <div class="route-key"><span>${r.loop?'起终点':'出发'} · ${r.start}</span>${r.loop?'':`<span>终点 · ${r.end}</span>`}</div>
      <div class="route-figure"><b>${r.km}<small> 公里</small></b><b>${Math.round(r.total*pace/1000/60)}<small> 分钟</small></b><span>${r.tag}</span></div>
      <div class="pace-picks">预演配速 ${[360,450,600].map(p=>act('planPace:'+p,RunStats.pace(p*1000,1000),selected(p===pace),pressed(p===pace))).join('')}</div>
      <p class="route-intro">${r.desc}</p>
      <div class="waypoints"><div><i>起</i><b>${r.start}</b><span>累计里程</span></div>
        ${r.legs.map((l,j)=>`<div><i>${j===r.legs.length-1?'终':j+1}</i><b>${l.end}</b><small>+${l.meters} 米</small><span>${RunStats.km(l.offset+l.meters)} km</span></div>`).join('')}
      </div><p class="fine">${isLlu()?(i===1?'在「体验试跑」中可查看田径场达标判定。':'场外路线仅供个人探索，不能计入校园跑。')+'本页预演不定位、不计跑量。':'虚构校园路线 · 不调用定位，不计入个人跑量。'}</p>
      <div class="actions">${act('routeList','换条路线','secondary')+act('planStart',icon('Play',17,'solid')+'路线预演','primary')}</div>`,'route-sheet')
  }
  function update(i,ratio){
    const box=$('#routeLive')
    if(!box)return
    const plan=describe(i),progress=Math.min(plan.total,Math.max(0,ratio*plan.total))
    const leg=plan.legs.find(x=>progress<x.offset+x.meters)||plan.legs.at(-1)
    const target=box.querySelector('[data-segment="'+(i===1?0:plan.legs.indexOf(leg))+'"]')
    const pt=target.getPointAtLength(target.getTotalLength()*(progress-leg.offset)/leg.meters)
    const dot=box.querySelector('.route-marker')
    dot.setAttribute('visibility','visible');dot.setAttribute('transform','translate('+pt.x+' '+pt.y+')')
    $('#legText').textContent=ratio>=1?'已到达终点 · '+plan.end:'距'+leg.end+'还有 '+Math.ceil(leg.offset+leg.meters-progress)+' 米'
  }
  Object.assign(actions,{routeList:catalogue,rPlan:detail,planPace:n=>{pace=n;detail(choice)},planStart:()=>route(choice,pace)})
  return {describe,map,line,shortcut,update,catalogue}
})()
