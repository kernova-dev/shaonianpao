// 训练使用同一个个人计时器。预演、模拟校园跑不写入这里的个人统计
const Training=(()=>{
  const A=Academy,M=StudentModel,R=RunStats
  const goalKey=()=> 'weekly.'+socialKey()
  const readGoal=()=>A.read(goalKey(),{meters:0,paused:false})
  const time=ms=>R.displayTime(ms).replace(/^00:/,'')
  const label=r=>r.training?.title||''
  const done=r=>r.training?.kind==='test'&&r.marks.length>=r.training.distance/200
  const quiet=r=>r.training?.kind==='mood'&&[0,5].includes(r.training.index)
  let prepared=null,testDistance=800,targets={800:'04:00',1000:'05:00'}
  function readiness(){
    const s=CampusStore.studentSchool(schoolId),r=s.rule,u=A.bound(s),n=M.minute()
    const covered=GeoFence.isFence(r.geo)||(!isLlu()&&!r.map?.custom&&r.geo?.radius>0),used=u?A.forDay(s,u.number,A.day()).length:0
    const why=!u?'尚未绑定学籍':!r.active?'本校已暂停考核':!covered?'GPS 跑区未启用':
      used>=r.perDay?'今日次数已满':n<r.start||n>=r.end?'当前不在考核时段':
      !window.isSecureContext||!navigator.geolocation?'当前浏览器不支持定位':''
    return {why,s,r,u,covered,used}
  }
  function credit(mode){
    const {why}=readiness()
    const can=mode===1&&!why
    const text=mode===0?'手动记圈 · 不计校园跑':mode===2?'室内计时 · 不计校园跑':can?'可参与校园跑 · 全程定位判定':why+' · 仅计个人'
    return act('trCheck',icon(can?'BadgeCheck':'Info',16)+`<span>${text}</span><b>查看要求</b>`,'tr-credit '+(can?'good':''))
  }
  function check(){
    const {why,r,u,used,covered,s}=readiness()
    const area=isLlu()?'全程在塑胶田径场内':'区内里程至少 '+r.coverage+'%'
    modal('校园跑计入条件',`<div class="tr-check"><b>${esc(s.name)} · ${why||'可用户外定位跑'}</b>
      <p>只有户外跑满足以下标准，才能计入校园跑。未达标也可保存个人记录。模拟试跑只用于体验规则。</p>
      <div class="y-detail">${[['学籍',u?'已绑定':'未绑定'],['GPS 跑区',covered?r.geo.version?'已发布 · V'+r.geo.version:'圆形测试围栏':'未启用'],['有效范围',area],['时段',A.stamp(r.start)+' – '+A.stamp(r.end)],['距离','至少 '+A.km(r.min)+' km'],['每公里用时',A.mmss(r.fast)+' – '+A.mmss(r.slow)],['今日次数',used+' / '+r.perDay]].map(([a,b])=>`<p>${a}<b>${b}</b></p>`).join('')}</div>
      <p class="fine">暂停期间不补里程。定位中断或修改距离可能影响判定。手动记圈也能为宿舍贡献，补录和改过的里程不计入宿舍。</p>
      ${!u?act('bind','去绑定学籍','primary wide'):GeoFence.isFence(r.geo)?act('geoInspect','查看 GPS 跑区','primary wide'):act('raceSetup','体验模拟试跑','primary wide')}
      </div>`)
  }
  function shortcuts(){
    const w=M.week(Running.records()),g=readGoal(),done=g.meters&&w.meters>=g.meters
    const sub=g.paused?'已暂停 · 随心动一动':g.meters?(done?'本周已完成 · ':'')+A.km(w.meters)+' / '+g.meters/1000+' km':'已跑 '+A.km(w.meters)+' km · 去设置'
    return `<div class="tr-tools">
    ${act('trTest',icon('Timer',21)+'<span><b>体测备考</b><small>800 / 1000 米</small></span>'+icon('ChevronRight',14,'push'),'paper')}
    ${act('trGoal',icon('Target',21)+`<span><b>本周目标</b><small>${sub}</small></span>`+icon('ChevronRight',14,'push'),'paper')}</div>`
  }
  function goals(){
    const w=M.week(Running.records()),g=readGoal(),max=Math.max(1,...w.days.map(d=>d.meters))
    modal('本周目标',`<div class="tr-goal"><div class="tr-summary"><small>${w.start.slice(5)} 至 ${w.end.slice(5)} · 已运动 ${w.active} 天</small>
       <strong>${R.km(w.meters)} <small>km</small></strong>
       ${g.meters&&!g.paused?`<p>${w.meters>=g.meters?'目标达成，享受余下的时光':'距离本周目标还有 '+A.km(g.meters-w.meters)+' km'}</p>`:'<p>这周只看记录，不设压力。</p>'}
       <div class="tr-days">${w.days.map((d,i)=>`<div title="${d.date}"><small>${d.meters?R.km(d.meters):'–'}</small><div><i style="height:${d.meters?Math.max(5,d.meters*100/max):0}%"></i></div>周${'一二三四五六日'[i]}</div>`).join('')}</div></div>
       <p class="fine">每周一重新累计个人运动，含补录。目标可随时暂停，不影响校园跑成绩和宿舍规则。</p>
       <div class="y-form"><label>每周公里数<input id="goalKm" inputmode="decimal" maxlength="5" value="${g.meters?g.meters/1000:''}" placeholder="例如 5.0"></label></div>
       <div class="actions">${g.meters&&!g.paused?act('trRest','暂停目标','secondary'):''}${act('trSaveGoal',g.paused?'恢复目标':'保存目标','primary')}</div></div>`)
  }
  function saveGoal(rest){
    try{
      const meters=rest?readGoal().meters:M.goalFor($('#goalKm').value)
      const saved=A.write(goalKey(),{meters,paused:rest})
      dismiss();refresh();toast(!saved?'仅在本页临时保存':rest?'目标已暂停，个人记录照常保存':'本周目标已更新')
    }catch(e){toast(e.message)}
  }
  function canStart(){
    if(!Running.draft())return true
    modal('还有一次运动未保存',`<p>先处理上次暂停的运动，就可以开始新训练。</p>${act('rOpen','查看上次运动','primary wide')}`)
    return false
  }
  function test(d){
    if(!canStart())return
    if($('#trTarget'))targets[testDistance]=$('#trTarget').value.trim()
    if(d)testDistance=d
    const n=testDistance,best=M.best(Running.records(),n)
    const history=Running.records().filter(r=>r.training?.kind==='test'&&r.training.distance===n).slice(0,4)
    modal('体测备考',`<div class="tr-test"><div class="options">${[800,1000].map(x=>act('trTest:'+x,x+' 米','option '+selected(x===n),pressed(x===n))).join('')}</div>
     <div class="tr-summary"><small>${n} 米 · 个人最好用时</small>
     <strong>${best?time(best.ms):'– – : – –'}</strong><p>${best?'完成于 '+best.date:'完整记录每一段后，成绩会保存在这里。'}</p></div>
     <div class="y-form"><label>目标用时（分:秒）<input id="trTarget" type="text" maxlength="5" value="${esc(targets[n])}" placeholder="04:30"></label></div>
     <p id="trSplit" class="tr-split" role="status"></p>
     <p>在已知距离的跑道上，每 200 米点一次记段。第 ${n/200} 段自动停表，误触可撤销。仅作个人训练，不计入校园跑。</p>
     ${act('trBegin',icon('Play',18,'solid')+'开始 '+n+' 米计时','primary wide')}
     ${history.length?'<h3>最近训练</h3>'+history.map(r=>act('rDetails:'+r.id,'<span>'+r.date+' · '+r.start+'</span><b>'+time(r.ms)+(M.validTest(r)?'':' · 未完成')+'</b>'+icon('ChevronRight',15),'tr-item')).join(''):''}</div>`)
    const hint=()=>{
      try{
        const t=M.targetTime($('#trTarget').value)
        $('#trSplit').textContent='每 200 米约 '+time(Math.round(t/(n/200)/1000)*1000)+' · 共 '+n/200+' 段'
      }catch(e){$('#trSplit').textContent=e.message}
    }
    $('#trTarget').oninput=hint;hint()
  }
  function beginTest(){
    if(!canStart())return
    try{
      const n=testDistance,text=$('#trTarget').value.trim(),target=M.targetTime(text)
      targets[n]=text
      Running.planned({kind:'test',distance:n,target,title:n+' 米训练'},0)
    }catch(e){toast(e.message)}
  }
  function prepare(kind,index){
    if(!canStart())return
    let intro=''
    if(kind==='mood'){
      const [before,title,,,minutes]=moods[moodIndex]
      prepared={kind,title,before,index:moodIndex,minutes}
      intro=['跑步中隐藏配速，专心呼吸。','自由选择路线，保存时可选保留相对轨迹。','建议活动 12 分钟，到时会在屏幕上提醒你。','只显示运动数据，不显示约局提醒。','尝试 19 分钟完成 3 公里，按自己节奏调整。','不设距离目标，隐藏配速。'][moodIndex]
    }else{
      const room=kind==='room'?currentRoom():null
      if(kind==='room'&&(!room||room.status!=='active'||room.sport!==0))return
      if(room&&index==null)return modal('同频计时 · 选择状态',`<p>只记录自己的运动。约局伙伴看不到你的实时位置。</p><div class="efforts room-states">${profiles.map((p,i)=>act('trRoomProfile:'+i,pic(p.image)+p.name,'effort e'+i)).join('')}</div>`)
      const profile=room?index:db.profile,minutes=room?20:db.minutes
      const goal=plan({profile,minutes,team:[0]})[0].goal
      const venue=room?venueInfo(room)[0]:ground()
      prepared={kind:'sync',title:'同频跑',goal,initial:goal,minutes,before:profiles[profile].name,venue,room:room?.seed}
      if(room||db.chosen){
        const q=room||{date:db.wishDate,start:db.start}
        const at=M.at(q.date,q.start)
        if(Date.now()>=at&&Date.now()<at+minutes*60000)prepared.meetAt=at+minutes*60000
        else prepared.outside=true
      }
      intro=`${esc(venue)} · ${profiles[profile].name}，预计 ${goal} 圈。${prepared.meetAt?'按约定在 '+A.stamp(M.minute(prepared.meetAt))+' 集合。':'从现在起 '+minutes+' 分钟后集合。'}最后一起走 1 圈。${prepared.outside?'现在不在约定出发时段，仅开启自己的练习，约局时间不变。':''}`
    }
    const {why}=readiness()
    modal(prepared.title+' · 选择记录方式',`<div class="tr-mode"><p>${intro}</p>
      ${act('trGo:0',icon('Flag',23)+'<span><b>操场手动记圈</b><small>每圈 400 米 · 不计校园跑</small></span>'+icon('ChevronRight',17,'push'),'')}
      ${act('trGo:1',icon('Navigation',23)+`<span><b>户外定位跑</b><small>${why||'按校园跑标准实时判定'}</small></span>`+icon('ChevronRight',17,'push'),'')}
      <p class="fine">点击方式即开始计时。选择户外跑时才使用定位，请保持页面在前台。只记录实际运动，提醒仅在本页显示。</p></div>`)
  }
  function beginPlan(mode){
    if(!prepared||!canStart())return
    const t=prepared
    if(t.kind==='sync'){
      if(t.room&&!db.rooms.some(r=>r.seed===t.room&&r.status==='active'&&M.at(r.date,r.start+duration(r))>Date.now()))return toast('约局已过期，请重新选择')
      if(t.meetAt&&t.meetAt<=Date.now())return toast('约定集合时间已到，请重新选择')
      if(!t.meetAt)t.meetAt=Date.now()+t.minutes*60000
    }
    prepared=null
    Running.planned(t,mode)
  }
  function live(r){
    if(!r.training)return ''
    return `<section class="tr-live"><div><b id="trPhase" aria-live="polite"></b><span id="trPace"></span></div>
      ${r.training.kind==='sync'?act('trLess',icon('Minus',15)+'少一圈','secondary','id="trLess"'):''}</section>`
  }
  function paint(r,ms){
    const t=r.training,head=$('#trPhase'),text=$('#trPace')
    if(!t||!head)return
    let phase='',info=''
    if(t.kind==='test'){
      const n=r.marks.length,total=t.distance/200
      const gap=n?Math.round((r.marks.at(-1)-t.target*n/total)/1000):0
      phase=done(r)?'已完成 · 自动停表':'已记 '+n+' / '+total+' 段 · 剩 '+(t.distance-r.meters)+' 米'
      info='目标 '+time(t.target)+' · '+(n===0?'每 200 米约 '+time(Math.round(t.target/total/1000)*1000):gap===0?'与目标同步':(gap<0?'快 ':'慢 ')+Math.abs(gap)+' 秒')
    }else if(t.kind==='sync'){
      const {left,phase:name}=M.syncStage(t)
      phase=({free:'按自己的节奏',near:'准备回集合点',walk:'集合啦，最后一起走一圈',end:'同频计划已结束'})[name]
      info=(left>0?'距集合 '+time(left+999):'按实际运动记里程')+' · 个人计划 '+t.goal+' 圈'
      $('#trLess').disabled=left<=0||!t.goal||r.meters>(t.goal-1)*400
    }else{
      const left=t.minutes*60000-ms
      phase=t.index===5?'散步没有距离目标':left<=0?'建议时间已到，可以慢慢收尾了':t.title+' · 建议剩余 '+time(left+999)
      info=t.index===4?'3 公里挑战 · 还差 '+Math.max(0,Math.ceil(3000-r.meters))+' 米':t.before+' · '+(quiet(r)?'已隐藏配速':'按自己的节奏就好')
    }
    if(head.textContent!==phase)head.textContent=phase
    if(text.textContent!==info)text.textContent=info
  }
  function details(r){
    const t=r.training
    if(!t)return ''
    let detail=''
    if(t.kind==='test'){
      const ok=M.validTest(r),best=M.best(Running.records(),t.distance)
      const gap=Math.round((r.ms-t.target)/1000)
      detail=ok?('目标 '+time(t.target)+' · '+(gap===0?'与目标同步':(gap<0?'快 ':'慢 ')+Math.abs(gap)+' 秒')+(best?.id===r.id?' · 个人最佳':'')):'未完成全部原始分段，未计入个人最佳'
    }else if(t.kind==='sync')detail='出发时想'+t.before+' · 计划 '+t.goal+' 圈'+(t.goal<t.initial?' · 已减量 '+(t.initial-t.goal)+' 圈':'')
    else detail='出发时'+t.before+(r.mood?'，回来时'+r.mood:'')
    return `<div class="tr-result paper"><b>${esc(t.title)}</b><p>${esc(detail)}</p>${t.kind==='test'?act('trTest:'+t.distance,'查看备考记录'+icon('ChevronRight',14),'link'):''}</div>`
  }
  Object.assign(actions,{
    trCheck:check,trGoal:goals,trRest:()=>saveGoal(true),trSaveGoal:()=>saveGoal(false),
    trTest:test,trBegin:beginTest,trainSync:()=>prepare('sync'),trainRoom:()=>prepare('room'),
    trRoomProfile:i=>prepare('room',i),trainMood:()=>prepare('mood'),trGo:beginPlan,
    trLess:()=>{
      const r=Running.draft(),t=r?.training
      if(t?.kind!=='sync'||!t.goal||r.meters>(t.goal-1)*400||t.meetAt<=Date.now())return
      t.goal--;Running.checkpoint();paint(r,R.elapsed(r,Date.now()));toast('计划已减少一圈，集合时间不变')
    }
  })
  return {credit,shortcuts,label,done,quiet,live,paint,details}
})()
