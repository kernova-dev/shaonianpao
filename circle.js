// 少年跑 · 同校匿名运动
let query=Matching.defaults(0), filter={}, hubTab=0, pairingTimer=0, searchPool=[], selectedPool=0, activeSeed=0, reportIndex=-1
const spec = q=>sports[q.sport]
const schoolName = () => campus().name
const me = ()=>Matching.alias(db.serial+schoolId*100+1,0)
const who = (user,size=34)=>`<span aria-hidden="true" class="alias" style="width:${size}px;height:${size}px;color:${user.tone};background:${user.bg}">${icon(user.icon,Math.round(size*.58))}</span>`
const showTime = q=>clock(q.start)+' – '+clock(q.start+duration(q))
const modeText = q=>spec(q).formats[q.format]+' · '+spec(q).habits[q.habit]
const venueInfo=q=>CampusStudent.info(q)
const placedAt = room=>venueInfo(room).slice(0,2).join(' · ')
const currentRoom = ()=>db.rooms.find(r=>r.seed===activeSeed)
const inlineRule=()=>act('privacy',icon('CircleHelp',16)+'匹配规则','link grey push')
const wave = (label,cls='')=>`<span class="stamp ${cls}">${label}</span>`
function resetPage(){
  landmarks=mapSpots()
  landmarks[1].name=ground()
  query=Matching.defaults(0);hubTab=0;focusLandmark=2;moodIndex=0;soloMinutes=20;journal=0
  intention={wish:db.wish,slot:db.slot,date:db.wishDate}; filter={};currentLog=null;activeSeed=0;searchPool=[]
}
function schoolPicker(){
  modal('切换学校体验',`<p class="muted">每所学校都有自己的运动圈。选择一个模拟账号，体验不同学校的匹配、约局和好友。</p>
    ${CampusStudent.tabs()}
    <div class="school-list">${Academy.schoolOrder.map(i=>act('school:'+i,icon(schools[i].icon,24)+`<div><b>${esc(schools[i].name)}</b><small>${esc(CampusStudent.schoolText(i))}</small></div>`+
      icon(i===schoolId?'CircleCheck':'ChevronRight',19,'push'),'option '+selected(schoolId===i),pressed(schoolId===i))).join('')}</div>
    <p class="fine">${icon('ShieldCheck',16)} 吕梁学院场景参考公开资料，其余学校为虚构。演示账号、学籍和约局均为模拟。</p>`)
}
function changeSchool(id){
  if(id===schoolId)return dismiss()
  if(Running.draft())return toast('请先保存当前运动，再切换学校')
  save();schoolId=id;db=loadSession();resetPage();save();go(0)
  toast('正在体验'+campus().name+'的运动圈')
}
function privacy(){
  modal('同校匿名匹配',`<div class="steps">
    <div><b>只在本校找人</b><p>先核对学校、项目、人数和空闲时段，再看运动偏好。不会推荐外校同学。</p></div>
    <div><b>每场换个代号</b><p>其他同学看不到你的姓名、头像、宿舍和轨迹。双方都确认后才显示具体集合点，约局里可以发快捷消息。</p></div>
    <div><b>认识与否，由你决定</b><p>运动结束后，双方都想再约才成为常用搭子。你也能退出、屏蔽或举报。线下见面仍可能认出彼此。</p></div>
  </div><p class="fine">本机模拟同校身份和好友反馈，不实际核验学籍，不发送消息。代号不代表平台无法追溯违规行为。</p>
    ${act('duo',icon('UsersRound',18)+'双人匹配演示','primary wide')}`)
}
function matchPanel(){
  const q=query, s=spec(q)
  q.date||=StudentModel.appointmentDate(q.start)
  return `<section id="matchPanel" class="paper match-panel">
    <div class="line panel-top"><h2><span class="sync-logo">${icon('UsersRound',24)}</span>同校匹配</h2>
      <span class="anon-tag">${icon('ShieldCheck',15)} 匿名</span>${inlineRule()}
    </div>
    <div class="sport-grid" aria-label="选择运动">
     ${sports.map((item,i)=>act('sport:'+i,pic(item.image)+item.name+`<span>${icon('Check',12)}</span>`,'sport s'+i+' '+selected(q.sport===i),pressed(q.sport===i))).join('')}
    </div>
    <div class="line options-line">
      <div class="switch-role">
        ${act('role:0','我想加入',selected(!q.host),pressed(!q.host))}
        ${act('role:1',q.sport?'组局缺人':'组队找人',selected(q.host),pressed(q.host))}
      </div>
      ${act('filters:0',icon('Clock3',17)+Agenda.label(q)+' '+clock(q.start)+icon('ChevronDown',14),'match-select')}
      ${act('filters:1',icon('SlidersHorizontal',16)+(q.host?'缺 '+q.need+' 人 · '+s.formats[q.format]:modeText(q))+icon('ChevronDown',14),'match-select')}
    </div>
    ${CampusStudent.managed()?CampusStudent.menus(q):isLlu()?CampusGuide.venueButtons(q):''}
    <div class="line panel-end">
      <div class="match-as">${who(me(),34)}<span>本局代号 <b>${me().label}</b></span></div>
      ${CampusStudent.managed()&&!CampusStudent.options(q).length?act('cmMap','查看场地','primary match-start'):act('search',icon('Radar',21)+(q.host?'匹配 '+q.need+' 位同学':'开始匹配'),'primary match-start')}
    </div>
  </section>`
}
function reloadPanel(){
  const panel=$('#matchPanel')
  if(panel)panel.outerHTML=matchPanel()
}
function selectSport(i){
  if(i!==query.sport)query={...Matching.defaults(i),start:query.start,date:query.date,host:query.host}
  reloadPanel()
}
function optionsRow(list,sel,name){
  return `<div class="options grid${list.length}">${list.map((n,i)=>act(name+':'+i,n,'option '+selected(sel===i),pressed(sel===i))).join('')}</div>`
}
function filterSheet(){
  const q=filter,s=spec(q),cap=capacity(q)
  modal(s.name+'匹配条件',`<div class="line preset">
    ${pic(s.image)}<div><b>${q.host?'我来组局':'我想加入'} · ${s.name}</b><small>${schoolName()} · 本校匿名</small></div>
    ${act('flip',icon('ArrowLeftRight',15)+(q.host?'切换加入':'切换组局'),'link push')}
  </div>
    ${Agenda.times(q)}
  <h3>${q.sport?'比赛形式':'一起出发的人数'}</h3>
  ${optionsRow(s.formats,q.format,'format')}
  ${CampusStudent.managed()?CampusStudent.menus(q,true):q.sport===2?`<p class="llu-capacity">${icon('Goal',17)} ${venueInfo(q)[0]} · 每队 ${cap/2} 人，共 ${cap} 人</p>`:isLlu()?`<h3>在哪儿集合？</h3>${optionsRow(Luliang.venues[q.sport].map(v=>v[0]),Luliang.venueIndex(q),'filterVenue')}`:''}
  ${q.host?`<div class="line shortage"><div><b>还缺几人？</b><small>已有 ${cap-q.need} 人，凑齐 ${cap} 人</small></div><div class="stepper push">
    ${act('minus',icon('Minus',17),'','aria-label="少缺一人" '+(q.need===1?'disabled':''))}
    <b>${q.need}</b>${act('plus',icon('Plus',17),'','aria-label="多缺一人" '+(q.need>=cap-1?'disabled':''))}</div></div>`:''}
  <h3>${q.sport?'水平偏好':'运动节奏'}</h3>
  ${optionsRow(s.habits,q.habit,'habit')}
  <p class="info">${icon('Clock3',17)} ${showTime(q)}　${q.host?'已有 '+(cap-q.need)+' 人，还需 '+q.need+' 人':s.notes[q.habit]}</p>
  <div class="ag-apply">${act('apply','确定条件','primary wide')}</div>`,'filters')
}
function editFilter(){Agenda.begin()}
function withFilter(k,value){
  const scroll=sheet.scrollTop
  filter[k]=value;filter.need=Math.min(filter.need,capacity(filter)-1);filterSheet()
  sheet.scrollTop=scroll
}
function waiting(label,caption,action){
  modal(label,`<div class="finding"><div class="pulse">${who(me(),86)}</div><b>${campus().name} · ${spec(query).name}</b><p>${caption}</p></div>${act('close','取消','secondary wide')}`,'waiting')
  pairingTimer=setTimeout(action,matchMedia('(prefers-reduced-motion:reduce)').matches?50:950)
}
function startSearch(){
  if(Agenda.block(query))return
  Agenda.ensure()
  if(!CampusStudent.attach(query))return CampusStudent.changed()
  const existing=Matching.conflict(query,db.rooms)
  if(existing)return modal('这段时间已经有约了',`<p>${Agenda.label(existing)} ${showTime(existing)}，你有一场${spec(existing).name}约局。换个时段就可以继续匹配。</p>
    <div class="actions">${act('room:'+existing.seed,'查看约局','secondary')+act('filters','换个时间','primary')}</div>`)
  if(StudentModel.conflictFriend(query,db)){
    return modal('这段时间已经约了好友',`<p>${Agenda.label({date:db.wishDate})} ${clock(db.start)} 已经和${people[db.chosen].name}约好同频跑。试试其他时段。</p><div class="actions">${act('hub:1','查看约定','secondary')+act('filters','换个时间','primary')}</div>`)
  }
  searchPool=Matching.search(query,schoolId,db.blocked)
  selectedPool=0
  waiting('正在匿名匹配','只找本校、时间合适的同学…',result)
}
function matchSeed(){return schoolId*100+db.serial+1}
function result(){
  if(!CampusStudent.valid(query))return CampusStudent.changed()
  if(!searchPool.length){
    const next=slots.filter(t=>t!==query.start&&StudentModel.canBook({...query,start:t})&&!StudentModel.conflictFriend({...query,start:t},db)&&!Matching.conflict({...query,start:t},db.rooms)&&Matching.search({...query,start:t},schoolId,db.blocked).length)
      .sort((a,b)=>Math.abs(a-query.start)-Math.abs(b-query.start))[0]
    modal('暂时没凑齐',`<div class="empty-match">${pic('buddies')}<h3>${StudentModel.stamp(query)} 的${spec(query).name}还没匹配上</h3><p>只在${schoolName()}圈内寻找，不自动放宽人数和时间。</p></div>
      ${next?act('retry:'+next,'改到 '+clock(next)+' 再匹配','primary wide'):''}
      ${act('filters','修改匹配条件','link plain-run')}`)
    return
  }
  const q=query,s=spec(q),option=searchPool[selectedPool],known=q.host?capacity(q)-q.need:1
  const other=Matching.compose(q,schoolId,option,matchSeed()).members.slice(known)
  const name=q.sport===0?'跑步搭子':'一场'+s.name
  const copy=q.host?'找到 '+q.need+' 位同学，刚好凑齐！':'匹配到'+name+'！'
  const count=q.host?'已有 '+known+' 人 + 新搭子 '+q.need+' 人':'已有 '+other.length+' 人，还缺 1 人'
  modal(copy,`<div class="match-ticket">
      <div class="line match-kind">${pic(s.image)}<div><h2>${s.name} · ${s.formats[q.format]}</h2><p>${schoolName()} · ${s.habits[option.habit]}</p></div></div>
      <div class="ticket-row">${icon('Clock3',18)} ${Agenda.label(q)} ${showTime(q)}</div>
      <div class="ticket-row">${icon('MapPin',18)} ${venueInfo(q)[0]}<small>确认后显示集合点</small></div>
      <div class="ticket-row">${icon('UsersRound',18)} ${count}</div>
      <div class="ticket-people">${other.slice(0,5).map(o=>who(o,32)).join('')}<span>${other.length>1?other[0].label+' 等 '+other.length+' 人':other[0].label}</span></div>
      <p>${s.notes[option.habit]}</p>
    </div>
    <p class="fine">${icon('ShieldCheck',16)} 对方只看到「${me().label}」。本次为模拟匹配。</p>
    <div class="actions">${searchPool.length>1?act('swap','换一组','secondary'):act('filters','调整条件','secondary')}
      ${act('agree',q.host?'确认组局':'确认加入','primary')}</div>`)
}
function agree(){
  if(Agenda.block(query))return
  const choice=searchPool[selectedPool],q={...query}
  waiting('等待对方确认','演示中将模拟对方的选择，随时可以取消。',()=>{
    if(!CampusStudent.valid(q))return CampusStudent.changed()
    if(Agenda.block(q))return
    if(Matching.conflict(q,db.rooms)||StudentModel.conflictFriend(q,db))return startSearch()
    const room=Matching.compose(q,schoolId,choice,matchSeed())
    db.serial++;db.rooms.unshift(room);db.read=false
    save();showHub(0);roomSheet(room.seed)
  })
}

