// 个人运动独立于模拟匹配和预演。校园外显页不读取本模块的私有数据。
const Running=(()=>{
  const {dateKey,displayTime,km,pace,elapsed,combine,recent,pad,segments,metersInput}=RunStats
  const modes=['手动记圈','户外跑','室内跑']
  const names=[...modes,'手动补录']
  const moodList=['很轻松','刚刚好','有点累','很开心']
  const local={}
  const storeKey=()=> 'shaonianpao.personal.v1.'+schoolId+'.'+Academy.studentKey(Academy.school(schoolId))
  let mode=0,lapSize=400,interval,geoWatch=null,reader=null,lastGeo=0,generation=0,currentPace='',gpsText=''
  let range=2,selectedId='',mood='',warning=false
  const account=()=>{
    const key=storeKey()
    if(!local[key]){
      let stored
      try{stored=JSON.parse(localStorage.getItem(key))}catch{}
      local[key]=stored&&Array.isArray(stored.records)?stored:{records:[],active:null}
      const active=local[key].active
      if(active){
        active.since=null
        // 未获准保存的轨迹不会写入草稿。重开后只展示有采样的片段
        if(active.mode===1&&active.meters>0)active.trackRestarted=true
      }
    }
    return local[key]
  }
  const draft=()=>account().active
  const rows=()=>account().records
  const now=()=>Date.now()
  function persist(){
    const db=account(),r=db.active
    // 暂存经过的时间和分段。重新打开后保持暂停，不补算离开页面的时长。
    const active=r?{...r,used:elapsed(r,now()),since:null,points:[]}:null
    try{
      localStorage.setItem(storeKey(),JSON.stringify({records:db.records,active}))
      warning=false
      return true
    }catch{
      if(!warning)toast('本地存储不可用，请在关闭前导出跑步数据')
      warning=true
      return false
    }
  }
  const dateTime=d=>pad(d.getHours())+':'+pad(d.getMinutes())
  const titleDate=d=>d.date.replaceAll('-','.')+'　'+d.start
  const visibleKm=m=>m>0&&m<10?Math.round(m)+' 米':km(m)+' km'
  function show(html,cls=''){
    dismiss()
    $('#app').innerHTML=`<main class="runner-page ${cls}">${html}</main>`
    window.scrollTo(0,0)
  }
  function head(title,back='nav:5',right=''){
    return `<div class="run-bar">${act(back,icon('ChevronLeft',25),'run-back','aria-label="返回"')}<h1>${title}</h1><div>${right}</div></div>`
  }
  const newButton=()=>act('rManual',icon('Plus',17)+'补录','link')
  function summary(){
    const total=combine(rows())
    return act('runHistory',icon('Activity',24)+`<span><b>个人跑步记录</b><small>${total.count?'累计 '+km(total.meters)+' 公里 · '+total.count+' 次 · '+displayTime(total.ms):'计时、记圈和补录 · 仅自己可见'}</small></span>`+icon('ChevronRight',19,'push'),'paper run-shortcut')
  }
  function chart(week){
    const max=Math.max(100,...week.days.map(d=>d.meters))
    return `<div class="seven" role="img" aria-label="${week.days.map(d=>d.date+' '+km(d.meters)+'公里').join('，')}">${week.days.map(d=>`<div class="${d.count?'trained':''}" title="${d.date} · ${km(d.meters)} km"><i><b style="height:${d.count?Math.max(8,100*d.meters/max):0}%"></b></i><span>${d.label}</span></div>`).join('')}</div>`
  }
  function home(){
    const r=draft(),week=recent(rows())
    if(r){mode=r.mode;if(r.mode===0&&!r.training&&[200,250,300,400].includes(r.unit))lapSize=r.unit}
    const note=['每跑完一圈，点一次记圈。可随时暂停。',window.isSecureContext&&navigator.geolocation?'同意定位后测距。坐标不上传，离开前台自动暂停。':'此环境无法定位，可先计时并在结束时补录里程。','按实际时间计时，结束时填入跑步机上的公里数。'][mode]
    const settings=mode===0?`<div class="lap-length"><span>每圈</span>${[200,250,300,400].map(n=>act('rLength:'+n,n+' 米',selected(n===lapSize),pressed(n===lapSize))).join('')}</div>`:
      `<div class="run-method">${icon(mode===1?'Navigation':'Timer',16)}${mode===1?'按定位测距 · 不向搭子分享':'只计时 · 无需定位'}</div>`
    return `<section class="run-home">
      <div class="line run-heading"><h1>跑步</h1>${act('runHistory',icon('History',18)+'跑步记录'+icon('ChevronRight',15),'link push')}</div>
      ${Race.summary()}
      <div class="paper start-card">
        <div class="mode-list">${modes.map((name,i)=>act('rMode:'+i,name,selected(i===mode),pressed(i===mode)+(r?' disabled':''))).join('')}</div>
        ${!r?Training.credit(mode):''}
        <div class="start-field">${pic(schoolPicture(),'field-sky')}
          ${act(r?'rOpen':'rStart',icon(r?'Timer':'Play',26,r?'':'solid')+'<b>'+(r?'继续跑步':mode===1?'定位开跑':'开始跑步')+'</b>','start-control')}
        </div>
        ${r?`<div class="run-draft"><b>已暂停 · ${visibleKm(r.meters)} · ${displayTime(r.used)}</b>${act('rOpen','查看','link')}</div>`:settings}
        <p class="run-note">${icon(r?'Timer':mode===1?'ShieldCheck':'Info',15)}<span>${r?r.trackRestarted?'上次保存的里程和时间已恢复。重新定位后只显示新的轨迹片段。':'有一次未完成的运动。恢复后可继续、结束或放弃。':note}</span></p>
      </div>
      ${Training.shortcuts()}
      <div class="paper mileage">
        <div><span>近 7 天跑量 <small>· 公里</small></span>
          <strong>${km(week.meters)}</strong>
          <p>${week.count} 次　<span>${displayTime(week.ms)}</span></p>
        </div>${chart(week)}
      </div>
      ${CampusRoutes.shortcut()}
      <div class="run-extra">
        ${act('sync',pic('shoe')+'<span>同频跑<small>同一时间集合</small></span>','paper')}
        ${act('mood',pic('sun')+'<span>情绪跑<small>按心情选节奏</small></span>','paper')}
      </div>
      <div class="line latest-head"><h2>最近跑步</h2>${newButton()}</div>
      ${rows().length?recordButton(rows()[0]):'<p class="no-personal">保存第一条跑步记录后，就能在这里看到。</p>'}
    </section>`
  }
  function planned(training,m){
    if(draft())return live()
    mode=m
    // 训练的 200 米分段和同频圈长只对本次生效
    start(training)
  }
  function start(training=null){
    if(draft())return live()
    const d=new Date(now())
    const r=account().active={
      id:'r'+d.getTime()+'-'+Math.random().toString(36).slice(2,10),date:dateKey(d),start:dateTime(d),mode,unit:mode===0?(training?training.kind==='test'?200:400:lapSize):mode===1?1000:0,
      training,meters:0,used:0,since:d.getTime(),marks:[],points:[],partial:false,inside:0,campus:Race.snapshot()
    }
    reader=Precision.gps(r.campus.rule.geo)
    MapStudent.begin(r)
    currentPace=''
    gpsText='正在获取定位…'
    persist();live()
    if(r.mode===1)watch()
  }
  function stopWatch(){
    generation++
    if(geoWatch!=null){navigator.geolocation.clearWatch(geoWatch);geoWatch=null}
    reader?.reset();currentPace=''
  }
  function checkSignal(r){
    if(r.mode!==1||r.since==null||r.locationDenied||!r.fixAt||now()-r.fixAt<=12000)return
    r.partial=true
    MapStudent.signal(r,'lost')
    gpsText='定位已中断，等待恢复。断点不补算里程'
    currentPace=''
  }
  function watch(){
    const r=draft()
    if(!r||r.mode!==1||r.since==null)return
    stopWatch()
    if(!reader)reader=Precision.gps(r.campus?.rule.geo)
    MapStudent.signal(r,'wait')
    gpsText='定位中，已开始计时'
    r.fixAt=now()
    r.locationDenied=false
    const mark=generation
    if(!window.isSecureContext||!navigator.geolocation){
      gpsText='当前环境不支持定位，结束时可补录里程'
      MapStudent.signal(r,'off')
      r.partial=true;paint();return
    }
    let sampleTime=elapsed(r,now())
    const onPosition=pos=>{
      if(mark!==generation||r.since==null||r!==draft())return
      const t=elapsed(r,now())
      const fix=reader.point(pos,now()-pos.timestamp)
      if(fix.status==='ignore')return
      if(fix.status==='weak'||fix.status==='jump'){
        MapStudent.signal(r,'weak')
        gpsText=pos.coords.accuracy>12?'定位误差超过 12 米，等信号稳定后再测距':'信号不稳，已忽略异常点'
        currentPace='';paint();return
      }
      checkSignal(r)
      r.fixAt=now()
      MapStudent.fix(r,fix)
      if(fix.status==='still'){
        gpsText='定位正常 · 正在确认位移'
        currentPace='';paint();return
      }
      const before=r.meters
      if(fix.gap)r.partial=true
      r.inside=(r.inside||0)+(fix.inside||0)
      r.meters+=fix.distance
      if(fix.status==='ok'){
        RunStats.splitTimes(r.marks,before,r.meters,sampleTime,t)
        if(t>sampleTime)currentPace=pace(t-sampleTime,fix.distance)
      }else currentPace=''
      r.points.push([fix.x,fix.y,fix.status==='anchor'?1:0,Math.round(r.meters),t])
      sampleTime=t
      lastGeo=now()
      gpsText='定位正常 · 误差约 '+Math.ceil(pos.coords.accuracy)+' 米'
      paint()
    }
    const onError=e=>{
      if(mark!==generation||r.since==null||r!==draft())return
      gpsText=e.code===1?'未授权定位，结束时可补录里程':'暂未获取位置，正在重试'
      if(e.code===1){r.locationDenied=true;stopWatch()}
      MapStudent.signal(r,e.code===1?'off':'lost')
      r.partial=true;currentPace='';paint()
    }
    try{geoWatch=navigator.geolocation.watchPosition(onPosition,onError,{enableHighAccuracy:true,maximumAge:0,timeout:16000})}
    catch{onError({code:1})}
    paint()
  }
  // 本地只绘制相对于起点的轨迹，不调用地图服务。断开的片段不跨暂停连线。
  function pathPlot(points){
    if(points.length<2)return ''
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity
    for(const [x,y] of points){minX=Math.min(x,minX);maxX=Math.max(x,maxX);minY=Math.min(y,minY);maxY=Math.max(y,maxY)}
    const scale=Math.min(295/Math.max(1,maxX-minX),121/Math.max(1,maxY-minY))
    const path=points.map(([x,y,move],i)=>[(170+(x-(minX+maxX)/2)*scale).toFixed(1),(78-(y-(minY+maxY)/2)*scale).toFixed(1),i===0||move?'M':'L'])
    const mark=([x,y],color)=>`<circle cx="${x}" cy="${y}" r="6" fill="${color}" stroke="#fff" stroke-width="3"/>`
    const line=path.map(([x,y,m])=>m+x+' '+y).join(' ')
    const scaleM=[10000,5000,2000,1000,500,250,100,50,25,10,5,2,1].find(n=>n*scale<=70)||1
    const ticks=points.map((p,i)=>{
      if(i===0||!p[3]||Math.floor(p[3]/1000)===Math.floor(points[i-1][3]/1000))return ''
      const [x,y]=path[i]
      return `<g transform="translate(${x} ${y})"><circle r="8" fill="#125942" stroke="#fff" stroke-width="2"/><text fill="white" y="3" text-anchor="middle" font-size="9">${Math.floor(p[3]/1000)}</text></g>`
    }).join('')
    return `<div class="route-plot"><svg viewBox="0 0 340 156" aria-label="本次跑步相对轨迹"><path d="${line}" stroke="white" stroke-width="8" fill="none"/><path d="${line}" fill="none" stroke="#00965c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>${ticks}${mark(path[0],'#00965c')}${mark(path.at(-1),'#f38e37')}
      <path d="M14 141v5h${scale*scaleM}v-5" fill="none" stroke="#377e62" stroke-width="1.5"/><text x="14" y="137" fill="#28543f" font-size="10">${scaleM} 米</text>
      <text x="318" y="19" font-size="11" fill="#35624b">北</text><path d="M323 21l-6 14 6-4 6 4Z" fill="#35624b"/>
      <circle id="actualMarker" cx="0" cy="0" r="6" fill="#1874d1" stroke="#fff" stroke-width="3" visibility="hidden" data-scale="${scale}" data-x="${(minX+maxX)/2}" data-y="${(minY+maxY)/2}"/>
      </svg><small>GPS 相对轨迹 · 绿色起点 · 橙色终点</small></div>`
  }
  const countLabel=r=>r.training?.kind==='test'?'已记 '+r.marks.length+' / '+r.training.distance/200+' 段 · 每段 200 米':r.mode===0?'已完成 '+r.marks.length+' 圈 · 每圈 '+r.unit+' 米':r.mode===1?'户外跑 · GPS 测距':'室内跑 · 计时'
  function live(){
    const r=draft()
    if(!r)return go(5)
    clearInterval(interval)
    const paused=r.since==null,test=r.training?.kind==='test'
    const lap=act('rLap',icon('Flag',19)+(r.training?.kind==='test'?'记一段  +':'记一圈  +')+r.unit+' 米','lap-btn',paused?'disabled':'')
    const undone=act('rUndo',icon('Undo2',16)+'撤销','link grey','id="rUndo"')
    show(`<div class="run-bar">${act('rFold',icon('ChevronDown',26),'run-back','aria-label="暂停并收起"')}
      <h1>${esc(Training.label(r)||modes[r.mode])}</h1>${act('gpsInfo','判定中','race-state','id="gpsBadge" aria-live="polite"')}</div>
      <section class="run-focus">
        <div class="focus-hero">${pic(schoolPicture(),'field-sky')}
          <div class="focus-data"><small>${test?'用时 / 分秒':r.mode===2?'运动时长':'距离 / 公里'}</small>
            <strong id="runMain"></strong>
            <p id="runCaption">${countLabel(r)}</p></div>
        </div>
        <div class="live-stats"><div><b id="runOther"></b><small>${test?'已记距离 / 米':r.mode!==2?'运动时长':'开始时间'}</small></div>
          <div><b id="runAverage"></b><small>${r.mode===2?'运动日期':Training.quiet(r)?'配速已隐藏':'平均配速 / 公里'}</small></div></div>
        <div class="gps-qualification"><span class="state-pill ${paused?'pause':''}"><i></i>${paused?'已暂停':'跑步中'}</span><span id="gpsGrade"></span></div>
        ${Training.live(r)}
        <div class="live-private">${icon('LockKeyhole',15)}个人轨迹不向教师和同校搭子分享</div>
        ${r.mode===0?`<section class="laps-box"><div class="line" ${Training.done(r)?'hidden':''}>${lap}${undone}</div><div id="lastLaps"></div></section>`:
          r.mode===1?`<div id="runGPS"></div>`:`<div class="indoor-info">${icon('Info',19)}<p>结束后填入跑步机显示的公里数，即可计算平均配速。</p></div>`}
      </section>
      <div class="stop-pad">
        ${Training.done(r)?act('rUndo','撤销末段','secondary'):act(paused?'rResume':'rPause',icon(paused?'Play':'Pause',23,'solid')+(paused?'继续':'暂停'),'primary')}
        ${act('rEnd',Training.done(r)?'保存成绩':'<span class="stop-icon"></span>结束',Training.done(r)?'primary':'end-run')}
      </div>`,'live-run')
    paint(true)
    if(!paused)interval=setInterval(()=>paint(),250)
  }
  let savedAt=0,plotSize=-1
  function paint(force=false){
    const r=draft()
    if(!r||!$('#runMain'))return
    const ms=elapsed(r,now())
    checkSignal(r)
    Race.gpsLive(r,ms)
    Training.paint(r,ms)
    const indoor=r.mode===2,test=r.training?.kind==='test'
    $('#runMain').textContent=test?displayTime(ms).replace(/^00:/,''):indoor?displayTime(ms):km(r.meters)
    $('#runOther').textContent=test?r.meters:indoor?r.start:displayTime(ms)
    $('#runAverage').textContent=Training.quiet(r)?'—':indoor?r.date.slice(5).replace('-',' / '):pace(ms,Math.round(r.meters))
    $('#runCaption').textContent=countLabel(r)
    if(r.mode===0&&force){
      $('#rUndo').disabled=!r.marks.length
      $('#lastLaps').innerHTML=r.marks.length?r.marks.slice(-3).map((v,i)=>{
        const index=Math.max(0,r.marks.length-3)+i,t=v-(r.marks[index-1]||0)
        return `<div><span>第 ${index+1} ${r.training?.kind==='test'?'段':'圈'}</span><b>${displayTime(t)}</b><span>${Training.quiet(r)?'':pace(t,r.unit)+' / km'}</span></div>`
      }).reverse().join(''):r.training?.kind==='test'?'<p>到达 200 米标记时，点上方按钮记段</p>':'<p>跑完第一圈后，点上面的按钮记圈</p>'
    }
    if(r.mode===1){
      const gps=$('#runGPS')
      if(force||plotSize!==r.points.length){
        gps.innerHTML='<p id="fixText"></p>'+(GeoFence.isFence(r.campus?.rule.geo)?'<div id="geoLive"></div>':pathPlot(r.points))
        plotSize=r.points.length
      }
      MapStudent.paint(r,pathPlot)
      $('#fixText').textContent=r.since==null?'已暂停，定位已关闭':gpsText+(!Training.quiet(r)&&currentPace&&now()-lastGeo<12000?' · 当前 '+currentPace+'/km':'')
    }
    if(now()-savedAt>4000){savedAt=now();persist()}
  }
  function lap(){
    const r=draft()
    if(!r||r.since==null||r.mode!==0||Training.done(r))return
    const t=elapsed(r,now())
    if(t-(r.marks.at(-1)||0)<1000){toast(r.training?.kind==='test'?'请完成下一段后再记段':'请在完成下一圈后再记圈');return}
    r.marks.push(t);r.meters=r.unit*r.marks.length
    if(Training.done(r)){
      pause();r.used=t;persist();live();toast('已自动停表，可保存或撤销末段');return
    }
    persist();paint(true)
  }
  function undo(){
    const r=draft()
    if(r?.mode!==0||!r.marks.length)return
    const wasDone=Training.done(r)
    r.marks.pop();r.meters=r.unit*r.marks.length
    if(wasDone){persist();live();return toast('末段已撤销，点击继续可接着计时')}
    persist();paint(true)
  }
  function pause(){
    const r=draft()
    if(!r||r.since==null)return
    checkSignal(r)
    const end=now()
    r.used=elapsed(r,end);r.since=null
    if(r.campus)r.campus.stopped=end
    stopWatch();clearInterval(interval);persist()
  }
  function resume(){
    const r=draft()
    if(!r||r.since!=null||Training.done(r))return
    r.since=now()
    if(r.campus)delete r.campus.stopped
    persist();live()
    if(r.mode===1)watch()
  }
  function finish(){
    pause();live();mood=''
    form(false)
  }
  function discard(){
    modal('放弃这次跑步？',`<p>本次未保存的时间和里程会被清空，之前的记录不受影响。</p><div class="actions">${act('close','保留记录','secondary')+act('rDrop','确认放弃','end-run')}</div>`)
  }
  function clear(){
    stopWatch();clearInterval(interval);reader=null;MapStudent.clear();account().active=null
    persist()
  }
  // 记录表单和历史页
  function form(manual){
    const r=draft(),d=new Date()
    const route=!manual&&r.mode===1&&r.points.length>1
    const base=!manual&&r.meters?Number((r.meters/1000).toFixed(3)):''
    const note=manual?'按跑步机、手表或已有跑步记录填写。':
      r.training?.kind==='test'?'按已记分段保存。完整记段且未改里程才参与个人最佳。':r.mode===0?'可补上最后没有跑完的一圈。':'可按设备显示补录里程，也可以只保存时长。'
    modal(manual?'补录跑步':'结束跑步',`
      ${manual?`<div class="manual-row">
          <label>日期<input type="date" id="rDate" max="${dateKey(d)}" value="${dateKey(d)}"></label>
          <label>开始时间<input type="time" id="rTime" value="${dateTime(d)}"></label>
        </div>
        <div class="manual-row duration-row">
          <label>小时<input type="number" min="0" max="99" inputmode="numeric" id="rHours" placeholder="0"></label>
          <label>分钟<input type="number" min="0" max="59" inputmode="numeric" id="rMins" placeholder="00"></label>
          <label>秒<input type="number" min="0" max="59" inputmode="numeric" id="rSecs" placeholder="00"></label>
        </div>`:
        `<div class="finish-top"><small>${modes[r.mode]} · 已暂停</small><b>${displayTime(r.used)}</b>${Training.done(r)?'已完成':act('rResume',icon('Play',16)+'继续跑','link')}</div>`}
      <label class="distance-label">距离（公里）<input id="rDistance" type="text" autocomplete="off" inputmode="decimal" placeholder="例如 2.40" value="${base}" maxlength="7"></label>
      <p class="run-hint" id="rHint">${note}</p>
      ${route?`<label class="keep-route"><input type="checkbox" id="rKeep">保存${r.trackRestarted?'重新打开后的':''}相对轨迹，仅本机查看</label>`:''}
      <h3>跑完感觉怎么样？</h3>
      <div class="mood-result">${moodList.map((m,i)=>act('rMood:'+i,m,'option',pressed(false))).join('')}</div>
      <textarea id="rNote" maxlength="160" aria-label="跑步备注" placeholder="记下这次跑步（选填，仅自己可见）"></textarea>
      <p class="fine" id="rMessage" role="status"></p>
      ${act('rSave:'+(manual?1:0),'保存跑步记录','primary wide')}
      ${manual?'':act('rDiscard','放弃本次跑步','link plain-run grey')}`,'run-form')
    sheet.querySelectorAll('input').forEach(el=>el.addEventListener('input',()=>feedback(manual)))
    feedback(manual)
  }
  function values(manual){
    const r=draft()
    const meters=metersInput($('#rDistance').value)
    if(meters==null)return {error:'请输入 0 到 500 公里之间的数字，最多三位小数。'}
    if(manual){
      const [h,m,s]=['#rHours','#rMins','#rSecs'].map(id=>$(id).validity.valid?Number($(id).value):NaN)
      const ms=(h*3600+m*60+s)*1000
      if(![h,m,s].every(Number.isInteger)||!(ms>0))return {error:'请填写运动时长，分钟和秒各为 0 到 59。'}
      const date=$('#rDate').value,start=$('#rTime').value
      if(!date||!start||!$('#rDate').validity.valid||new Date(date+'T'+start).getTime()>Date.now())return {error:'请选择已经发生的日期和时间。'}
      if(!meters)return {error:'请补充这次跑步的距离。'}
      return {date,start,ms,meters,mode:3,marks:[],unit:0,id:'m'+now()+'-'+Math.random().toString(36).slice(2,8)}
    }
    if(!r||r.used<1000)return {error:'本次不足一秒，请继续跑步或放弃本次记录。'}
    const changed=meters!==Math.round(r.meters)
    const incomplete=r.mode===0&&meters<r.marks.length*r.unit
    if(incomplete)return {error:'距离小于已记圈数。请关闭此页，撤销多记的圈数。'}
    if(r.mode===0&&meters>r.meters&&r.marks.at(-1)===r.used)return {error:'最后一圈后没有额外计时，无法添加里程。'}
    const keepMarks=r.mode===0||!changed
    const points=$('#rKeep')?.checked?r.points:[]
    return {date:r.date,start:r.start,id:r.id,mode:r.mode,ms:r.used,meters,points,training:r.training,
      marks:keepMarks?r.marks:[],unit:r.unit,edited:changed,partial:r.partial,trackRestarted:r.trackRestarted}
  }
  function feedback(manual){
    const r=values(manual),label=$('#rMessage')
    label.textContent=r.error||(!r.meters?'仅保存运动时长，不计入平均配速。':'平均配速 '+pace(r.ms,r.meters)+' / 公里'+(r.edited?' · 自填里程':''))
    label.classList.toggle('warn',!!r.error)
    return r
  }
  function saveRecord(manual){
    const r=feedback(manual)
    if(r.error)return $('#rMessage').scrollIntoView({block:'center'})
    r.note=$('#rNote').value.trim()
    r.mood=mood
    if(!Race.record(r,manual?null:draft()))return toast('当前学籍已切换，请先恢复原身份')
    if(!rows().some(x=>x.id===r.id))rows().push(r)
    rows().sort((a,b)=>(b.date+b.start+b.id.slice(1)).localeCompare(a.date+a.start+a.id.slice(1)))
    if(!manual)clear()
    range=2
    const saved=persist()
    details(r.id)
    toast(saved?'跑步记录已保存':'仅在本页暂存，请及时导出')
  }
  function recordButton(r){
    return act('rDetails:'+r.id,`<span class="mini-sport">${icon(r.mode===3?'PencilLine':r.mode===1?'Navigation':'Activity',21)}</span>
      <span class="run-row"><b>${esc(Training.label(r)||names[r.mode])}　${r.meters?visibleKm(r.meters):'仅计时'}</b>
      <small>${titleDate(r)}</small></span><span class="run-row numeric push"><b>${displayTime(r.ms)}</b><small>${pace(r.ms,r.meters)} / km</small></span>${icon('ChevronRight',16)}`,'paper record-btn')
  }
  function filtered(){
    if(range===0)return recent(rows()).rows
    if(range===1)return rows().filter(r=>r.date.slice(0,7)===dateKey(new Date()).slice(0,7))
    return rows()
  }
  function history(){
    const list=filtered(),stats=combine(list)
    show(head('跑步记录','nav:5',newButton())+`<div class="mode-list">
      ${['近 7 天','本月','全部'].map((name,i)=>act('rRange:'+i,name,selected(range===i),pressed(range===i))).join('')}</div>
      <div class="paper record-total"><small>累计距离（公里）</small><strong>${km(stats.meters)}</strong>
        <div>${numbers([[stats.count,'跑步次数'],[displayTime(stats.ms),'总时长'],[stats.pace,'平均配速 / 公里']])}</div>
      </div>
      <div class="line history-head"><h2>运动明细</h2>${list.length?act('rExport',icon('Download',17)+'导出 CSV','link push'):''}</div>
      ${list.length?list.map(recordButton).join(''):`<div class="paper no-runs">${pic('sneaker')}<h2>${rows().length?'这个时段没有记录':'记录你的第一公里'}</h2><p>操场计圈、户外跑和室内跑都会记在这里。</p>${act('nav:5','去跑步','primary')}</div>`}
      <p class="run-hint history-foot">${warning?'本地存储不可用，请在关闭前导出。':'只保存在此浏览器。'}仅计时的运动计入总时长，不计入配速。预演与示例不计入个人跑量。</p>`,'history-page')
  }
  const numbers=items=>items.map(([n,label])=>`<span><b>${n}</b><small>${label}</small></span>`).join('')
  const chosen=()=>rows().find(r=>r.id===selectedId)
  function details(id){
    selectedId=id
    const r=chosen()
    if(!r)return history()
    const splits=segments(r),maximum=Math.max(1,...splits.map(s=>s.ms/s.meters))
    show(head('跑步详情','runHistory',act('rAskDelete',icon('Trash2',20),'run-delete','aria-label="删除记录"'))+
    `<div class="paper record-total record-focus">
       <small>${esc(Training.label(r)||names[r.mode])}　·　${titleDate(r)}</small>
       <strong>${r.meters?km(r.meters)+'<em> 公里</em>':'仅计时'}</strong>
       <div>${numbers([[displayTime(r.ms),'运动时长'],[pace(r.ms,r.meters),'平均配速 / 公里'],[r.meters?(r.meters*3600/r.ms).toFixed(1):'–','均速 km/h']])}</div>
     </div>
     <p class="run-hint origin-hint">${r.mode===3?'手动补录':r.edited?'时长来自计时 · 里程由本人填写':r.training?.kind==='test'?'手动记段 · 200 米 / 段':r.mode===0?'操场手动计圈 · '+r.unit+' 米 / 圈':r.mode===1?'GPS 估算里程'+(r.trackRestarted?' · 仅展示重开后的轨迹':'')+(r.partial?' · 存在信号中断':''):'室内计时'} · 仅本人可见</p>
     ${r.campusResult?'<div class="r-card"><div class="line">'+Race.tag(r.campusResult.pass)+'<p>'+esc(r.campusResult.reason)+'</p></div>'+act('raceLog','查看校园跑明细','link')+'</div>':'<p class="run-hint">个人运动已记录 · 本次不计入校园跑成绩</p>'}
     ${Training.details(r)}
     ${recordedMap(r)}
     ${splits.length?`<div class="paper pace-list"><h2>${r.mode===0&&r.training?.kind!=='test'?'分圈配速':'分段配速'}</h2>
       <div class="split-label"><span>距离</span><span>用时</span><span>配速 / 公里</span></div>
       ${splits.map((s,i)=>`<div class="split-row"><span>${i<r.marks.length?(i+1)+(r.mode===0?r.training?.kind==='test'?' 段':' 圈':' km'):'余 '+s.meters+' m'}</span><b>${displayTime(s.ms)}</b><b>${pace(s.ms,s.meters)}</b><i style="width:${Math.min(100,100*(s.ms/s.meters)/maximum)}%"></i></div>`).join('')}</div>`:''}
     ${r.mood||r.note?`<div class="paper my-note"><h2>跑后心情 ${r.mood?'<small>'+esc(r.mood)+'</small>':''}</h2><p>${esc(r.note)}</p></div>`:''}
     ${act('jCard:'+r.id,icon('ImageDown',18)+'生成运动明信片','link wide j-share')}
     <div class="actions"><button class="secondary" data-act="runHistory">全部记录</button><button class="primary" data-act="nav:5">完成</button></div>`,'history-page')
  }
  document.addEventListener('input',e=>{
    if(e.target.id!=='actualScrub')return
    const dot=$('#actualMarker'),sample=chosen()?.points?.[Number(e.target.value)]
    if(!dot||!sample)return
    const {scale,x,y}=dot.dataset
    dot.setAttribute('cx',170+(sample[0]-Number(x))*Number(scale))
    dot.setAttribute('cy',78-(sample[1]-Number(y))*Number(scale))
    dot.setAttribute('visibility','visible')
    $('#actualProgress').textContent=displayTime(sample[4])+'　·　'+visibleKm(sample[3])
  })
  function recordedMap(r){
    if(r.training?.kind==='test')return ''
    if(r.mode===0&&r.meters>0)return `<section class="paper measured-track"><div class="line"><h2>操场路线</h2><small class="push">手动记圈示意</small></div>
      <svg viewBox="0 0 340 138" role="img" aria-label="环形跑道示意"><rect x="8" y="8" width="324" height="122" rx="61" fill="#f2a183"/>
        <rect x="26" y="26" width="288" height="86" rx="43" fill="#9adaaa"/>
        <rect x="17" y="17" width="306" height="104" rx="52" stroke="#fff" stroke-width="8" fill="none"/>
        <path d="M171 121H69a52 52 0 0 1 0-104H271a52 52 0 0 1 0 104Z" stroke="#008858" fill="none" stroke-width="4"/>
        <path d="M159 10l12 7-12 7M183 114l-12 7 12 7" stroke="#008858" fill="none" stroke-width="4" stroke-linejoin="round"/>
        <path d="M214 112v18" stroke="#fff" stroke-width="5"/><circle cx="214" cy="121" r="7" fill="#f78a31" stroke="white" stroke-width="3"/>
        <text x="170" y="65" text-anchor="middle" font-weight="700" font-size="20" fill="#164534">${r.marks.length} 圈${r.meters>r.marks.length*r.unit?' + '+(r.meters-r.marks.length*r.unit)+' 米':''}</text>
        <text x="170" y="87" text-anchor="middle" font-size="13" fill="#236643">每圈 ${r.unit} 米</text></svg></section>`
    if(!r.points?.length)return ''
    return `<div class="paper measured-track"><div class="line"><h2>运动路线</h2><small class="push">仅本机可见</small></div>
        ${pathPlot(r.points)}
        <p id="actualProgress">拖动滑块回看沿途位置</p>
        <input type="range" min="0" max="${r.points.length-1}" value="${r.points.length-1}" id="actualScrub" aria-label="实际轨迹回看"></div>`
  }
  function askDelete(){
    const r=chosen()
    if(!r)return
    modal('删除跑步记录？',`<p>${titleDate(r)} 的个人记录和相关备注将从本机删除。已计入的宿舍跑量、校园跑判定和已导出文件会保留。</p><div class="actions">${act('close','保留','secondary')+act('rDelete','确认删除','end-run')}</div>`)
  }
  function exportRows(){
    const csv=[['日期','开始时间','项目','距离（米）','运动时长（秒）','平均配速（秒/公里）','手动里程','完整圈数','训练分段数'],
      ...filtered().map(r=>[r.date,r.start,r.training?.kind==='test'?r.training.distance+' 米训练':names[r.mode],r.meters,Math.floor(r.ms/1000),r.meters?Math.round(r.ms/r.meters):'',r.edited||r.mode===3?'是':'否',r.mode===0&&r.training?.kind!=='test'?r.marks.length:'',r.training?.kind==='test'?r.marks.length:''])]
    const url=URL.createObjectURL(new Blob(['\ufeff'+csv.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
    const link=document.createElement('a')
    link.href=url;link.download='少年跑-跑步记录-'+dateKey(new Date())+'.csv'
    document.body.append(link);link.click();link.remove()
    setTimeout(()=>URL.revokeObjectURL(url),10000)
    toast('导出仅含运动数据，不含轨迹、心情和备注')
  }
  Object.assign(actions,{
    rMode:i=>{if(!draft()){mode=i;refresh()}},rLength:n=>{if(!draft()){lapSize=n;refresh()}},
    rStart:()=>start(),rOpen:live,rLap:lap,rUndo:undo,rFold:()=>{pause();go(5)},rPause:()=>{pause();live()},
    geoStart:()=>{if(!draft())mode=1;start()},
    rResume:resume,rEnd:finish,rDiscard:discard,rDrop:()=>{clear();go(5)},
    runHistory:history,rRange:i=>{range=i;history()},rDetails:details,rManual:()=>{mood='';form(true)},
    rSave:saveRecord,rMood:i=>{
      mood=mood===moodList[i]?'':moodList[i]
      sheet.querySelectorAll('.mood-result button').forEach((btn,j)=>{btn.classList.toggle('selected',moodList[j]===mood);btn.setAttribute('aria-pressed',moodList[j]===mood)})
    },
    rExport:exportRows,rAskDelete:askDelete,rDelete:()=>{
      account().records=rows().filter(r=>r.id!==selectedId);persist();history();toast('已删除本次跑步记录')
    }
  })
  const onLeave=()=>{
    if(!$('#runMain')||!draft()||draft().since==null)return
    pause();live()
  }
  window.addEventListener('pagehide',onLeave)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&draft()?.mode===1)onLeave()
  })
  return {home,summary,draft,records:()=>rows().slice(),planned,checkpoint:persist}
})()
