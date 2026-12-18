// 教师编辑、发布预览及学生端用同一套坐标绘图
const CampusView=(()=>{
  const C=CampusStore
  const sport=(n,size=18)=>n===0?icon('Footprints',size):`<svg aria-hidden="true" class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/>${n===1?'<path d="M3 11c6 1 10 4 11 10M11 3c0 5 6 10 10 10M5 5l14 14M5 19L19 5"/>':'<path d="M12 7.5l4.4 3.1-1.7 5.1H9.3l-1.7-5.1Z" fill="currentColor"/><path d="M12 7.5V3M7.6 10.6l-4.4-1M16.4 10.6l4.4-1M9.3 15.7l-3.2 3.4M14.7 15.7l3.2 3.4"/>'}</svg>`
  const badge=s=>`<i class="cm-glyph cm-s${s}">${sport(s)}</i>`
  const xy=(m,p)=>`left:${100*p[0]/m.width}%;top:${100*p[1]/m.height}%`
  const pts=points=>points.map(p=>p.join(',')).join(' ')
  const shape=(p,c,attr='')=>`<polygon points="${pts(p)}" stroke="${c}" stroke-linejoin="round" vector-effect="non-scaling-stroke" ${attr}/>`
  const artName=m=>m.art==='gps-plan'?'GPS 相对位置图':m.art==='llu-map'?'新校区示意图':m.art==='park'||m.art==='map'?'通用示意图':'本机上传底图'
  function plane(m,{mode='',focus='',edit='',points=[],probe=null,pins=true,tags=false,exclude='',student=false}={}){
    const ring=m.boundary||[]
    const attr=student?'data-act="cmField:':'data-cm="pick:'

    const drawing=edit==='area'||edit==='boundary'
    const drawColor=edit==='boundary'?'#315fab':'#007b54'
    const pin=(f,temp=false)=>{
      const hot=focus===f.id||temp
      const [x,y]=f.point
      const node=!temp&&(student||mode==='editor')?'button':'span'
      return `<${node} class="cm-dot cm-s${f.sport} ${hot?'active':''} ${f.open?'':'closed'} ${x>m.width*.57?'toleft':''} ${y<m.height*.11?'under':''}" style="${xy(m,f.point)}" ${node==='button'?`type="button" ${attr}${f.id}"`:''} title="${esc(f.name)}" aria-label="${esc(f.name)}">${sport(f.sport,16)}${hot||tags?`<b>${esc(f.name)}</b>`:''}</${node}>`
    }
    const svg=`<svg class="cm-ink" viewBox="0 0 ${m.width} ${m.height}" preserveAspectRatio="none" aria-hidden="true">
      ${ring.length?`<path d="M0 0H${m.width}V${m.height}H0Z M${ring.map(p=>p.join(' ')).join('L')}Z" fill-rule="evenodd" fill="#152d49" opacity=".28"/>${shape(ring,'#2c65a8','fill="none" stroke-width="2.5" stroke-dasharray="6 4"')}`:''}
      ${m.areas.filter(a=>a.id!==exclude).map(a=>shape(a.pts,a.color,`fill="${a.color}" fill-opacity="${focus===a.id?'.35':'.21'}" stroke-width="${focus===a.id?'4':'2.5'}"`)).join('')}
      ${drawing&&points.length?`<polyline points="${pts(points)}" fill="${drawColor}" fill-opacity=".22" stroke="${drawColor}" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>${points.length>2?`<line x1="${points[0][0]}" y1="${points[0][1]}" x2="${points.at(-1)[0]}" y2="${points.at(-1)[1]}" stroke="${drawColor}" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>`:''}`:''}
      </svg>`
    return `<div class="cm-plane ${edit?'placing':''}" style="aspect-ratio:${m.width}/${m.height};--cm-ratio:${m.width/m.height}" ${mode==='editor'?'id="cmPlane"':''}>
      <img src="${C.image(m)}" alt="${esc(m.name)} · ${artName(m)}" draggable="false">${svg}
      ${pins?(m.fields||[]).filter(f=>f.id!==exclude&&(!student||f.open)).map(f=>pin(f)).join(''):''}
      ${drawing?points.map((p,k)=>`<i data-cm-node="${k}" class="cm-node" style="${xy(m,p)};background:${drawColor}">${k===0?'1':''}</i>`).join(''):''}
      ${edit==='field'&&points[0]?pin({id:'temp',name:'标注位置',sport:probe||0,point:points[0],open:true},true):''}
      ${edit==='test'&&points[0]?`<i class="cm-test ${probe?'valid':''}" style="${xy(m,points[0])}">${icon(probe?'Check':'X',18)}</i>`:''}
    </div>`
  }
  const legend=()=>`<div class="cm-legend"><span><i></i>校区边界</span><span><i></i>有效跑区</span>${sports.map((s,k)=>`<span class="cm-s${k}">${sport(k,15)}${s.name}</span>`).join('')}</div>`
  return {plane,badge,sport,legend,artName}
})()