function showHub(tab){
  hubTab=tab;intention={wish:db.wish,slot:db.slot,date:db.wishDate};go(2)
}
function activityHub(){
  const first=header('我的约局',schoolName()+' · 和本校同学约好下一次见面。',act('nav:0',icon('Plus',17)+'找搭子','secondary'))
  const tabs=`<div class="line tabs hub-tabs">${['运动约局','好友意愿','常用搭子'].map((x,i)=>act('hub:'+i,x,selected(i===hubTab),pressed(i===hubTab))).join('')}</div>`
  return first+tabs+[roomList,buddies,connections][hubTab]()
}
function roomList(){
  const active=db.rooms.filter(r=>r.status==='active')
  const history=db.rooms.filter(r=>r.status!=='active')
  const friend=db.chosen?`<div class="paper event-card"><div class="line">${faces(db.team,36)}<span>${teamName(db.team)}</span></div>
    <h2>和${people[db.chosen].name}同频跑</h2><p>${StudentModel.stamp({date:db.wishDate,start:db.start})} · ${ground()}</p>${act('sync','选择运动状态','secondary wide')}</div>`:''
  const card=r=>{
    const s=spec(r)
    const label=r.status==='expired'?'已过期':r.status==='done'?'已结束':r.status==='left'?'已退出':r.here?'已到场':'已成局'
    return `<article class="paper event-card">
      <div class="line">${pic(s.image)}<h2>${s.name} · ${s.formats[r.format]}</h2>${wave(label,'push '+r.status)}</div>
      <p>${icon('Clock3',17)} ${Agenda.label(r)} ${showTime(r)}</p>
      <p>${icon('MapPin',17)} ${venueInfo(r)[0]}</p>
      <div class="line event-foot">${who(r.members[0],30)}我的代号 · ${r.members[0].label}
        ${r.status==='active'||r.status==='done'?act('room:'+r.seed,(r.status==='active'?'进入约局':'查看回忆')+icon('ChevronRight',16),'link push'):act('agRepeat:'+r.seed,'再约一次'+icon('ChevronRight',16),'link push')}</div></article>`
  }
  const zero=`<div class="paper blank">${pic('buddies')}<h2>${StudentModel.minute()<1260?'今晚':'明天'}，一起出门吗？</h2>
      <p>在本校圈子里找个跑步搭子，或给球队补个空位。</p>
      <div class="line">${sports.map((s,i)=>act('new:'+i,pic(s.image)+s.name,'secondary')).join('')}</div></div>`
  return (active.length||friend?`<div class="events">${friend}${active.map(card).join('')}</div>`:zero)+
    (history.length?`<h2 class="section-label">过往约局</h2><div class="events">${history.map(card).join('')}</div>`:'')
}
function roomSheet(seed){
  activeSeed=seed
  const r=currentRoom()
  if(!r||r.status==='left')return dismiss()
  if(r.status==='expired')return modal('这次约局已过期',act('agRepeat:'+seed,'再约一次','primary wide'))
  const done=r.status==='done',s=spec(r),me=r.members[0],first=r.members[r.known]
  const details=`<div class="room-summary">
    <div class="line match-kind">${pic(s.image)}<div><h2>${s.name} · ${s.formats[r.format]}</h2><p>${Agenda.label(r)} ${showTime(r)} · ${r.members.length} 人</p></div>${wave(done?'已结束':r.here?'已到场':'已成局','push')}</div>
    <div class="ticket-row">${icon('MapPin',16)} ${placedAt(r)}</div>
    <div class="line room-code">${who(me,28)}你是<b>${me.label}</b><small>仅本局可见</small></div></div>`
  if(done){
    return modal('运动结束啦',details+
      `<h3>下次还想一起吗？</h3><p class="muted">互相选择才会成为搭子，继续使用昵称，不交换真实资料。</p>
      <div class="requests">${r.members.slice(r.known).map((m,i)=>{
        const friend=db.friends.find(f=>f.id===m.id)
        return db.blocked.includes(m.id)?'':`<div class="line">${who(m,34)}<b>${m.label}</b>${friend?wave('已互选','push'):r.follows.includes(m.id)?wave('已表达意愿','push'):act('follow:'+(i+r.known),icon('Heart',15)+'想再约','secondary push')}</div>`
      }).join('')}</div>
      <p class="fine">演示反馈只对自己可见。单向选择不会通知对方。</p>
      <div class="actions">${act('safety','举报与屏蔽','link grey')+act('hub:2','常用搭子','primary')}</div>`,'room')
  }
  const choices=['我会准时到','晚到 5 分钟',r.sport?'我来带球':'安静跑可以吗']
  modal('约好了，少年跑！',details+`
    <div class="line chat-title"><h3>本局消息</h3>${act('members',r.members.length+' 人名单'+icon('ChevronRight',15),'link push')}</div>
    <div class="chat" id="chat">
      <div>${who(first,28)}<span>${first.label}</span><p>${s.notes[r.habit]}</p></div>
      ${r.messages.map(m=>`<div class="${m.self?'mine':''}">${who(m.self?me:first,28)}<span>${m.self?'我':first.label}</span><p>${m.text}</p></div>`).join('')}
    </div>
    <div class="quick">${choices.map((t,i)=>act('say:'+i,t,'')).join('')}</div>
    <p class="fine">${icon('ShieldCheck',15)} 同校匿名 · 仅模拟对话，不共享实时位置</p>
    <div class="actions">
      ${r.here?act('endRoom','完成运动，去互选','primary'):act('arrive',icon('MapPin',17)+'模拟到场','secondary')}
      ${!r.sport?act(r.here?'trainRoom':'anonSync',icon('Play',16)+(r.here?'同频计时':'同频跑预演'),'primary'):''}
    </div>
    <div class="exit-line">${act('agCalendar','导出日历','link')+act('safety','举报与屏蔽','link grey')+act('leave','退出约局','link grey')}</div>`,'room')
  const history=$('#chat')
  history.scrollTop=history.scrollHeight
}
function say(i){
  const r=currentRoom()
  const msgs=['我会准时到','晚到 5 分钟',r.sport?'我来带球':'安静跑可以吗']
  const reply=['收到，一会儿见！','好，我们先热身。',r.sport?'好，我带水。':'好呀，最后一圈见。']
  r.messages.push({self:true,text:msgs[i]},{self:false,text:reply[i]})
  r.messages=r.messages.slice(-12);save();roomSheet(r.seed)
}
function listMembers(){
  const room=currentRoom()
  modal('本局临时代号',`<div class="roster">${room.members.map((m,i)=>`<div class="line">${who(m)} <b>${m.label}</b><small>${i===0?'我':i<room.known?'同行':'同校'}</small></div>`).join('')}</div>
    <p class="fine">名单只显示本局代号，其他人无法从这里访问你的个人页。</p>${act('backRoom','返回约局','primary wide')}`)
}
function arrive(){
  const r=currentRoom()
  r.here=true
  r.messages.push({self:true,text:'我到集合点了！'})
  save();refresh();roomSheet(r.seed)
}
function completeRoom(){
  const r=currentRoom()
  if(r.status!=='active')return
  r.status='done';r.messages=[]
  db.leaves+=10
  save();refresh();roomSheet(r.seed)
  toast('已完成本次约局，宿舍小岛 +10 叶')
}
function follow(i){
  const r=currentRoom(),m=r.members[i]
  if(r.status!=='done'||r.follows.includes(m.id)||db.blocked.includes(m.id))return
  r.follows.push(m.id)
  const mutual=(i-r.known)%2===0
  if(mutual&&!db.friends.some(f=>f.id===m.id)){
    const nick=Matching.alias(85+schoolId,i+db.friends.length)
    db.friends.push({...nick,id:m.id,sport:r.sport,format:r.format,venue:r.venue,fieldId:r.fieldId,habit:r.habit})
    save();refresh()
    modal('你们都想再约！',`<div class="friend-card">${who(nick,68)}<h2>${nick.label}</h2>
      <p>本局的「${m.label}」也选择了你。以后用搭子昵称联系，仍然不公开姓名和联系方式。</p></div>
      <p class="fine">这是一次模拟互选，搭子昵称与单局代号分开。</p>
      <div class="actions">${act('backRoom','返回约局','secondary')+act('hub:2','查看搭子','primary')}</div>`)
  }else{save();roomSheet(r.seed);toast('心意已记下，只有互选才会提醒')}
}
function connections(){
  if(!db.friends.length)return `<div class="paper blank">${pic('buddies')}<h2>先一起运动，再决定要不要认识</h2><p>约局结束后，双方都选择「想再约」，才会出现在这里。</p>
    ${act('nav:0','匿名找搭子','secondary')}</div>`
  return `<div class="events">${db.friends.map((f,i)=>`<div class="paper event-card"><div class="line">${who(f,46)}<h2>${f.label}</h2>${wave('已互选','push')}</div>
    <p>一起${spec(f).verb}认识的同学 · 仅搭子昵称可见</p>
    <div class="event-foot line">${act('unfriend:'+i,'移除搭子','link grey')+act('invite:'+i,'再约一次','secondary push')}</div></div>`).join('')}</div>`
}
let inviteFriend=-1
function invite(i){Agenda.invite(i)}
function inviteAt(start){
  const f=db.friends[inviteFriend]
  const q={sport:f.sport,format:f.format,venue:f.venue,habit:f.habit,host:true,start,date:Agenda.inviteDate(),fieldId:f.fieldId,need:capacity(f)-2}
  if(!CampusStudent.attach(q))return CampusStudent.changed()
  const matched=q.need?Matching.search(q,schoolId,[...db.blocked,f.id])[0]:{ids:[],habit:f.habit,area:0}
  if(!matched)return toast('这个时段其余队员还没凑齐，换个时间试试')
  if(!StudentModel.canBook(q)||Matching.conflict(q,db.rooms)||StudentModel.conflictFriend(q,db))return invite(inviteFriend)
  const room=Matching.compose(q,schoolId,matched,matchSeed())
  room.known=1
  room.members[1].id=f.id
  room.follows.push(f.id)
  db.serial++;db.rooms.unshift(room);save();showHub(0);roomSheet(room.seed)
}
function unfriend(i){
  modal('移除搭子？',`<p>移除后将不能再从常用搭子里邀请「${db.friends[i].label}」。</p>
    <div class="actions">${act('close','保留','secondary')+act('forget:'+i,'确认移除','primary')}</div>`)
}
function safety(){
  const r=currentRoom()
  modal('举报与屏蔽',`<p>选择本局代号。演示只保存在本机，不提交给平台。</p>
    <div class="requests">${r.members.slice(1).map((m,i)=>db.blocked.includes(m.id)?'':`<div class="line">${who(m)}<b>${m.label}</b>${act('issue:'+(i+1),'选择','secondary push')}</div>`).join('')}</div>
    ${act('backRoom','返回约局','secondary wide')}`)
}
function issue(i){
  reportIndex=i
  const r=currentRoom()
  modal('屏蔽 '+r.members[i].label+'？',`<p>${r.status==='active'?'你将同时退出本场约局，':''}后续匹配会避开该同学，也会解除已有的搭子关系。</p>
    <div class="issue-menu">${['只屏蔽，不举报','骚扰或辱骂','索取个人信息','虚假约局'].map((name,j)=>act('block:'+j,name,'option')).join('')}</div>
    <p class="fine">选中原因即在本机模拟举报并屏蔽。不会发送到外部。</p>${act('backRoom','返回约局','secondary wide')}`)
}
function leaveConfirm(){
  modal('要退出这次约局吗？',`<p>退出后不能再进入该房间。其他人只会看到名额空出，不会看到你的退出原因。</p><div class="actions">${act('backRoom','我再想想','secondary')+act('quit','确认退出','primary')}</div>`)
}
function leave(reason=-1){
  const r=currentRoom()
  if(reason>=0){
    const id=r.members[reportIndex].id
    if(!db.blocked.includes(id))db.blocked.push(id)
    db.friends=db.friends.filter(f=>f.id!==id)
    if(reason)db.reports.push({id,reason,room:r.seed})
  }
  if(r.status==='active'){r.status='left';r.messages=[]}
  save();showHub(0);toast(reason>0?'已屏蔽，本机已记录模拟举报':reason===0?'已屏蔽该同学':'已退出约局')
}

