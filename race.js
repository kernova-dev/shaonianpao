// 校园跑：体验路线沿校园图分段采样，真实户外跑只使用教师另设的定位围栏
const Race=(()=>{
  const A=Academy,C=CampusStore,data=()=>C.studentSchool(schoolId)
  const pilot=r=>r.school===Luliang.id&&(!r.map||r.map.id==='main')
  const mapKey=r=>[r.school,r.map?.id,r.map?.version,r.version].join('/')
  let shown=''
  let option={route:1,pace:360,start:1110},run=null,course=null,timer=0,pause=true,tickAt=0,receipt='',limitHit=false
  const activeKey=()=> 'trial.'+schoolId+'.'+A.studentKey(data())
  const me=s=>A.studentKey(s)
  const label=r=>A.km(r.min)+' km · '+A.mmss(r.fast)+' – '+A.mmss(r.slow)+'/km'
  function routePlan(i,r){
    if(r.map?.custom)return C.trials(r,Math.floor((i-8)/3))[(i-8)%3]
    if(pilot(r)&&i===7)return {title:Luliang.trialTitles[7],loop:true,legs:[{meters:400,path:Luliang.course},{meters:600,path:Luliang.exitPath}]}
    return CampusRoutes.describe(i,pilot(r))
  }
  const tag=(pass,caption)=>`<span class="grade-badge ${pass?'yes':'no'}">${icon(pass?'BadgeCheck':'Flag',16)}${caption||(pass?'校园跑达标':'未达标')}</span>`
  const bar=(value,total)=>`<div class="grade-progress"><i style="width:${Math.min(100,value/total*100)}%"></i></div>`
  const control=(code,text,attr='')=>act(code,text,'secondary',attr)
  const top=(title,back='nav:5',right='')=>`<div class="run-bar">${act(back,icon('ChevronLeft',23),'run-back','aria-label="返回"')}<h1>${title}</h1>${right||'<div></div>'}</div>`
  const viewer=(content,cls='')=>{
    dismiss()
    $('#app').innerHTML=`<main class="runner-page ${cls}">${content}</main>`
    window.scrollTo(0,0)
  }
  function summary(){
    const s=data(),r=s.rule,m=A.metrics(s,me(s)),saved=A.read(activeKey(),null)
    return `<section class="r-card r-school">
      <div class="line"><h2>${icon('Flag',18)}校园跑${isLlu()?' · 试点演示':''}</h2>${act('raceLog','记录'+icon('ChevronRight',14),'link push')}</div>
      <div class="line"><div><b>${!A.bound(s)?'未绑定学籍':!r.active?'本校暂停考核':label(r)}</b><p>学期 ${m.times} / ${r.quota} 次 · ${m.pending?m.pending+' 条待同步':A.selected(r).map(x=>x.name).join('、')}</p></div>
      ${act('raceSetup',saved?'继续试跑':'模拟试跑','primary push')}</div>${MapStudent.card(r)}</section>`
  }
  function setup(){
    const s=data(),r=s.rule,b=A.bound(s),saved=A.read(activeKey(),null)
    if(!r.map.ready)return CampusStudent.waiting()
    if(shown!==mapKey(r))option.route=r.map.custom?8:1
    shown=mapKey(r)
    const idx=r.map.custom?Math.max(0,Math.min(Math.floor((option.route-8)/3),r.areas.length-1)):0
    const plans=r.map.custom?C.trials(r,idx):[]
    const choices=r.map.custom?plans.map((v,j)=>8+idx*3+j):isLlu()?[1,7,3]:[1,3,2]
    if(!choices.includes(option.route))option.route=choices[0]
    const r0=option.route
    modal('体验校园跑',`<section class="race-config">
      <div class="race-school"><h3>${s.name} · ${isLlu()?'演示标准':'校园跑标准'} <em>V${r.version}</em></h3>
       ${r.map.custom?act('cmMap',icon('MapPin',15)+esc(r.map.name)+' · 地图 V'+r.map.version+icon('ChevronRight',15),'link'):''}
       <p>${r.active?label(r):'暂停考核 · 仅计个人'}<br>${A.stamp(r.start)} – ${A.stamp(r.end)}　每天最多 ${r.perDay} 次</p>
       <p>${isLlu()?'<strong>仅限塑胶田径场 · 须全程在场内</strong>':A.selected(r).map(z=>z.name).join('、')+' · 范围内至少 '+r.coverage+'%'}</p>
       ${b?act('bind',icon('UserRoundCheck',15)+esc(b.group)+' · 已绑定','link'):act('bind',icon('School',15)+'未绑定学籍，去绑定','link')}</div>
       ${MapStudent.card(r)}${saved?`<div class="race-resume"><b>有一次未完成的试跑</b><p>${saved.rule.map?esc(saved.rule.map.name)+' · 地图 V'+saved.rule.map.version+' · ':''}${saved.name} · ${A.km(saved.meters)} 公里</p><div class="actions">${act('raceDiscard','放弃','secondary')+act('raceResume','继续试跑','primary')}</div></div>`:
       `<div class="line"><h3>${isLlu()?'试跑场景':'选择路线'}</h3><small class="push">${isLlu()&&r0!==1?'含场外路段，整次仅计个人':'绿色阴影为有效区域'}</small></div>
        ${r.map.custom&&r.areas.length>1?`<div class="cs-tabs">${r.areas.map((a,j)=>act('raceTrack:'+(8+j*3),esc(a.name),selected(j===idx),pressed(j===idx))).join('')}</div>`:''}
        <div class="race-route">${makeMap(r,r0)}</div>
        <div class="race-options">${choices.map((id,j)=>act('raceTrack:'+id,r.map.custom?plans[j].title:(isLlu()?['田径场环跑','中途离场','东区场外']:['操场环跑','星月湖环线','穿越校园'])[j],selected(id===r0),pressed(id===r0))).join('')}</div>
        ${r.map.custom?`<p class="race-fine">按教师划定的边界生成测试轨迹，模拟里程不代表实地距离。${plans.length===1?'未找到合适的区外测试点。':''}</p>`:''}
        ${isLlu()?`<p class="llu-trial-hint">${r0===1?'每圈 400 米，场内跑满目标后还需满足配速等条件。':r0===7?'先在田径场跑一圈，再出场折返。含场外路段，整次仅计个人运动。':'弘智楼与弘礼楼之间的绿地小环线，全程在田径场外。'}</p>`:''}
        <div class="race-controls"><label>配速 / 公里<select id="trialPace">${[180,240,300,330,360,390,420,480,540,600,660,720].map(n=>`<option value="${n}" ${n===option.pace?'selected':''}>${A.mmss(n)}</option>`).join('')}</select></label>
        <label>模拟出发时间<input id="trialTime" type="time" value="${A.stamp(option.start)}"></label></div>
        <p class="race-fine">${isLlu()?'示意路线与标准仅供演示，未接入校方系统。':'使用虚构路线和加速时钟。'}保存后联动演示成绩与宿舍，不写入真实 GPS 记录。</p>
        ${act('raceGo',icon('Play',16,'solid')+'开始模拟跑','primary wide')}`}
      <div class="r-links">${act('raceLog','校园跑记录','link')+act('faculty','去教师端设置规则'+icon('ArrowUpRight',15),'link')}</div>
     </section>`,'race-setup')
    if(!saved){
      $('#trialPace').onchange=e=>{option.pace=Number(e.target.value)}
      $('#trialTime').onchange=e=>{if(e.target.value)option.start=A.minutes(e.target.value)}
    }
  }
  function polygons(r){
    return A.selected(r).map(z=>`<polygon points="${z.pts.map(p=>p.join(',')).join(' ')}" fill="#05b277" fill-opacity=".19" stroke="#0c8753" stroke-width="6" stroke-dasharray="13 9"/>`).join('')
  }
  function makeMap(r,i,live=false){
    const desc=routePlan(i,r)
    const route=(i===1?[desc.legs[0]]:desc.legs).map(l=>l.path).join(' ')
    const drawing=`<svg viewBox="0 0 ${r.map?r.map.width+' '+r.map.height:pilot(r)?'1080 1480':'1100 668'}" stroke-linecap="round" stroke-linejoin="round">
      ${polygons(r)}
      <path d="${route}" fill="none" stroke="white" stroke-width="29"/>
      <path d="${route}" fill="none" stroke="${live?'#32525b':'#f16b12'}" stroke-width="15"/>
      <path class="trail" fill="none" stroke="#ff741a" stroke-width="18"/>
      <g class="trail-marker" transform="translate(${route.match(/^M([\d.]+) ([\d.]+)/).slice(1).join(' ')})"><circle r="52" fill="#ff872858"/><circle r="29" fill="#ff7110" stroke="white" stroke-width="11"/></g>
     </svg>`
    if(r.map?.custom)return `<div class="race-map cs-route" style="aspect-ratio:${r.map.width}/${r.map.height};--ratio:${r.map.width/r.map.height}"><img class="race-base" src="${C.image(r.map)}" alt="${esc(r.map.name)}模拟试跑图">${drawing}</div>`
    if(pilot(r))return CampusGuide.map(i,'race-map',Luliang.trialTitles[i]+' · 仅塑胶田径场内有效',drawing)
    return `<div class="race-map">${pic('map','race-base','虚构校园路线')}${drawing}</div>`
  }
  // 分辨率 2 米，用每个子段与围栏交点的长度比例累计，不能把整段按终点归类
  function sample(rule,i){
    const plan=routePlan(i,rule),polys=A.selected(rule).map(z=>z.pts)
    const legs=i===1?[plan.legs[0]]:plan.legs,points=[]
    let total=0,inside=0,prev
    for(const leg of legs){
      const path=document.createElementNS('http://www.w3.org/2000/svg','path')
      path.setAttribute('d',leg.path)
      const len=path.getTotalLength(),n=Math.ceil(leg.meters/2)
      for(let j=0;j<=n;j++){
        const xy=path.getPointAtLength(j/n*len),p=[xy.x,xy.y]
        if(j>0){
          inside+=leg.meters/n*A.portion(prev,p,polys)
          total+=leg.meters/n
        }
        if(j>0||!points.length)points.push({p,inside,total})
        prev=p
      }
    }
    const loop=plan.loop
    function at(m){
      const laps=loop?Math.max(0,Math.ceil(m/total)-1):0
      const part=Math.max(0,Math.min(total,m-laps*total))
      let k=Math.min(points.length-1,Math.ceil(part/2))
      while(k>0&&points[k-1].total>part)k--
      while(k+1<points.length&&points[k].total<part)k++
      const last=points[k],first=points[Math.max(0,k-1)],f=(part-first.total)/(last.total-first.total||1)
      const coord=last.p.map((t,j)=>first.p[j]+(t-first.p[j])*f)
      const trail=points.slice(0,k).filter((p,i)=>i%3===0).map(({p})=>p.map(Math.round).join(' '))
      return {inside:laps*inside+first.inside+f*(last.inside-first.inside),coord,laps,path:'M'+trail.concat(coord.join(' ')).join(' L')}
    }
    return {at,total,loop}
  }
  function begin(resume){
    if(timer)return
    const s=data(),r=s.rule
    if(!resume){
      if(shown!==mapKey(r)){setup();return toast('地图或标准有更新，请再次确认')}
      if(!$('#trialTime')?.value)return toast('请填写出发时间')
      option.start=A.minutes($('#trialTime').value)
    }
    run=resume?A.read(activeKey(),null):{id:'sim-'+A.uid(),number:me(s),school:schoolId,date:A.day(),rule:A.copy(r),name:isLlu()?Luliang.trialTitles[option.route]:option.route===1?'操场环跑':routePlan(option.route,r).title,simulated:true,
      ...option,meters:0,inside:0,seconds:0,used:A.forDay(s,me(s),A.day()).length}
    if(!run||run.number!==me(s)||run.school!==schoolId)return setup()
    course=sample(run.rule,run.route)
    showRun()
    pause=false;limitHit=false;tickAt=performance.now()
    timer=setInterval(tick,200)
    advance(0)
    if(resume)toggle()
  }
  function showRun(){
    viewer(`<section id="simStage">
       <div class="race-top">${act('raceFold',icon('ChevronDown',23),'run-back','aria-label="暂停并收起"')}<b>校园跑 <em>模拟</em></b>
         ${act('raceTests','','race-state','id="trialBadge" aria-live="polite"')}</div>
       <div class="sim-map">${makeMap(run.rule,run.route,true)}<div class="race-pin">${icon('MapPin',14)}${run.name}</div><div id="lapNo"></div></div>
       <div class="sim-body"><div class="sim-distance"><small>本次距离 · 公里</small><b id="trialKm"></b></div>
        <div class="sim-stats"><div><b id="trialElapsed"></b><small>运动时长</small></div><div><b id="trialAvg"></b><small>平均配速 / km</small></div><div><b id="trialPct"></b><small>有效区域占比</small></div></div>
        <button type="button" data-act="raceTests" id="simCheck"></button>
        <div class="sim-adjust"><div class="line"><small id="trialRate">60 倍速演示</small>${act('raceBoost','+ 500 米','link push')+act('raceTarget','跑到目标','link')}</div>
         <div class="line sim-paces"><small>模拟配速</small>${[180,360,480,660].map(t=>act('raceSpeed:'+t,A.mmss(t),selected(run.pace===t),pressed(run.pace===t))).join('')}</div></div>
       </div>
       <div class="stop-pad">${act('raceToggle','','primary','id="trialToggle"')+act('raceFinish','<span class="stop-icon"></span>结束','end-run')}</div>
    </section>`,'live-run sim-run')
  }
  let written=0
  function advance(m){
    const before=run.meters
    const max=course.loop?Math.max(30000,run.rule.min+1000):course.total
    run.meters=Math.min(max,before+m)
    run.seconds+=(run.meters-before)*run.pace/1000
    if(run.meters>=max)pause=true
    const now=course.at(run.meters)
    run.inside=now.inside
    const result=A.grade(run.rule,run)
    $('#trialKm').textContent=A.km(run.meters)
    $('#trialElapsed').textContent=RunStats.displayTime(run.seconds*1000)
    $('#trialAvg').textContent=result.pace?A.mmss(Math.round(result.pace)):'—'
    $('#trialPct').textContent=Math.floor(result.ratio*100+1e-7)+'%'
    const title=result.pass?'校园跑达标':'未达标'
    if($('#trialBadge').textContent!==title)$('#trialBadge').innerHTML=tag(result.pass,title)
    $('#trialToggle').innerHTML=icon(pause?'Play':'Pause',21,'solid')+(pause?'继续':'暂停')
    $('#trialRate').textContent=pause?'已暂停':'60 倍速演示'
    $('#simCheck').className=result.pass?'ok':''
    $('#simCheck').innerHTML=`<span>${icon(result.pass?'CircleCheck':'Info',16)}<b>${esc(result.reason)}</b>${icon('ChevronRight',15,'push')}</span>${bar(run.meters,run.rule.min)}<small>目标 ${A.km(run.rule.min)} km · 个人 ${Math.floor(run.meters)} m · 校园跑 ${result.pass?Math.floor(run.meters):0} m</small>`
    $('.sim-map .trail').setAttribute('d',now.path)
    $('.sim-map .trail-marker').setAttribute('transform','translate('+now.coord.join(' ')+')')
    $('#lapNo').textContent=course.loop?'第 '+(now.laps+1)+' 圈':'单程路线'
    if(performance.now()-written>1000||pause||before===0){
      A.write(activeKey(),run);written=performance.now()
    }
  }
  function tick(){
    const t=performance.now(),dt=t-tickAt;tickAt=t
    if(pause||!run||sheet.open||document.hidden)return
    const goal=run.rule.min,inc=Math.min(dt,750)*60/run.pace
    if(!limitHit&&run.meters<goal&&run.meters+inc>=goal){
      limitHit=true;pause=true;advance(goal-run.meters)
      toast('已到距离目标，查看右上角是否达标')
    }else advance(inc)
  }
  function toggle(){pause=!pause;tickAt=performance.now();advance(0)}
  function stop(){
    clearInterval(timer);timer=0;pause=true
  }
  function steps(rule,row){
    const {tests}=A.grade(rule,row)
    return `<div class="grade-checks">${tests.map(([label,ok,desc])=>`<div class="${ok?'yes':'no'}">${icon(ok?'CircleCheck':'CircleMinus',17)}<b>${label}</b><span>${esc(desc)}</span></div>`).join('')}</div>`
  }
  function tests(){
    pause=true;advance(0)
    modal('本次校园跑判定',`${steps(run.rule,run)}<p class="race-fine">开跑时使用 V${run.rule.version} 标准。个人记录保留全部运动量，只有所有条件都满足才计入校园跑。</p>${act('close','知道了','primary wide')}`)
  }
  function finish(){
    if(!run)return
    pause=true;advance(0)
    if(run.meters<1)return modal('尚未跑满 1 米',`<div class="actions">${control('raceDiscard','放弃试跑')+act('close','继续','primary')}</div>`)
    const v=A.grade(run.rule,run)
    modal('结束模拟跑？',`${tag(v.pass)}<div class="grade-money"><div><b>${A.km(run.meters)}</b><small>个人运动 / km</small></div><div><b>${A.km(v.pass?run.meters:0)}</b><small>校园跑 / km</small></div></div>
    <p>${esc(v.reason)}</p><p class="race-fine">这是加速演示数据，只进入模拟账本和宿舍。真实个人记录不会混入试跑。</p>
    <div class="actions">${control('close','返回')+act('raceSave','保存试跑','primary')}</div>${act('raceDiscard','放弃试跑','link wide grey')}`)
  }
  function persistRace(){
    if(!run)return
    const r=run
    if(r.number!==me(data()))return toast('身份已改变，恢复原身份后再试')
    stop()
    const row=A.change(schoolId,s=>{
      const row=A.submit(s,r)
      HomeTeam.record(s,row)
      return row
    })
    A.write(activeKey(),null);run=null
    receipt=row.id
    detail(receipt)
  }
  const status=r=>r.status==='done'?r.pass?'已入账':'仅个人':r.status==='retry'?'等待重试':'待同步'
  function replay(r){
    const control=$('#trialScrub')
    if(!control)return
    const plan=sample(r.rule,r.route)
    const draw=()=>{
      const at=Number(control.value),now=plan.at(at)
      $('#runReceipt .trail').setAttribute('d',now.path)
      $('#runReceipt .trail-marker').setAttribute('transform','translate('+now.coord.join(' ')+')')
      $('#trialScrubText').textContent=(plan.loop?'第 '+(now.laps+1)+' 圈 · ':'')+Math.floor(at)+' 米'
    }
    control.oninput=draw;draw()
  }
  function detail(id){
    const s=data(),r=s.runs.find(x=>x.id===id&&x.number===me(s))
    if(!r)return log()
    receipt=id
    viewer(`${top('校园跑明细','raceLog',tag(r.pass))}
      <div class="r-card race-detail" data-status="${r.status}" id="runReceipt"><div class="line"><h2>${esc(r.name)}</h2><small class="push">${r.simulated?'模拟跑':'实跑'} · ${status(r)}</small></div>
       <p>${r.date}　${A.stamp(r.start)}　标准 V${r.rule.version}${r.rule.map?' · '+esc(r.rule.map.name)+(!r.simulated&&GeoFence.isFence(r.rule.geo)?' GPS V'+r.rule.geo.version:' 地图 V'+r.rule.map.version):''}</p>
      <div class="grade-money"><div><b>${A.km(r.meters)}</b><small>个人运动 / km</small></div><div><b>${A.km(r.pass?r.meters:0)}</b><small>校园跑 / km</small></div></div>
      <p class="reason">${esc(r.reason)}</p>
      ${r.simulated?makeMap(r.rule,r.route,true)+`<div class="replay-box"><div class="line">拖动回看模拟路线<b class="push" id="trialScrubText"></b></div>
        <input type="range" id="trialScrub" aria-label="回看模拟路线" min="0" step="any" max="${r.meters}" value="${r.meters}"></div>`:''}
      <div class="sim-stats"><div><b>${RunStats.displayTime(r.seconds*1000)}</b><small>运动时长</small></div><div><b>${A.mmss(Math.round(r.seconds*1000/r.meters))}</b><small>配速 / km</small></div><div><b>${Math.floor(100*r.inside/r.meters+1e-7)}%</b><small>区域内</small></div></div>
      ${steps(r.rule,r)}<p class="race-fine">${r.pass?r.status==='done'?'演示成绩已同步到本浏览器的教师工作台。':'已在本地保存，后台排队中。离开页面不会丢失本次演示结果。':'本次未计入校园跑成绩。'}</p></div>
      ${Review.link(r)}
      <div class="actions">${control('raceLog','全部明细')+act('nav:6','去看宠物','primary')}</div>
      ${act('faculty','进入教师工作台'+icon('ArrowUpRight',16),'link wide')}`,'history-page')
    replay(r)
  }
  function updateReceipt(){
    if($('#runReceipt')&&!sheet.open){
      const s=data(),r=s.runs.find(r=>r.id===receipt&&r.number===me(s))
      if(r&&$('#rvStatus')&&$('#rvStatus').dataset.state!==Review.status(r))$('#rvStatus').outerHTML=Review.link(r)
      if(r&&r.status!==$('#runReceipt').dataset.status){
        $('#runReceipt').dataset.status=r.status
        $('#runReceipt .line small.push').textContent=(r.simulated?'模拟跑':'实跑')+' · '+status(r)
        if(r.status==='done')$('#runReceipt .race-fine').textContent='演示成绩已同步到本浏览器的教师工作台。'
      }
    }
    if($('#schoolLog')&&!sheet.open){const y=scrollY;log();scrollTo(0,y)}
  }
  function log(){
    const s=data(),rows=s.runs.filter(x=>x.number===me(s)),v=A.metrics(s,me(s)),total=rows.reduce((n,r)=>n+r.meters,0)
    viewer(`${top('校园跑记录','nav:7')}<div class="r-card" id="schoolLog"><h2>我的学期进度</h2>
     <div class="grade-money"><div><b>${v.times} / ${s.rule.quota}</b><small>已入账次数</small></div><div><b>${A.km(v.meters)}</b><small>学期有效公里</small></div></div>${bar(v.times,s.rule.quota)}
     <p class="race-fine">含本学期模拟历史。下方记录含模拟试跑，共 ${A.km(total)} km，已计入校园跑 ${A.km(rows.reduce((n,r)=>n+(r.pass&&r.status==='done'?r.meters:0),0))} km。</p></div>
     <div class="r-feed">${rows.map(r=>act('raceDetail:'+r.id,`<span class="mini-sport">${icon(r.pass?'Flag':'Activity',20)}</span><span><b>${A.km(r.meters)} km · ${r.simulated?'模拟':'GPS'}</b><small>${r.date} ${A.stamp(r.start)}</small></span><span class="push">${Review.status(r)||status(r)}</span>${icon('ChevronRight',16)}`,'r-card')).join('')||'<p class="no-personal">还没有本机校园跑记录。</p>'}</div>
     ${act('raceSetup','去试跑','primary wide')}
     <div class="r-links">${act('queueOffline',s.offline?'恢复模拟网络':'模拟上传断网','link')+act('retryGrade','重试同步','link')}</div>`,'history-page')
  }
  const snapshot=()=>{
    const s=data(),n=me(s)
    const began=Date.now(),date=A.day(began),start=((began+8*3600000)%86400000)/60000
    return {number:n,rule:s.rule,used:A.forDay(s,n,date).length,began,date,start}
  }
  function reading(r,ms,edit=false){
    const c=r.campus||snapshot(),rule=c.rule
    const issue=r.mode!==1?'手动或室内跑不计校园跑':edit?'修改里程仅计个人':GeoFence.isFence(rule.geo)?MapStudent.issue(r,rule):isLlu(rule.school)?'田径场边界尚未实测，仅计个人运动':!rule.geo?'本校未配置实地定位围栏':r.partial?'定位存在中断，待核验':!r.meters?'等待有效位移':''
    const wall=Math.max(ms,(c.stopped??Date.now())-c.began)/1000
    return {id:r.id,number:c.number,rule,date:c.date||r.date,start:c.start??A.minutes(r.start),used:c.used,seconds:ms/1000,wall,inside:r.inside||0,meters:r.meters,issue,name:'户外定位跑',simulated:false}
  }
  function gpsLive(r,ms){
    const row=reading(r,ms),v=A.grade(row.rule,row)
    const badge=$('#gpsBadge')
    const text=row.issue?(r.mode===1&&row.rule.geo&&!r.exited&&!r.partial?'待核验':r.mode===1?'仅个人':'不计校园跑'):v.pass?'校园跑达标':'未达标'
    if(badge&&badge.textContent!==text)badge.innerHTML=tag(v.pass,text)
    const why=Training.quiet(r)&&!row.issue?'点击右上角查看判定':row.issue||v.reason
    if($('#gpsGrade')&&$('#gpsGrade').textContent!==why)$('#gpsGrade').textContent=why
  }
  function record(r,raw){
    const s=data()
    if(raw&&raw.campus&&raw.campus.number!==me(s))return false
    A.change(schoolId,state=>{
      // 个人表单按整米展示，参与宿舍和校园判定时仍取未经四舍五入的测距
      HomeTeam.record(state,raw?{...r,date:raw.campus?.date||r.date,meters:raw.meters}:r)
      if(raw?.mode===1&&raw.campus?.rule.geo&&r.meters>0){
        const row=reading(raw,r.ms,r.edited)
        row.meters=r.edited?r.meters:raw.meters
        const result=A.submit(state,row)
        r.campusResult={pass:result.pass,reason:result.reason}
      }
    })
    return true
  }
  Object.assign(actions,{
    raceSetup:setup,raceTrack:i=>{option.route=i;setup()},raceGo:()=>begin(false),raceResume:()=>begin(true),
    raceFold:()=>{pause=true;advance(0);stop();go(5)},
    raceTests:tests,raceBoost:()=>{pause=true;advance(500)},raceTarget:()=>{
      pause=true
      if(!course.loop&&run.rule.min>course.total)toast('这条单程路线短于目标，建议改选操场环跑')
      advance(Math.max(0,run.rule.min-run.meters))
    },raceToggle:toggle,raceSpeed:t=>{run.pace=t;document.querySelectorAll('.sim-paces button').forEach(b=>{const on=b.dataset.act==='raceSpeed:'+t;b.setAttribute('aria-pressed',on);b.classList.toggle('selected',on)})},
    raceFinish:finish,raceDiscard:()=>{stop();run=null;A.write(activeKey(),null);go(5)},raceSave:persistRace,raceDetail:detail,raceLog:log,
    queueOffline:()=>{A.change(schoolId,s=>{s.offline=!s.offline});if(!data().offline)A.sync(schoolId,true);log();toast(data().offline?'仅模拟成绩上传断网':'模拟网络已恢复')},
    retryGrade:()=>{A.sync(schoolId,true);log();toast(data().offline?'模拟断网中，稍后会自动重试':'同步队列已检查')},
    gpsInfo:()=>{const r=Running.draft();if(!r)return;const q=reading(r,RunStats.elapsed(r,Date.now()));modal('校园跑实时判定',steps(q.rule,q)+'<p class="fine">'+esc(q.issue||'按本次开跑时的标准实时更新。')+'</p>')}
  })
  function suspend(){if(timer&&run){pause=true;advance(0)}}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
  addEventListener('pagehide',suspend)
  return {summary,setup,reading,record,tag,updateReceipt,gpsLive,snapshot,sample}
})()