// 学生默认只读已发布图层，场地标识和匹配范围随所选校区改变
const CampusStudent=(()=>{
  const A=Academy,C=CampusStore,V=CampusView
  const current=(i=schoolId)=>C.current(A.school(i))
  const managed=()=>{const x=current();return !x||!!x.live.edited}
  const count=i=>C.visible(A.school(i)).length
  const schoolText=i=>{
    const x=current(i)
    return !x?'校区地图待发布':count(i)>1?count(i)+' 个校区 · '+x.live.name:C.locked(i,x.id)?'新校区 · 试点演示':x.live.edited?x.live.name+' · 已开放':i===schoolId?'当前学校':schools[i].grounds.join(' / ')
  }
  function tabs(){
    const list=C.visible(A.school(schoolId))
    return list.length<2?'':`<h3 class="cs-title">切换校区</h3><div class="cs-tabs">${list.map(x=>act('cmSite:'+x.id,esc(x.live.name),selected(x.id===current()?.id),pressed(x.id===current()?.id))).join('')}</div>`
  }
  function choose(id){
    if(Running.draft())return toast('请先完成当前运动，再切换校区')
    try{
      C.select(schoolId,id)
      resetPage();go(0);toast('已切换至'+current().live.name)
    }catch(e){toast(e.message)}
  }
  function strip(){
    const x=current()
    if(!x)return act('cmMap',icon('MapPinned',21)+'<span><b>校区地图待发布</b><small>个人跑步可正常记录</small></span>'+icon('ChevronRight',17,'push'),'cs-strip')
    if(!x.live.edited&&isLlu())return CampusGuide.strip()
    if(!x.live.edited&&count(schoolId)<2)return ''
    const m=x.live
    return act('cmMap',`<img src="${C.image(m)}" alt=""><span><b>${esc(m.name)} · 校园地图</b><small>${m.fields.filter(f=>f.open).length} 个开放场地　${m.areas.length} 个有效跑区</small></span>`+icon('ChevronRight',17,'push'),'cs-strip')
  }
  function waiting(){
    modal(current()?'本校区暂无有效跑区':'校区地图待发布',`<p>教师发布有效跑区后可体验校园跑。你可以先记录个人跑步，已有名册的同学也能绑定学籍。</p><div class="actions">${act('bind','绑定学籍','secondary')+act('nav:5','个人跑步','primary')}</div>${act('faculty','去教师端配置地图','link wide')}`)
  }
  function map(focus){
    const x=current()
    if(!x)return waiting()
    const m=x.live,fields=m.fields.filter(f=>f.open),chosen=fields.find(f=>f.id===focus)
    const previous=sheet.open&&sheet.classList.contains('cs-map')?sheet.scrollTop:0
    const rows=fields.map(f=>`<div class="cm-row ${f.id===focus?'current':''}">${act('cmField:'+f.id,V.badge(f.sport)+`<span><b>${esc(f.name)}</b><small>${sports[f.sport].name} · ${f.formats.map(n=>sports[f.sport].formats[n]).join(' / ')}</small></span>`,'cm-summary')+act('cmMeet:'+f.id,'找搭子'+icon('ChevronRight',14),'link')}</div>`).join('')
    modal('校园运动地图',`<div class="cs-meta"><h3>${esc(m.name)}</h3>${count(schoolId)>1?act('campus','切换校区'+icon('ChevronDown',14),'link'):'<small>地图 V'+m.version+'</small>'}</div>
      <div class="cs-art">${V.plane(m,{student:true,focus})}</div>${V.legend()}
      ${chosen?`<div class="cs-picked"><b>${esc(chosen.name)}</b>${act('cmMeet:'+chosen.id,'约'+sports[chosen.sport].name+icon('ArrowRight',15),'link')}</div>`:''}
      <div class="cs-run"><div><b>校园跑有效区域</b><small>${esc(m.areas.map(a=>a.name).join('、')||'尚未划定，暂只计个人运动')}</small></div>${m.areas.length?act('raceSetup','体验试跑','secondary'):act('nav:5','个人跑步','secondary')}</div>
      ${MapStudent.card(C.studentSchool(schoolId).rule)}<div class="cs-fields">${rows}</div>
      <p class="fine">${V.artName(m)} · V${m.version}。仅用于模拟试跑，未经实测，不能用于导航。场地用于约运动，确认成局后才显示集合点。</p>
      ${isLlu()?act('lluGuide','吕院校园指南','link wide'):''}`,'cs-map')
    if(previous)sheet.scrollTop=previous
  }
  function meet(id){
    const x=current(),f=x?.live.fields.find(v=>v.id===id&&v.open)
    if(!f){toast('场地已更新，请重新选择');return map()}
    query={...Matching.defaults(f.sport),start:query.start,date:query.date,fieldId:f.id,format:f.formats[0]}
    if(!managed()){
      if(isLlu()&&f.sport!==2)query.venue=x.live.fields.filter(v=>v.sport===f.sport).indexOf(f)
      delete query.fieldId
    }
    go(0);$('#matchPanel').scrollIntoView({block:'center'})
  }
  const options=q=>C.available(current(),q.sport,q.format)
  const target=q=>{const v=options(q);return v.find(f=>f.id===q.fieldId)||v[0]}
  function menus(q,filtering=false){
    const x=current()
    if(!x)return act('cmMap','学校暂未发布场地，查看说明','link cs-none')
    const list=options(q),active=target(q)
    q.fieldId=active?.id||''
    const change=filtering?'cmFilter:':'cmPlace:'
    const all=x.live.fields.filter(f=>f.sport===q.sport&&f.open)
    const formats=sports[q.sport].formats
    const row=!filtering&&(q.sport===2||!list.length&&all.length)?`<div class="cs-formats">${formats.map((v,k)=>act('cmFormat:'+k,v,selected(k===q.format),all.some(f=>f.formats.includes(k))?pressed(k===q.format):'disabled')).join('')}</div>`:''
    return `<div class="cs-choose">
      <div class="cs-label">${icon('MapPin',14)}<span>${esc(x.live.name)}</span>${filtering?'':act('cmMap','看地图'+icon('ChevronRight',14),'link push')}</div>
      ${row}
      <div class="cs-tabs">${list.map(f=>act(change+f.id,esc(f.name),selected(f===active),pressed(f===active))).join('')||`<small>${all.length?'此规格暂无开放场地，请更换条件。':'本校区暂无开放的'+sports[q.sport].name+'场地。'}</small>`}</div>
      ${filtering&&q.sport===2?`<p class="llu-capacity">${icon('Goal',17)} 每队 ${capacity(q)/2} 人，共 ${capacity(q)} 人</p>`:''}</div>`
  }
  function attach(q){
    const x=current()
    if(!x)return false
    if(!x.live.edited){
      const v=isLlu()?Luliang.venue(q):[campus().grounds[q.sport],campus().point[q.sport]]
      q.place=[v[0],v[1]]
      return true
    }
    const f=options(q).find(f=>f.id===q.fieldId)||(!q.fieldId&&target(q))
    if(!f)return false
    q.fieldId=f.id
    q.where=schoolId+'/'+x.id+'/'+f.id
    q.place=[x.live.name+' · '+f.name,f.meet]
    q.placeVersion=x.live.version
    return true
  }
  function valid(q){
    const x=current()
    return !!x&&(x.live.edited?q.where===schoolId+'/'+x.id+'/'+q.fieldId&&q.placeVersion===x.live.version&&options(q).some(f=>f.id===q.fieldId):!q.where)
  }
  function changed(){
    dismiss()
    query={...Matching.defaults(query.sport),start:query.start,date:query.date}
    reloadPanel()
    modal('场地已更新',`<p>当前校区、球场规格或开放状态发生变化，请重新选择场地。</p><div class="actions">${act('close','重新选择','secondary')+act('cmMap','查看地图','primary')}</div>`)
  }
  function info(q){
    if(q.place&&q.members)return q.place
    if(managed()){
      const f=target(q)
      return f?[current().live.name+' · '+f.name,f.meet]:['暂无开放场地','']
    }
    return isLlu()?Luliang.venue(q):[campus().grounds[q.sport],campus().point[q.sport]]
  }
  function shortcut(){
    const x=current()
    return !x?strip():act('cmMap',`<img src="${C.image(x.live)}" alt=""><span><b>校园运动地图</b><small>${esc(x.live.name)} · 查看有效跑区</small></span>`+icon('ChevronRight',19,'push'),'paper cs-strip')
  }
  Object.assign(actions,{
    cmMap:()=>map(),cmSite:choose,cmField:map,cmMeet:meet,
    cmPlace:id=>{query.fieldId=id;reloadPanel()},
    cmFilter:id=>{filter.fieldId=id;filterSheet()},
    cmFormat:n=>{query.format=n;query.need=Math.min(query.need,capacity(query)-1);reloadPanel()}
  })
  return {current,count,managed,schoolText,tabs,strip,map,waiting,menus,attach,valid,changed,info,shortcut,options}
})()