function roomState(){
  const room=currentRoom()
  modal('同频跑 · 选择状态',`<p>${StudentModel.stamp(room)} 出发，${clock(room.start+20)} 集合。预演头像为模拟代号，其他同学看不到你的实际位置。</p>
    <div class="efforts room-states">${profiles.map((p,i)=>act('runAs:'+i,pic(p.image)+p.name,'effort e'+i)).join('')}</div>`,'sync-sheet')
}
function runAs(index){
  const r=currentRoom()
  const members=plan({minutes:20,team:r.members.map((_,i)=>i),profile:index})
  r.members.forEach((a,i)=>{
    const m=members[i]
    if(i>0 && r.habit===2) Object.assign(m,plan({minutes:20,team:[0],profile:0})[0],{id:i})
    m.alias=a;m.name=a.label;m.color=a.tone
  })
  begin({name:'同校同频跑',group:true,members,roomSeed:r.seed,place:venueInfo(r)[0],site:r.venue===1?0:1,total:25,minutes:20,start:r.start,before:profiles[index].name})
}
Object.assign(actions,{
  sport:selectSport,role:i=>{query.host=!!i;reloadPanel();if(query.host)editFilter()},
  privacy,school:changeSchool, filters:editFilter,
  flip:()=>withFilter('host',!filter.host),format:i=>withFilter('format',i),
  habit:i=>withFilter('habit',i), filterTime:i=>withFilter('start',slots[i]),
  filterVenue:i=>withFilter('venue',i),
  venue:i=>{if(query.sport===2)query.format=i;else query.venue=i;query.need=Math.min(query.need,capacity(query)-1);reloadPanel()},
  minus:()=>withFilter('need',filter.need-1),plus:()=>withFilter('need',filter.need+1),
  apply:()=>Agenda.apply(),
  search:startSearch, retry:i=>{query.start=i;reloadPanel();startSearch()},
  swap:()=>{selectedPool=(selectedPool+1)%searchPool.length;result()},agree,
  hub:showHub,room:roomSheet,backRoom:()=>roomSheet(activeSeed),members:listMembers,
  new:i=>{query=Matching.defaults(i);go(0);$('#matchPanel').scrollIntoView({block:'center'})},
  say,arrive,endRoom:completeRoom,follow,invite,inviteAt,unfriend,
  forget:i=>{db.friends.splice(i,1);save();showHub(2);toast('搭子已移除')},
  safety,issue,block:leave,leave:leaveConfirm,quit:()=>leave(),
  anonSync:roomState,runAs
})
resetPage()
