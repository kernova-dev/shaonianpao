// 卫星图编辑器。地图只在教师主动连接后加载；学生端不依赖腾讯脚本
const MapTeacher=(()=>{
  const A=Academy,C=CampusStore,V=CampusView,G=GeoFence
  const capability=document.querySelector('meta[name="sp-loopback"]')
  const local=location.hostname==='127.0.0.1'&&capability?.content
  capability?.remove()
  const button=(id,text,cls='f-btn',extra='')=>`<button type="button" class="${cls}" data-tx="${id}" ${extra}>${text}</button>`
  const tool=(id,label,symbol,more='')=>button(id,icon(symbol,17),'tx-tool',`aria-label="${label}" title="${label}" ${more}`)
  const main=(id,label,ic='')=>button(id,(ic?icon(ic,16):'')+label,'f-btn f-primary')
  const short=(id,label,ic='')=>button(id,(ic?icon(ic,15):'')+label,'f-text')
  const xy=p=>p.map(v=>v.toFixed(6)).join(', ')
  const palette=['#27dfa0','#ffb22f','#79b4ff','#ffa2e1']
  const formatSize=pts=>Math.round(G.size(pts)).toLocaleString('zh-CN')+' ㎡'
  const limits=()=>e.locked&&e.type==='satellite'?16.4:20
  const clamp=(z,min=3,max=limits())=>Math.max(min,Math.min(z,max))
  let ctx,e=null,loadTask=null,count=0
  const keyPat=/^[A-Za-z0-9-]{16,80}$/
  function reset(){
    if(!e)return
    const old=e
    e=null
    cancelAnimationFrame(old.frame)
    clearTimeout(old.deadline)
    old.observer?.disconnect()
    try{old.map?.destroy()}catch{}
  }
  function render(s,x){
    reset()
    const m=C.survey(s,x),locked=C.locked(s.id,x.id)
    e={s,x,m,locked,rev:x.survey?.revision||0,pilot:s.id===A.pilotId,center:m.center,zoom:m.zoom,type:'satellite',
      gain:1,map:null,paper:false,tab:'area',mode:'',points:[],item:null,focus:'',test:null,loaded:false,drag:null}
    $('#fMain').innerHTML=ctx.heading('标注约运动的集合点，沿场地外缘绘制 GPS 跑区。修改仅在本浏览器生效。',ctx.btn('tab:7',icon('Map',16)+'示意图管理','f-btn')+main('preview','预览启用','Eye'))+
      `<div class="tx-layout"><section class="tx-stage" aria-label="卫星地图">
        <div class="tx-row tx-title"><div class="tx-name">${icon('MapPin',17)}<b>${esc(C.title(x))}</b></div><span id="txVersion"></span><div class="tx-row tx-quick">
        ${locked?short('track','田径场','Target')+short('campus','全校','School'):''}${short('locate','坐标定位','Navigation')}</div></div>
        <div id="txView" class="tx-view">
          <div id="txMap"></div><div id="txBoard" aria-label="在地图上点选或拖动标记"><svg id="txInk" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"></svg></div>
          <div id="txTools" hidden></div><div id="txTip" role="status"></div><div id="txGate"></div>
        </div>
        <div class="tx-row tx-caption"><span><i></i>有效跑区</span><span><i></i>校区边界</span><span id="txCoord">GCJ-02</span></div>
      </section><section class="tx-panel" id="txPanel" aria-label="标注工具"></section></div>
      <div class="tx-row tx-bottom">${icon('Info',16)}<span id="txNote"></span><div id="txLinks"></div></div>`
    $('#txView').addEventListener('wheel',wheel,{passive:false})
    const board=$('#txBoard')
    board.addEventListener('pointerdown',down)
    board.addEventListener('pointermove',move)
    board.addEventListener('pointerup',up)
    board.addEventListener('pointercancel',cancelDrag)
    e.observer=new ResizeObserver(()=>{if(e){if(e.gain>1)resizeMap(2);else e.map?.resize?.();schedule()}})
    e.observer.observe($('#txView'))
    gate();redraw()
    if(window.TMap?.Map)open(false)
  }
  function gate(){
    const file=location.protocol==='file:'
    const b=$('#txGate')
    b.hidden=false
    b.style.backgroundImage='linear-gradient(120deg,#eaf5efca,#f2f6e9df),url("'+img(e.locked?'llu-map':'park')+'")'
    b.innerHTML=`<div class="tx-connect">
      <div class="tx-emblem">${icon('Radar',24)}</div>
      <h2>连接腾讯地图</h2>
      <p>${file?'请通过本机预览或 HTTPS 网址加载在线底图。离线可用坐标示意图体验绘制。':local?'已找到本机配置。点下方按钮加载卫星影像，学生端无需填写 Key。':'使用腾讯位置服务的 JavaScript API GL 浏览器 Key。仅本次页面连接使用。'}</p>
      ${file?'':`${local?main('local','加载腾讯卫星图','Map'):''}
      <details ${local?'':'open'}><summary>手动连接</summary>
        <div class="tx-keyline"><input aria-label="地图浏览器 Key" id="txKey" type="password" maxlength="80" placeholder="输入 Web Key" autocomplete="off" spellcheck="false">${main('connect','加载地图')}</div>
        <input type="file" hidden id="txFile" accept=".txt,text/plain">${short('file','选择本机接入文件','FileText')}
      </details>`}
      <span class="tx-error" id="txMessage" role="alert"></span>
      <div class="tx-sep"></div>${short('paper','先用坐标示意图体验','PencilLine')}${icon('ChevronRight',15)}
    </div>`
    $('#txKey')?.addEventListener('keydown',ev=>{if(ev.key==='Enter')connect('manual')})
  }
  function sdk(k){
    if(window.TMap?.Map)return Promise.resolve()
    if(loadTask)return loadTask
    if(!keyPat.test(k))throw Error('请填写有效的 Web Key，或选择本机接入文件。')
    loadTask=new Promise((resolve,reject)=>{
      const s=document.createElement('script'),callback='spMapReady'+(++count)
      let closed=false
      function finish(ok){
        if(closed)return
        closed=true
        clearTimeout(timeout);s.remove()
        delete window[callback]
        if(ok)resolve()
        else reject(Error('未能加载腾讯地图。请检查网络、GL JS 权限和域名白名单，再重试。'))
      }
      const timeout=setTimeout(()=>finish(false),16000)
      window[callback]=()=>finish(!!window.TMap?.Map)
      s.onerror=()=>finish(false)
      s.referrerPolicy='strict-origin-when-cross-origin'
      s.src='https://map.qq.com/api/gljs?v=1.exp&key='+encodeURIComponent(k)+'&callback='+callback
      document.head.append(s)
    }).finally(()=>{loadTask=null})
    return loadTask
  }
  async function connect(source,file){
    const target=e,msg=$('#txMessage'),input=$('#txKey')
    if(!target||target.loading||!msg)return
    target.loading=true
    let k=''
    try{
      msg.textContent='正在连接腾讯地图…'
      if(source==='local'&&local){
        const res=await fetch('/local-map',{method:'POST',headers:{'X-SP-Session':local},cache:'no-store',redirect:'error',credentials:'omit'})
        if(!res.ok)throw Error('未读到本机配置，请检查接入文件。')
        k=(await res.text()).trim()
      }else if(source==='file'){
        if(!file||file.size>65536)throw Error('请选择小于 64 KB 的接入文本。')
        k=(await file.text()).match(/^\s*TENCENT_MAP_WEB_KEY\s*=\s*['"]?([a-z0-9-]+)['"]?\s*$/im)?.[1]||''
      }else k=input.value.trim()
      input.value=''
      if(e!==target||$('#txGate').hidden)return
      await sdk(k)
      if(e===target&&!$('#txGate').hidden)open(false)
    }catch(err){
      msg.textContent=err.message.startsWith('请')||err.message.startsWith('未')?err.message:'连接未完成，请重试或切换到坐标示意图。'
    }finally{k='';target.loading=false}
  }
  const latlng=p=>new TMap.LatLng(p[1],p[0])
  const baseMap=()=>e.type==='satellite'?{type:'satellite',features:['base']}:{type:'vector'}
  function ready(target){
    if(e!==target||!target.map)return
    target.loaded=true
    clearTimeout(target.deadline)
    schedule();hint()
  }
  function open(paper){
    if(!e||e.map)return
    const target=e
    e.paper=paper;e.zoom=clamp(e.zoom);e.loaded=paper
    if($('#txMessage'))$('#txMessage').textContent=''
    $('#txGate').hidden=true
    $('#txTools').hidden=false
    $('#txView').classList.toggle('tx-paper',paper)
    $('#txBoard').classList.add('visible')
    if(!paper){
      try{
        e.map=new TMap.Map('txMap',{center:latlng(e.center),zoom:e.zoom,pitch:0,rotation:0,showControl:false,
          minZoom:3,maxZoom:20,baseMap:baseMap(),viewMode:'2D'})
        for(const ev of ['bounds_changed','center_changed','zoom_changed','idle','resize'])e.map.on(ev,()=>{if(e===target)schedule()})
        e.map.on('tilesloaded',()=>ready(target))
        e.deadline=setTimeout(()=>{
          if(e===target&&!e.loaded)$('#txTip').innerHTML='影像加载较慢，请检查网络和域名授权。'+short('paper','切换示意图')
        },12000)
      }catch{
        try{e.map?.destroy()}catch{}
        e.map=null;$('#txMap').replaceChildren()
        $('#txBoard').classList.remove('visible')
        $('#txGate').hidden=false;$('#txTools').hidden=true
        $('#txMessage').textContent='当前浏览器无法初始化 WebGL 地图。请检查硬件加速或使用坐标示意图。'
        return
      }
    }
    resizeMap(1);tools();redraw()
  }
  function disconnect(paper){
    if(!e)return
    clearTimeout(e.deadline)
    try{e.map?.destroy()}catch{}
    e.map=null;e.paper=false;e.loaded=false
    $('#txMap').replaceChildren();resizeMap(1)
    $('#txTools').hidden=true
    $('#txBoard').classList.remove('visible')
    if(paper)open(true)
    else{gate();redraw()}
  }
  function tools(){
    $('#txTools').innerHTML=`<div class="tx-switch">${e.paper?button('gate',icon('Map',16)+'连接腾讯地图',''):['satellite','vector'].map((k,i)=>button(k,i?'道路图':'卫星图',e.type===k?'selected':'',`aria-pressed="${e.type===k}"`)).join('')}</div>
      <div class="tx-zooms">${tool('plus','放大','Plus')+tool('minus','缩小','Minus')+tool('reset','回到标注','Target')}</div>
      <div class="tx-layer">${button('gain',icon('Maximize2',15)+(e.gain>1?'还原':'放大编辑'),e.gain>1?'selected':'')}</div>`
  }
  function resizeMap(gain){
    // 小屏放大时仍保留底部完整地图署名和审图号
    if(e.map&&gain>1)gain=Math.min(gain,Math.max(1,Math.floor($('#txView').clientWidth/25.8)/10))
    e.gain=gain
    const node=$('#txMap')
    $('#txBoard').style.clipPath=e.map?'inset(0 0 '+(gain*25)+'px 0)':''
    Object.assign(node.style,{width:(100/gain)+'%',height:(100/gain)+'%',transform:'scale('+gain+')'})
    e.map?.resize?.()
    schedule()
  }
  function center(){
    if(!e.map)return e.center
    const p=e.map.getCenter()
    return [p.lng,p.lat]
  }
  function moveTo(p,z=e.zoom){
    if(!G.point(p))throw Error('请核对经纬度。')
    e.center=G.round(p);e.zoom=clamp(z)
    if(e.map){
      e.map.setZoom(e.zoom)
      e.map.setCenter(latlng(p))
    }
    schedule()
  }
  function zoom(d){
    const z=clamp(e.zoom+d)
    if(z===e.zoom&&d>0&&e.gain===1)resizeMap(2)
    else if(d<0&&e.gain>1)resizeMap(1)
    else moveTo(center(),z)
    tools();hint()
  }
  function wheel(event){
    if(!e||!e.map&&!e.paper||event.ctrlKey||!event.target.closest('#txBoard'))return
    event.preventDefault()
    if(Date.now()-(e.wheelAt||0)<170)return
    e.wheelAt=Date.now()
    zoom(event.deltaY<0?1:-1)
  }
  function layer(k){
    if(!e.map||e.type===k)return
    const c=center()
    e.type=k
    e.map.setBaseMap(baseMap())
    moveTo(c,e.locked&&k==='vector'?Math.max(e.zoom,17):e.zoom)
    tools();hint()
  }
  // 示意图用局部米制投影；连接后所有点选、拖动与绘制只走腾讯原生投影
  function transform(){
    const w=$('#txBoard').clientWidth,h=$('#txBoard').clientHeight,mag=e.gain
    if(e.map)return {
      draw(p){const v=e.map.projectToContainer(latlng(p));return [v.x*mag,v.y*mag]},
      point(x,y){const p=e.map.unprojectFromContainer({x:x/mag,y:y/mag});return [p.lng,p.lat]}
    }
    const {ll,xy}=G.frame(e.center),units=156543.0339*Math.cos(e.center[1]*Math.PI/180)/2**e.zoom/mag
    return {
      draw(p){const [x,y]=xy(p);return [w/2+x/units,h/2-y/units]},
      point(x,y){return ll([(x-w/2)*units,(h/2-y)*units])}
    }
  }
  function schedule(){
    if(!e||e.frame)return
    e.frame=requestAnimationFrame(()=>{if(!e)return;e.frame=0;paint()})
  }
  function paint(){
    if(!e||!e.map&&!e.paper)return
    const {draw}=transform(),m=e.m,view=$('#txBoard')
    const path=points=>points.map(p=>draw(p).map(n=>+n.toFixed(2)).join(',')).join(' ')
    const color=e.paper?'#008460':'#00f3a2',blue=e.paper?'#3564bb':'#8bcaff'
    const shape=(pts,c,b=false)=>`<polygon points="${path(pts)}" fill="${c}" fill-opacity="${b?'.035':'.19'}" stroke="${c}" stroke-width="${b?'2':'2.6'}" ${b?'stroke-dasharray="8 5"':''}/>`
    const circle=(p,c,r=6,attr='')=>{
      const [x,y]=draw(p)
      return `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="white" stroke-width="2" ${attr}/>`
    }
    const label=(p,name,k)=>{
      const [x,y]=draw(p),w=name.length*12+30
      const left=x>view.clientWidth*.57?x-w+18:x-18
      return `<g class="tx-pin" transform="translate(${x} ${y})">
        <rect x="${left-x}" y="-40" width="${w}" height="26" rx="8" fill="white"/>
        <circle cx="${left-x+11}" cy="-27" r="4" fill="${['#018866','#ed8132','#365ebb'][k]}"/>
        <text x="${left-x+20}" y="-23" font-size="12" fill="#17372f" font-weight="600">${esc(name)}</text>
        <path d="M-6 -15h12L0 -8Z" fill="white"/></g>`+circle(p,['#018866','#ed8132','#365ebb'][k])
    }
    let svg=''
    if(m.boundary.length&&e.mode!=='boundary')svg+=shape(m.boundary,blue,true)
    m.areas.forEach((a,i)=>{if(a.id!==e.item?.id)svg+=shape(a.pts,i?palette[i%4]:color)})
    if(!e.mode||e.mode==='field')for(const f of m.fields)if(f.id!==e.item?.id)svg+=label(f.point,f.name,f.sport)
    if(e.points.length){
      const edge=e.mode==='boundary'?blue:color
      if(e.mode==='field')svg+=label(e.points[0],'标注位置',Number($('#txSport')?.value||0))
      else if(e.mode==='test')svg+=circle(e.points[0],e.test?.state==='in'?'#00704b':'#e8651b',8)
      else{
        if(e.points.length>1)svg+=`<polyline points="${path(e.points)}" fill="${edge}" fill-opacity=".22" stroke="${edge}" stroke-width="2.5"/>`
        if(e.points.length>2)svg+=`<polyline points="${path([e.points[0],e.points.at(-1)])}" stroke="${edge}" stroke-width="2.5" stroke-dasharray="5 4"/>`
        svg+=e.points.map((p,i)=>circle(p,i?'#077154':'#f26c22',i?4:6,`data-pt="${i}"`)).join('')
      }
    }
    $('#txInk').innerHTML=svg
    $('#txCoord').textContent=(e.paper?'坐标示意':'腾讯地图')+' · '+Number(e.zoom.toFixed(1))+' 级'+(e.gain>1?' ×'+e.gain:'')+' · GCJ-02'
  }
  function hint(){
    if(!e)return
    const tip=$('#txTip')
    if(!e.map&&!e.paper){tip.textContent='';return}
    tip.textContent=e.paper&&!e.mode?'坐标示意图 · 未连接卫星影像':!e.loaded?'正在加载地图…':
      e.mode==='field'?'点选场地位置，再点可移动':e.mode==='test'?'点选地图，检查跑区内外':
      e.mode?'沿外缘点选，拖动白边圆点微调':e.locked&&e.type==='satellite'?'田径场影像最高约 16 级，可放大编辑':e.zoom<13?'请先用坐标定位到校区，或滚动放大':'拖动地图平移，滚轮或 ＋／－ 缩放'
    $('#txBoard').classList.toggle('placing',!!e.mode)
  }
  const rel=ev=>{const box=$('#txBoard').getBoundingClientRect();return [ev.clientX-box.left,ev.clientY-box.top]}
  function down(ev){
    if(!e||ev.button!==0||!ev.isPrimary||e.drag||!e.map&&!e.paper)return
    const t=transform(),[x,y]=rel(ev),p=t.point(x,y)
    let node=-1,d=ev.pointerType==='touch'?17:9
    if(e.mode&&e.mode!=='test')e.points.forEach((pt,k)=>{
      const [a,b]=t.draw(pt),dist=Math.hypot(x-a,y-b)
      if(dist<d){node=k;d=dist}
    })
    e.drag={x,y,p,node,old:e.points[node],pid:ev.pointerId,moved:false}
    $('#txBoard').setPointerCapture(ev.pointerId)
  }
  function move(ev){
    const d=e?.drag
    if(!d||d.pid!==ev.pointerId)return
    const [x,y]=rel(ev),t=transform()
    if(!d.moved&&Math.hypot(d.x-x,d.y-y)<4)return
    d.moved=true
    if(d.node>=0){
      const p=t.point(x,y)
      if(G.point(p)){e.points[d.node]=G.round(p);progress();schedule()}
    }else{
      const [a,b]=t.draw(d.p),bdr=$('#txBoard')
      const p=t.point(bdr.clientWidth/2+a-x,bdr.clientHeight/2+b-y)
      if(G.point(p)){
        e.center=G.round(p)
        e.map?.setCenter(latlng(p))
        schedule()
      }
    }
  }
  function cancelDrag(){
    if(e?.drag?.node>=0)e.points[e.drag.node]=e.drag.old
    if(e){e.drag=null;progress();schedule()}
  }
  function up(ev){
    if(!e?.drag||e.drag.pid!==ev.pointerId)return
    const d=e.drag;e.drag=null
    if(d.moved||d.node!==-1)return
    const t=transform(),[x,y]=rel(ev),p=G.round(t.point(x,y))
    if(!G.point(p))return
    if(e.mode&&e.zoom<13)return toast('请先使用坐标定位或放大到校区，再标注位置')
    if(!e.mode){
      const field=e.m.fields.find(f=>{const [a,b]=t.draw(f.point);return Math.hypot(x-a,y-b)<13})
      if(field)return start('field',field.id)
      const area=e.m.areas.find(a=>G.tracker({areas:[a]}).locate(p).state==='in')
      if(area)return start('area',area.id)
      return
    }
    if(e.mode==='test'){
      e.points=[p];e.test=G.tracker(e.m).locate(p)
    }else if(e.mode==='field')e.points=[p]
    else{
      if(e.points.length>=32)return toast('最多标注 32 个点')
      e.points.push(p)
    }
    progress();schedule()
  }
  function focus(pts,max=18){
    if(!pts.length)return moveTo(e.m.center,e.m.zoom)
    const x=pts.map(p=>p[0]),y=pts.map(p=>p[1])
    const c=[(Math.min(...x)+Math.max(...x))/2,(Math.min(...y)+Math.max(...y))/2]
    const box=$('#txBoard')
    const {scale}=G.fit(pts,Math.max(200,box.clientWidth),Math.max(200,box.clientHeight),76)
    moveTo(c,Math.min(max,Math.log2(156543.0339*Math.cos(c[1]*Math.PI/180)*scale/e.gain)))
  }
  function redraw(){
    e.mode='';e.item=null;e.points=[];e.test=null;e.drag=null
    const live=e.x.survey?.live,draft=e.x.survey?.draft
    $('#txVersion').innerHTML=(live?ctx.chip('已启用 V'+live.version):ctx.chip('待启用','gray'))+(draft?ctx.chip('有草稿','orange'):'')
    $('#txNote').textContent=(e.locked?'吕梁学院新校区仅限塑胶田径场，要求全程在场内。':'只有有效跑区参与成绩判定，场地标记用于约运动。')+'坐标未经实地核验，请勿用于正式计分。'
    $('#txLinks').innerHTML=(draft?short('discard','撤销草稿','Undo2'):'')+(live?short('pause','停用本机版本')+short('student','学生端查看','ArrowUpRight'):'')
    panel();hint();schedule()
  }
  function panel(){
    const m=e.m,active=e.tab,live=e.x.survey?.live
    const tabs=[['area','有效跑区'],['field','运动场地'],['boundary','校区边界']]
    const ctxRow=(type,id,badge,name,desc)=>`<div class="tx-entry">${button('edit:'+type+':'+id,badge+`<span><b>${esc(name)}</b><small>${esc(desc)}</small></span>`+icon('Pencil',14,'push'),'tx-edit')+tool('delete:'+type+':'+id,'移除'+esc(name),'Trash2')}</div>`
    const field=active==='field',area=active==='area'
    const rows=field?m.fields.map(f=>ctxRow('field',f.id,V.badge(f.sport),f.name,(f.open?'':'已关闭 · ')+f.formats.map(n=>sports[f.sport].formats[n]).join(' / '))).join(''):
      area?m.areas.map(a=>ctxRow('area',a.id,icon('Flag',19),a.name,a.pts.length+' 个点 · 约 '+formatSize(a.pts))).join(''):
      m.boundary.length?ctxRow('boundary','',icon('School',18),'校区边界',m.boundary.length+' 个点 · 约 '+formatSize(m.boundary)):''
    const empty=field?'还没有卫星图场地':area?'还没有 GPS 跑区':'尚未限制标注范围'
    const help=field?'在地图上标记位置，设置集合点和运动规格。启用后学生可从地图发起约跑或约球。':area?e.pilot?'只开放塑胶田径场。请沿跑道最外缘绘制，不包含看台、篮球场和周边道路。':'沿可以计入校园跑的场地外缘逐点绘制。多个跑区相交时，重叠路段只计算一次。':'可选。校区边界只用于约束标注范围，校内道路不会自动成为有效跑区。'
    const canAdd=field||area&&(!e.pilot||!rows)||!area&&!field&&!rows
    $('#txPanel').innerHTML=`<div class="tx-tabs">${tabs.map(([id,name])=>button('tab:'+id,name,active===id?'selected':'',`aria-pressed="${active===id}"`)).join('')}</div>
      <div class="tx-body"><p>${help}</p>
        ${canAdd?main('edit:'+active,field?'标注运动场地':area?'绘制有效跑区':'绘制校区边界',field?'MapPin':'PencilLine'):''}
        ${area&&e.locked&&!rows?button('seed',icon('Waypoints',16)+'载入田径场参考轮廓','f-btn f-ghost'):''}
        <div class="tx-list">${rows||`<div class="tx-empty">${icon(field?'MapPinned':area?'FlagTriangleRight':'School',26)}${empty}</div>`}</div>
        ${area&&rows?button('test',icon('MousePointerClick',16)+'点选试判')+`<p>仅试判当前图层，结果不会写入学生记录。</p>`:''}
      </div><div class="tx-foot"><b>${live?'学生端正在使用 V'+live.version:'尚未同步到学生端'}</b>
        <span>${m.fields.length} 个场地 · ${m.areas.length} 个跑区 · ${e.x.survey?.draft?'草稿已保存':'本机演示'}</span>
        ${main('preview','预览启用','Eye')}</div>`
  }
  const formats=(k,chosen)=>sports[k].formats.map((name,j)=>`<label class="f-check"><input name="format" type="checkbox" value="${j}" ${!chosen||chosen.includes(j)?'checked':''}>${esc(name)}</label>`).join('')
  function start(mode,id,seed=false){
    if(!e.paper&&!e.map)open(true)
    if(e.zoom<13&&!id&&mode!=='test'){locate();return}
    e.mode=mode
    e.tab=mode==='test'?'area':mode
    const field=mode==='field',area=mode==='area',test=mode==='test'
    const item=id?(field?e.m.fields:e.m.areas).find(v=>v.id===id):null
    e.item=item
    e.points=seed?G.ring():A.copy(item?(field?[item.point]:item.pts):mode==='boundary'?e.m.boundary:[])
    e.test=null
    const n=item?.sport||0,defaults=e.pilot&&area?'塑胶田径场':item?.name||''
    const title=test?'点选试判':field?'运动场地':area?'有效跑区':'校区边界'
    $('#txPanel').innerHTML=`<div class="tx-editor"><div class="tx-row"><h2>${title}</h2>${short('cancel','返回','ChevronLeft')}</div>
      <div id="txSteps" class="tx-steps"></div>
      ${test?`<p>点击地图测试一个位置。此处按点判定，实跑还需要结合定位误差和区内路段长度。</p>${main('cancel','结束试判')}`:
      `${seed?ctx.note('参考轮廓按田径场大致位置生成。请根据影像拖动圆点修正，正式使用前需实地校准。'):''}
      <form id="txEdit">
        ${field?`<label>运动类型<select id="txSport" name="sport">${sports.map((s,i)=>`<option value="${i}" ${i===n?'selected':''}>${s.name}</option>`).join('')}</select></label>`:''}
        ${area||field?`<label>${field?'场地':'跑区'}名称<input name="name" value="${esc(defaults)}" placeholder="${field?'例如 北侧足球场':'例如 西操场'}" maxlength="18" required ${e.pilot&&area?'readonly':''}></label>`:''}
        ${field?`<label>集合地点<input name="meet" maxlength="32" value="${esc(item?.meet||'')}" placeholder="例如 看台南侧入口" required></label>
        <div id="txFormats">${formats(n,item?.formats)}</div>
        <label class="f-check"><input type="checkbox" name="open" ${item?.open===false?'':'checked'}>允许学生在这里约运动</label>`:
        `<div class="tx-row">${short('undo','撤销一点','Undo2')+short('clear','重新绘制','RotateCcw')}</div><p>至少 3 个点，完成时自动闭合。可拖动顶点调整，也可在下方按经纬度微调。</p>`}
        <details class="tx-vertices"><summary>${field?'精调场地坐标':'查看并精调顶点'} · GCJ-02</summary><div id="txPoints"></div></details>
        <span class="tx-error" id="txError" role="alert"></span>
        <div class="tx-row">${button('cancel','取消')}<button class="f-btn f-primary" type="submit">${icon('Check',16)}保存到草稿</button></div>
      </form>`}</div>`
    if(e.points.length)focus(e.points)
    progress();hint();schedule()
  }
  function progress(){
    if(!e?.mode)return
    const b=$('#txSteps')
    if(!b)return
    const n=e.points.length
    b.textContent=e.mode==='test'?e.test?(e.test.state==='in'?'区内 · '+e.test.zone:'区外 · 仅计个人里程'):'请选择试判位置':
      e.mode==='field'?n?xy(e.points[0]):'点击地图选择场地位置':n+' / 32 个点'+(n>=3?' · 约 '+formatSize(e.points):' · 继续点选地图')
    b.classList.toggle('tx-out',e.test?.state==='out')
    if($('#txError'))$('#txError').textContent=''
    if($('#txPoints'))$('#txPoints').innerHTML=e.points.map((p,i)=>`<div><input data-vertex="${i}" value="${xy(p)}" aria-label="第 ${i+1} 个点的经纬度">${tool('vertex:'+i,'更新坐标','Check')}${e.mode==='field'?'':tool('remove:'+i,'移除顶点','Minus')}</div>`).join('')||'<small>请先在地图上点选位置</small>'
  }
  const coord=text=>{
    const p=text.trim().split(/[,，\s]+/).map(Number)
    if(!G.point(p)||!p[0]||!p[1])throw Error('请输入经度、纬度，例如 '+xy(G.track))
    return G.round(p)
  }
  function store(m,action='draft'){
    if(action==='publish'||action==='draft'){
      m.center=G.round(center());m.zoom=e.zoom
    }
    const x=C.saveSurvey(e.s.id,e.x.id,m,e.rev,action)
    e.rev=x.survey.revision;e.x=x;e.m=C.survey(e.s,x)
    dismiss();redraw()
  }
  function save(f){
    const fd=new FormData(f),m=A.copy(e.m),id=e.item?.id||A.uid()
    const pointInputs=Array.from(document.querySelectorAll('[data-vertex]'))
    const pts=e.points.map((p,k)=>pointInputs[k]&&pointInputs[k].value!==xy(p)?coord(pointInputs[k].value):p)
    if(e.mode==='field'){
      if(!pts.length)throw Error('请先在地图上点选场地位置。')
      const field={id,sport:Number(fd.get('sport')),name:fd.get('name'),meet:fd.get('meet'),open:fd.has('open'),formats:fd.getAll('format').map(Number),point:pts[0]}
      if(e.item)m.fields[m.fields.findIndex(x=>x.id===id)]=field
      else m.fields.push(field)
    }else{
      if(pts.length<3)throw Error('请在地图上标出至少 3 个顶点。')
      if(e.mode==='boundary')m.boundary=pts
      else{
        const area={id,name:fd.get('name'),pts}
        if(e.item)m.areas[m.areas.findIndex(x=>x.id===id)]=area
        else m.areas.push(area)
      }
    }
    store(m)
    toast('已保存草稿，预览启用后学生可见')
  }
  function preview(){
    if(e.mode&&e.mode!=='test')throw Error('请先保存正在编辑的标注。')
    if(!e.m.fields.length&&!e.m.areas.length)throw Error('请先绘制跑区或标注场地。')
    const m=G.diagram(e.m),v=(e.x.survey?.version||0)+1
    m.name=C.title(e.x)
    modal('启用 GPS 地图',`<div class="cm-form"><div class="cm-release-head"><h3>${esc(e.s.name)} · ${esc(m.name)}</h3>${ctx.chip('本机 V'+v)}</div>
      <div class="cm-preview">${V.plane(m,{pins:true})}</div>
      <p>上北下南 · 标注相对位置示意</p>
      <dl class="cm-dl"><div><dt>GPS 跑区</dt><dd>${esc(m.areas.map(a=>a.name).join('、')||'未划定，定位跑只计个人')}</dd></div>
      <div><dt>区内里程</dt><dd>${m.areas.length?e.pilot?'全程在塑胶田径场内':'至少 '+e.s.rule.coverage+'%':'未启用'}</dd></div>
      <div><dt>场地</dt><dd>${m.fields.length?m.fields.filter(f=>f.open).length+' 个开放场地，将替换示意图场地列表':'保留原有示意图场地'}</dd></div></dl>
      ${ctx.note('仅供同一浏览器试用。启用后新开始的户外跑会使用此版本，已有记录不变。影像和参考轮廓未经实地校准，不作为正式成绩依据。')}
      <div class="cm-actions">${button('close','继续编辑')+main('publish','确认本机启用','Check')}</div></div>`,'f-modal cm-modal cm-preview-sheet')
  }
  function publish(){
    store(e.m,'publish')
    C.select(e.s.id,e.x.id)
    const live=e.x.survey.live
    modal('已同步到学生端',`<div class="cm-form"><div class="cm-card-icon">${icon('Check',26)}</div><h2>${esc(live.name)} · V${live.version}</h2>
      <p>${live.areas.length?'打开学生端可试判场内、场外和边界位置。点击「定位开跑」后才会读取位置。':'本次只启用场地。绘制并启用有效跑区后，学生可进行 GPS 试判。'}</p>
      <div class="cm-actions">${button('close','继续管理')+main('student','去学生端','ArrowRight')}</div></div>`,'f-modal')
  }
  function ask(k,type,id){
    if(e.mode&&e.mode!=='test')throw Error('请先保存或取消当前标注。')
    const info=k==='pause'?['停用当前版本？','学生下次开跑将不再使用此 GPS 跑区，已保存的运动不受影响。','确认停用']:
      k==='discard'?['撤销未启用的修改？','将还原至上次启用的版本。','确认撤销']:['移除该标注？','只更新草稿，已启用的地图不受影响。','移除']
    modal(info[0],`<div class="cm-form"><p>${info[1]}</p><div class="cm-actions">${button('close','取消')+main(['confirm',k,type||'',id||''].join(':'),info[2])}</div></div>`,'f-modal')
  }
  function confirm(k,type,id){
    if(k==='delete'){
      const m=A.copy(e.m)
      if(type==='boundary')m.boundary=[]
      else m[type+'s']=m[type+'s'].filter(x=>x.id!==id)
      store(m)
    }else store(null,k)
    toast(k==='pause'?'已停用 GPS 地图':'已更新草稿')
  }
  function locate(){
    modal('按坐标定位',`<div class="cm-form"><p>输入腾讯地图中的 GCJ-02 经纬度，或拖动地图找到学校。定位中心不会改变跑区。</p>
      <form class="cm-form" id="txLocate"><label>经度，纬度<input name="position" value="${xy(center())}" required></label>
      <span class="tx-error" id="txLocateError" role="alert"></span>
      <div class="cm-actions">${button('close','取消')}<button type="submit" class="f-btn f-primary">定位到这里</button></div></form></div>`,'f-modal')
  }
  const run={
    local:()=>connect('local'),connect:()=>connect('manual'),file:()=>$('#txFile').click(),paper:()=>disconnect(true),gate:()=>disconnect(false),
    plus:()=>zoom(1),minus:()=>zoom(-1),gain:()=>{resizeMap(e.gain===1?2:1);tools()},
    vector:()=>layer('vector'),satellite:()=>layer('satellite'),
    track:()=>{if(!e.paper&&!e.map)open(true);moveTo(G.track,16.4)},
    campus:()=>{if(!e.paper&&!e.map)open(true);resizeMap(1);tools();moveTo(G.campus,15.4)},
    reset:()=>focus(e.points.length?e.points:[...e.m.boundary,...e.m.areas.flatMap(a=>a.pts),...e.m.fields.map(f=>f.point)]),
    tab:k=>{e.tab=k;panel()},test:()=>start('test'),cancel:redraw,
    edit:start,seed:()=>start('area',null,true),undo:()=>{e.points.pop();progress();schedule()},clear:()=>{e.points=[];progress();schedule()},
    remove:i=>{e.points.splice(Number(i),1);progress();schedule()},
    vertex:i=>{e.points[i]=coord($('[data-vertex="'+i+'"]').value);progress();schedule()},
    delete:(type,id)=>ask('delete',type,id),pause:()=>ask('pause'),discard:()=>ask('discard'),confirm,
    preview,publish,close:dismiss,locate,student:()=>ctx.switchTo(e.x.survey.live.areas.length?'gps':'guide')
  }
  function report(err){
    const node=$('#txLocateError')||$('#txError')
    const message=/[\u4e00-\u9fff]/.test(err.message)?err.message:'地图操作暂未完成，请刷新后重试。'
    if(node)node.textContent=message
    else toast(message)
  }
  function init(api){
    ctx=api
    document.addEventListener('click',ev=>{
      const el=ev.target.closest('[data-tx]')
      if(!el||el.disabled||!e||!ctx.staff())return
      const [k,...args]=el.dataset.tx.split(':')
      if(!Object.hasOwn(run,k))return
      try{run[k](...args)}catch(err){report(err)}
    })
    document.addEventListener('submit',ev=>{
      const f=ev.target
      if(!e||!ctx.staff()||!['txEdit','txLocate'].includes(f.id))return
      ev.preventDefault()
      try{
        if(f.id==='txEdit')save(f)
        else{
          const p=coord(new FormData(f).get('position'))
          if(!e.paper&&!e.map)open(true)
          moveTo(p,16)
          dismiss()
        }
      }catch(err){report(err)}
    })
    document.addEventListener('change',ev=>{
      if(!e||!ctx.staff())return
      const el=ev.target
      if(el.id==='txSport'){$('#txFormats').innerHTML=formats(Number(el.value));schedule()}
      if(el.id==='txFile'&&el.files[0]){connect('file',el.files[0]);el.value=''}
    })
  }
  return {init,reset,render}
})()
