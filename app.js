const $ = sel => document.querySelector(sel)
const {profiles,people,intents,match,clock,distance,together,plan,stateAt,reduce,earn} = RunModel
const sheet = $('#sheet')
const img = name => `assets/${name}.webp`
const pic = (name, cls='', alt='') => `<img class="${cls}" src="${img(name)}" alt="${alt}" draggable="false">`
const icon = (name, size=20, cls='') => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" class="ico ${cls}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`
const esc = text => String(text).replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const avatar = (i=0, size=36) => `<img src="${img(people[i].image)}" class="avatar" alt="${people[i].name}" style="width:${size}px;height:${size}px">`
const faces = (ids,size=36) => `<span class="faces">${ids.map(i=>avatar(i,size)).join('')}</span>`
const act = (name,label,cls='',attrs='') => `<button type="button" data-act="${name}" class="${cls}" ${attrs}>${label}</button>`
const tabNames = ['首页','约运动','跑步','宿舍','我的']
const tabOrder = [0,2,5,6,7]
const tabIcons = ['House','Map','UsersRound','TreePalm','BookHeart','Play','Cat','UserRound']
const {schools,sports,slots,capacity,duration}=Matching
const keyRoot='shaonianpao.social.v1.'
// 旧三校的记录保留原编号。首次体验新版本默认进入吕梁学院
const schoolKey=keyRoot+'pilotSchool'
let schoolId=Luliang.id
try {
  const stored=localStorage.getItem(schoolKey)
  if(stored!==null&&schools[Number(stored)])schoolId=Number(stored)
  if(window.top.location.hash==='#lvliang'){schoolId=Luliang.id;CampusStore.select(schoolId,'main')}
  localStorage.setItem(schoolKey,schoolId)
} catch {}
function isLlu(id){return arguments.length?id===Luliang.id:schoolId===Luliang.id&&CampusStore.choice(schoolId)==='main'}
const schoolPicture=(name='campus')=>isLlu()?'llu-campus':name
const campus=()=>schools[schoolId]
const ground=()=>CampusStore.current(Academy.school(schoolId))?.live.fields.find(f=>f.open&&f.sport===0)?.name||'校园'
const initial = () => ({
  profile:2, team:[0,1,2,3], start:1200, minutes:20, wish:-1, slot:1200, chosen:null,
  lit:[0,1,5], leaves:30, built:[], logs:[], read:false, synced:false,
  rooms:[],friends:[],blocked:[],reports:[],serial:0
})
const sessions={}
const socialKey=()=>schoolId+'.'+Academy.studentKey(Academy.school(schoolId))
let activeSocial=''
function loadSession(){
  activeSocial=socialKey()
  if(!sessions[activeSocial]){
    sessions[activeSocial]=initial()
    try{Object.assign(sessions[activeSocial],JSON.parse(localStorage.getItem(keyRoot+activeSocial)))}catch{}
  }
  return sessions[activeSocial]
}
let db = loadSession()
let page=0, focusLandmark=2, after='', draft={}, intention={}, game=null, currentLog=null, frame=0, toastTimer, journal=0
const teamName = team => team.length===4 ? '四人同频跑' : team.length===2 ? '双人约跑' : '好友小队'
const degrees = () => Math.round(db.lit.length/landmarks.length*100)
const selected = val => val ? 'selected' : ''
const pressed = val => `aria-pressed="${!!val}"`
const save = () => {
  sessions[activeSocial]=db
  try { localStorage.setItem(keyRoot+activeSocial, JSON.stringify(db)); localStorage.setItem(schoolKey,schoolId) }
  catch { toast('浏览器未开放存储，进度仅在本次打开期间保留') }
}
function toast(message) {
  const box = $('#toast')
  box.textContent = message
  if(sheet.open) sheet.append(box)
  else document.body.append(box)
  box.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(()=>box.classList.remove('show'),2600)
}
function stopClock() {
  cancelAnimationFrame(frame)
  game=null
}
function dismiss() {
  clearTimeout(pairingTimer)
  stopClock()
  sheet.style.transform=''
  if (sheet.contains($('#toast'))) document.body.append($('#toast'))
  sheet.close()
  document.body.classList.remove('modal')
}
function modal(title,body,classes='',right='') {
  clearTimeout(pairingTimer)
  sheet.style.transform=''
  if (sheet.contains($('#toast'))) document.body.append($('#toast'))
  sheet.className = classes
  sheet.innerHTML = `<div class="dialog-head"><h2 id="sheetTitle">${title}</h2>${right}${act('close',icon('X',21),'close','aria-label="关闭"')}</div><div class="dialog-body">${body}</div>`
  if(!sheet.open) sheet.showModal()
  sheet.scrollTop=0
  document.body.classList.add('modal')
}
sheet.addEventListener('cancel', e=>{ e.preventDefault(); dismiss() })
let pullStart
sheet.addEventListener('pointerdown',e=>{
  if(!e.target.closest('.dialog-head')||e.target.closest('button')||sheet.scrollTop>0) return
  pullStart=e.clientY
  sheet.setPointerCapture(e.pointerId)
})
sheet.addEventListener('pointermove',e=>{
  if(pullStart==null)return
  sheet.style.transform='translateY('+Math.max(0,e.clientY-pullStart)+'px)'
})
function releaseSheet(e){
  if(pullStart==null)return
  if(e.type==='pointerup'&&e.clientY-pullStart>85)dismiss()
  pullStart=undefined
  sheet.style.transform=''
}
sheet.addEventListener('pointerup',releaseSheet)
sheet.addEventListener('pointercancel',releaseSheet)
sheet.addEventListener('click', e=>{
  if(e.target!==sheet) return
  const b = sheet.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom) dismiss()
})
function go(n) {
  if(n===1&&CampusStudent.managed()&&!isLlu())return CampusStudent.map()
  if(n!==6&&typeof HomeTeam!=='undefined')HomeTeam.exitLab()
  dismiss()
  page=n
  refresh()
  window.scrollTo(0,0)
}
function render() {
  document.documentElement.classList.toggle('llu',isLlu())
  const navId=page===3?6:[1,4].includes(page)?7:page
  $('#app').innerHTML=`<header class="mast"><div class="wrap bar">
    ${act('nav:0','<img src="assets/logo.svg" alt=""><b>少年跑</b>','brand')}
    <nav aria-label="主导航">${tabOrder.map((i,j)=>act('nav:'+i,icon(tabIcons[i],22)+`<span>${tabNames[j]}</span>`,(navId===i?'active ':'')+(i===5?'run-tab':''),navId===i?'aria-current="page"':'')).join('')}</nav>
    <div class="right-nav">
      ${act('campus',icon('MapPin',17)+'<span>'+esc(campus().name)+'</span>'+icon('ChevronDown',14),'school','aria-label="切换学校，当前'+campus().name+'"')}
      <div class="mini-capsule">${act('profile',icon('Ellipsis',21),'','aria-label="更多与演示设置"')+act('nav:7',icon('CircleDot',17),'','aria-label="我的少年跑"')}</div>
    </div>
  </div></header>
  <main class="wrap">${[home,explore,activityHub,island,archive,Running.home,HomeTeam.pageView,Student.mine][page]()}</main>`
}
function home(){
  return `<section class="hero">
    <picture><source media="(max-width:570px)" srcset="${img(schoolPicture('sports-mobile'))}">${pic(schoolPicture('sports'),'scene',isLlu()?'吕梁学院逸夫图书馆与田径场主题插画':'跑步和打球的同学在傍晚的校园操场相遇')}</picture>
    <div class="hero-copy">
      <div class="today">${Student.today()}</div>
      <h1>${isLlu()?'吕院的晚风，':'傍晚的风不错，'}<br>${isLlu()?'陪你跑':'一起去'}<span>${isLlu()?'两圈':'操场'}<svg viewBox="0 0 178 20" preserveAspectRatio="none" aria-hidden="true"><path d="M4 14Q72 -2 171 8Q119 6 57 17" fill="none" stroke="#ffb632" stroke-linecap="round" stroke-linejoin="round" stroke-width="6"/></svg></span>${isLlu()?'。':'吧！'}</h1>
      <div class="hero-actions">
        ${act('nav:5',icon('Play',18,'solid')+(Running.draft()?'继续跑步':'开始跑步'),'primary')}
        ${act('sync',icon('UsersRound',21)+'同频跑','glass')}
      </div>
    </div>
  </section>
  <div class="deck">
    ${CampusStudent.strip()}
    <div class="y-tiles">${Student.campusTile()}${HomeTeam.tile()}</div>
    ${matchPanel()}
    ${Student.extras()}
  </div>`
}
function openSync(){
  modal('同频跑',`<div class="intro-art">${pic(schoolPicture())}</div>
    <section class="sync">
      <div class="line sync-head"><h3>不同配速，也能一起跑</h3>
        ${act('how',icon('CircleHelp',16)+'玩法说明','link grey push')}
      </div>
      <button class="team-line" data-act="setup" aria-label="设置同频跑队友和时间">
        ${faces(db.team,36)}<b>${teamName(db.team)}</b>
        <span class="team-info">${icon('Clock3',16)}今晚 ${clock(db.start)}<span class="dot">·</span>${db.minutes+together} 分钟</span>
        <span class="team-info place">${icon('MapPin',16)}${ground()}</span>
        <span class="edit push">${icon('PencilLine',17)}</span>
      </button>
      <div class="line"><h3>今天想怎么动？</h3></div>
      <div class="efforts">${profiles.map((p,i)=>act('effort:'+i,pic(p.image)+p.name+`<span>${icon('Check',11)}</span>`,'effort e'+i+' '+selected(i===db.profile),pressed(i===db.profile))).join('')}</div>
      <div class="sync-end" id="target"></div>
    </section>`,'sync-sheet')
  updateTarget()
}
function shortcuts(){
  return `<aside class="side">
      <button class="feature wish" data-act="hub:1">
        ${pic('buddies','birds')}
        <h2>有人去，我就去</h2>
        <p>${db.chosen?'今晚 '+clock(db.start)+'，'+ground()+'见':db.wish<0?'彼此都想去，才会收到提醒':intents[db.wish]}</p>
        <strong>${db.wish<0?'选择意愿':db.chosen?'查看约定':'查看意愿'} ${icon('ChevronRight',16)}</strong>
      </button>
      <button class="feature discover island-entry" data-act="nav:3">
        ${pic('island','map-thumb')}
        <h2>宿舍小岛</h2>
        <p>攒下了 <b>${db.leaves}</b> 片叶子</p>
        <strong>去布置 ${icon('ChevronRight',16)}</strong>
      </button>
    </aside>`
}
function updateTarget(){
  const {goal}=plan(db)[0]
  $('#target').innerHTML=`<div class="target-text">${icon('Flag',19)}<span>预计${db.profile===0?'走':db.profile===1?'跑走':'跑'} <b>${goal}</b> 圈<span class="sep">+</span>一起走 <b>1</b> 圈</span></div>
    ${act('preview',icon('CirclePlay',20)+'预演同频跑','primary preview-btn')}`
}
function how() {
  modal('同频跑怎么玩？',`<div class="intro-art">${pic(schoolPicture())}</div>
    <div class="steps">
      <div><b>一起出发</b><p>选好室友和出发时间。今晚 ${clock(db.start)}，${ground()}白线见。</p></div>
      <div><b>各自跑，累了随时少一圈</b><p>${db.minutes} 分钟里，各自按状态跑或走。一圈按 400 米估算，余下时间留给慢走和休息。</p></div>
      <div><b>最后一圈，一起走</b><p>${clock(db.start+db.minutes)} 回到白线，留 5 分钟一起走完最后一圈。</p></div>
    </div><p class="fine">此处为校园跑道预演，头像位置由圈数推算，不读取定位。</p>
    ${act('preview','试试预演','primary wide')}`)
}
function setup(){
  const times=[1110,1140,1170,1200,1230,1260]
  modal('同频跑安排',`<p class="muted">${campus().name}${ground()} · 每圈 400 米</p>
    <h3>一起出发的人</h3><div class="team-edit">${people.map((p,i)=>act('person:'+i,avatar(i,45)+(i?p.name:'我'),'option '+selected(draft.team.includes(i)), i===0?'disabled':pressed(draft.team.includes(i)))).join('')}</div>
    <h3>今晚几点出发？</h3><div class="options">${times.map(x=>act('time:'+x,clock(x),'option '+selected(draft.start===x),pressed(draft.start===x))).join('')}</div>
    <h3>自由活动时长</h3><div class="options">${[15,20,25].map(x=>act('duration:'+x,x+' 分钟','option '+selected(draft.minutes===x),pressed(draft.minutes===x))).join('')}</div>
    <p class="info">${icon('Flag',18)} ${clock(draft.start+draft.minutes)} 集合，再一起走 5 分钟</p>
    ${act('arrange','保存安排','primary wide',draft.team.length<2?'disabled':'')}`,'settings')
}
function messages(){
  db.read=true; save(); refresh()
  const current=db.rooms.filter(r=>r.status==='active')
  modal('消息提醒',`<div class="feed">${current.map(r=>act('room:'+r.seed,icon('CalendarCheck',22)+`<div><b>${spec(r).name}约局已成局</b><p>${showTime(r)} · ${venueInfo(r)[0]}</p></div>`+icon('ChevronRight',18,'push'),'notice notice-link')).join('')}
    <div class="notice">${icon('Clock3',24)}<div><b>${db.chosen?'好友约定':'同频跑示例'} · ${teamName(db.team)}</b><p>${clock(db.start)} ${ground()}白线出发，${clock(db.start+db.minutes)} 回来集合。最后一圈一起走。</p></div></div>
    <div class="notice">${icon('TreePalm',24)}<div><b>共建小岛</b><p>小岛还剩 ${db.leaves} 片叶子。散步和跑步都能为小岛添绿。</p></div></div></div>
    ${act('preview','预演今晚的同频跑','primary wide')}`)
}
function profile(){
  modal('我的少年跑',`${Student.identity()}
    <div class="menu">
    ${act('bind',icon('School')+'绑定学校和班级'+icon('ChevronRight',18,'push'))}
    ${act('faculty',icon('NotebookTabs')+'进入教师工作台'+icon('ChevronRight',18,'push'))}
    ${act('raceSetup',icon('Flag')+'体验校园跑'+icon('ChevronRight',18,'push'))}
    ${act('bell',icon('Bell')+'消息提醒'+icon('ChevronRight',18,'push'))}
    ${act('runHistory',icon('History')+'我的跑步记录'+icon('ChevronRight',18,'push'))}
    ${act('nav:4',icon('BookHeart')+'我的青春档案'+icon('ChevronRight',18,'push'))}
    ${act('setup',icon('SlidersHorizontal')+'设置同频跑'+icon('ChevronRight',18,'push'))}
    ${act('duo',icon('UsersRound')+'双人匹配演示'+icon('ChevronRight',18,'push'))}
    ${act('help',icon('CircleHelp')+'演示指南'+icon('ChevronRight',18,'push'))}
    ${act('resetConfirm',icon('RotateCcw')+'重置社交与探索演示'+icon('ChevronRight',18,'push'))}</div>
    <p class="fine">${isLlu()?'吕梁学院试点为独立演示，学籍、约局与成绩均为模拟。':'学校、约局、天气和预演均为示例。'}普通跑步按实际时间记录，只有自选户外定位跑会申请定位。记录仅在本机保存，重置演示时保留。</p>`)
}
function refresh(){
  render()
}

// 地标示例按插画上的真实相对位置排列
const sampleLandmarks = [
  ['图书馆','LibraryBig',22,26,'从自习室下楼，沿草坪走到图书馆的白色长阶。','树荫 · 饮水机',1.2,'书页间的风'],
  ['东操场','Flag',79,23,'从看台下的白线出发，顺着红色跑道绕一圈。','路灯 · 补水点',1.6,'图书馆到操场的距离'],
  ['钟楼','Landmark',49,43,'走过中心广场，抬头就能看见钟楼的尖顶。','平路 · 长椅',2.0,'钟声里的脚步'],
  ['星月湖','Waves',18,73,'沿湖边的步道走过小拱桥，在柳树下吹吹风。','树荫 · 小桥',2.4,'湖边的晚风'],
  ['银杏大道','Leaf',54,81,'沿金色树荫一路向南，听落叶在脚下沙沙作响。','秋季路线 · 树荫',1.6,'捡到一片秋天'],
  ['宿舍园','BedDouble',84,66,'从宿舍楼下的花园开始，拐进通往操场的小路。','路灯 · 便利店',0.8,'出门就很棒']
].map(([name,sym,x,y,desc,tag,km,badge])=>({name,sym,x,y,desc,tag,km,badge}))
const mapSpots=()=>isLlu()?Luliang.landmarks:sampleLandmarks
let landmarks=mapSpots()
const header=(title,subtitle,right='')=>`<div class="view-title"><div><h1>${title}</h1><p>${subtitle}</p></div>${right}</div>`
function explore(){
  const {name,sym,desc,tag,km,badge}=landmarks[focusLandmark]
  const selectedLine=CampusRoutes.describe(focusLandmark)
  const lit=db.lit.includes(focusLandmark), all=db.lit.length===6
  return header('校园探索',campus().name+' · 已点亮 '+db.lit.length+' / 6 个地标',
    act('nav:3',icon('TreePalm',18)+'宿舍小岛','secondary'))+
    `<div class="split">
      <div class="campus-map">
        ${pic(isLlu()?'llu-map':'map','map-img',campus().name+'校园插画地图')}
        ${isLlu()?CampusGuide.exploreLabels():''}
        ${landmarks.map(({x,y},i)=>db.lit.includes(i)?'':`<span class="fog" style="left:${x}%;top:${y}%"></span>`).join('')}
        ${CampusRoutes.line(focusLandmark,false)}
        ${landmarks.map(({name,sym,x,y},i)=>act('spot:'+i,icon(db.lit.includes(i)?sym:'Lock',16)+name,'pin '+selected(focusLandmark===i)+(db.lit.includes(i)?' lit':''),`style="left:${x}%;top:${y}%" ${pressed(focusLandmark===i)}`)).join('')}
      </div>
      <section class="paper detail">
        <div class="line"><span class="tag">${lit?'已点亮':'待探索'}</span><span class="push muted">${isLlu()?'示意 · '+selectedLine.km:km.toFixed(1)} km</span></div>
        <h2>${icon(sym,26)}${selectedLine.title}</h2><p>${selectedLine.desc}</p>
        <div class="note">${icon('Route',18)} ${tag} · ${name}</div>
        <div class="badge-info">${icon('Award',26)}<div><small>${lit?'已收集':'到达后可获得'}</small><b>${badge}</b></div></div>
        <div class="actions">${act('rPlan:'+focusLandmark,'分段路线','secondary')+act('route:'+focusLandmark,'沿线预演','primary')}</div>
        ${act('routeList','全部校园路线'+icon('ChevronRight',15),'link plain-run')}
      </section>
    </div>
    <div class="paper unlock"><div class="line">${icon(all?'Trophy':'LockKeyhole',24)}<div><h3>${all?'隐藏路线已解锁 · 绕学校一周的人':(isLlu()?'隐藏路线 · 英雄广场环校挑战':'隐藏路线 · 环校一周')}</h3><p>${all?(isLlu()?'从英雄广场出发，跑一场自己的环校挑战。':'经过六个地标，回到出发的操场。'):'再点亮 '+(6-db.lit.length)+' 个地标，解锁环校路线。'}</p></div></div>
    ${all?act('loop','体验 4.8 km','secondary'):`<div class="meter"><span style="width:${degrees()}%"></span></div>`}</div>`
}
const wishIcons=['Footprints','Leaf','UsersRound','Headphones','Wind']
function buddies(){
  const draft=intention
  const w=db.wish
  const pals=w>=0?match(w,db.slot):[]
  const partner=db.chosen
  let result=`<h2>等一个同样想出门的人</h2><p>只有你和好友的意愿、时段都合适，才会互相提醒。其他人看不到你的选择。</p>`
  if(w>=0){
    if(partner){
      result=`<h2>今晚，${ground()}见</h2><p>你和${people[partner].name}约好 ${clock(db.start)} 出发，${clock(db.start+db.minutes)} 在白线集合。</p>
      ${act('sync','去选运动状态','primary wide')}`
    } else if(pals.length){
      result=`<h2>刚好，${pals.length===1?people[pals[0].id].name:'大家'}也想去！</h2><p>今晚 ${clock(db.slot)} — ${clock(db.slot+30)} 都有空</p>
        <div class="matches">${pals.map(p=>`<div class="line">${avatar(p.id,38)}<b>${people[p.id].name}</b>${act('pair:'+p.id,'一起出发','secondary push')}</div>`).join('')}</div>`
    } else result=`<h2>暂时还没碰上</h2><p>意愿会安静地留在这里。可以换个时间，也可以今天自己走走。</p>${act('mood','试试情绪跑','secondary')}`
    result+=act('cancelWish',partner?'取消约定':'撤回意愿','link grey retract')
  }
  return `<div class="split pals">
      <section class="paper detail">
        <h2>今晚，你想怎么过？</h2>
        <div class="intent">${intents.map((name,i)=>act('wish:'+i,icon(wishIcons[i])+name+icon(draft.wish===i?'CircleCheck':'Circle',20,'push'),'option '+selected(draft.wish===i),pressed(draft.wish===i))).join('')}</div>
        <h3>选一段空闲时间</h3>
        <div class="options times">${[1140,1200,1260].map(t=>act('slot:'+t,clock(t)+' – '+clock(t+30),'option '+selected(draft.slot===t),pressed(draft.slot===t))).join('')}</div>
        ${act('match',w===-1?'留下今晚的意愿':'更新我的意愿','primary wide',draft.wish<0?'disabled':'')}
      </section>
      <section class="paper match-result">
        ${pic('buddies','friends')}
        <div>${result}</div>
        <p class="fine">${icon('ShieldCheck',15)} 模拟互选 · 精确位置和个人轨迹不会展示给好友</p>
      </section>
    </div>`
}
const pieces=[
  ['flowers','向日葵花圃',15,69,56,'Flower2'],
  ['bench','林间长椅',20,32,60,'Trees'],
  ['tent','星空帐篷',30,25,39,'Tent']
]
function island(){
  return header(esc(HomeTeam.get()?.title||'宿舍')+'小岛','散步也能为小岛添一抹绿。',act('nav:1',icon('Map',18)+'校园探索','secondary'))+
    `<div class="split">
      <div class="island-map">
        ${pic('island','map-img','一座有小木屋的绿色小岛')}
        ${db.built.map(i=>`<img class="placed thing${i}" src="${img(pieces[i][0])}" alt="${pieces[i][1]}" style="left:${pieces[i][3]}%;top:${pieces[i][4]}%">`).join('')}
      </div>
      <section class="paper detail store">
        <div class="line"><h2>一起布置</h2><span class="pill push">${icon('Leaf',17)}${db.leaves} 叶</span></div>
        ${pieces.map(([art,name,cost],i)=>`<div class="line item">${pic(art)}<div><b>${name}</b><small>${cost} 片叶子</small></div>${act('build:'+i,db.built.includes(i)?'已摆放':'摆放','secondary push',db.built.includes(i)?'disabled':'')}</div>`).join('')}
      </section></div>
      <div class="paper unlock"><div class="line">${icon('Sprout',26)}<div><h3>每次出门，都有收获</h3><p>完成跑走 +10 叶，与室友同频 +5 叶，首次点亮地标 +5 叶。休息不扣叶子。</p></div></div>${act('nav:0','去运动','secondary')}</div>`
}
const firsts=[
  ['2023.09.08','第一次在校园跑步',isLlu()?'从文华苑跑到田径场，绕了一圈，回怡丁轩吃晚饭。':'从宿舍园到操场，绕了一圈就去吃了晚饭。','Flag'],
  ['2024.04.16','第一次跑完三公里','小唐在白线旁等我，手里拿着两瓶水。','Trophy'],
  ['2025.10.20','第一次和室友夜跑','跑完没人急着回去，我们在看台上聊到熄灯前。','Moon'],
  ['2026.09.01','大四的第一个傍晚','开学第一天，大家说好毕业前再多走几圈。','Sunset']
]
const totalKm=()=>(486.7+db.logs.reduce((sum,l)=>sum+l.km,0)).toFixed(1)
function archive(){
  const count=db.logs.length
  let items=''
  if(journal===0)items=firsts.slice().reverse().map(([date,title,note,sym])=>`<div class="moment"><span>${icon(sym,19)}</span><div><small>${date}</small><h3>${title}</h3><p>${note}</p></div></div>`).join('')
  if(journal===1)items=db.lit.map(i=>`<div class="moment"><span>${icon('Award',20)}</span><div><small>${landmarks[i].name}</small><h3>${landmarks[i].badge}</h3></div></div>`).join('')+
    (db.lit.length===6?'<div class="moment"><span>'+icon('Trophy')+'</span><h3>绕学校一周的人</h3></div>':'')
  return header('青春档案','今天的记录，毕业时的回忆。',act('album',icon('BookOpen',18)+'四年纪念册','secondary'))+
    Running.summary()+`<div class="memory-banner">
      ${pic(schoolPicture(),'scene')}<div><small>2023 年入学　/　${campus().name}</small><h2>在这里走过的路</h2>
        <div class="stats"><div><strong>${totalKm()}</strong> 公里</div><div><strong>${126+count}</strong> 次出发</div><div><strong>${db.lit.length}</strong> 个地标</div></div>
        <span>校园示例与预演 · 不计入个人跑量</span>
      </div>
    </div>
    <div class="split journal">
      <section class="paper detail diary">
        <div class="line"><h2>运动日记</h2>${act('report','学期报告'+icon('ChevronRight',15),'link push')}</div>
        <p class="fine">${icon('LockKeyhole',14)} 心情和日记仅自己可见</p>
        ${count===0?`<div class="no-log">${pic('shoe')}<h3>今天想留下点什么？</h3><p>完成一次预演，记下出门前后的心情。</p>${act('nav:0','去操场','secondary')}</div>`:
          db.logs.map((l,i)=>`<div class="entry"><div class="line"><b>${esc(l.name)}</b><small class="push">${esc((l.date||Academy.day()).slice(5).replace('-','.'))} · ${clock(l.start)}</small></div>
            <p>${l.km.toFixed(1)} km　${l.minutes} 分钟　${esc(l.before)} → ${esc(l.after)}</p>
            ${l.note?`<p class="entry-note">${esc(l.note)}</p>`:''}
            <div class="line">${act('card:'+i,icon('Image',16)+'运动明信片','link')}${l.routeId!=null?act('rPlan:'+l.routeId,icon('Route',16)+'查看路线','link'):''}</div></div>`).join('')}
      </section>
      <section class="paper detail"><div class="line tabs">${['四年足迹','地标图鉴'].map((t,i)=>act('journal:'+i,t,selected(i===journal),pressed(i===journal))).join('')}</div>
        <div class="timeline">${items}</div></section>
    </div>`
}
function report(album) {
  const km=(22.4+db.logs.reduce((sum,l)=>sum+l.km,0)).toFixed(1)
  modal(album?'大学四年纪念册':'大四 · 秋季学期报告',`<div class="intro-art">${pic(schoolPicture())}</div><div class="letter">
    ${album?`<h2>${campus().name}，少年跑。</h2><p>从 2023 年的秋天起，你在这里走过 ${totalKm()} 公里，和 12 位朋友一起运动过。</p>
      <p>还记得第一次在学校跑步吗？那天，你从${isLlu()?'文华苑':'宿舍园'}走到了${ground()}。现在，地图上有了 ${db.lit.length} 个熟悉的地方。</p>
      <p>${db.logs.length?'最近一次出门，你用 '+esc(db.logs[0].name)+' 留下了 '+db.logs[0].km.toFixed(1)+' 公里的足迹。':'毕业前，记得再约一次室友，去走最后一圈。'}</p>`:
    `<h2>这是你的第七个学期</h2><p>这一学期，你出门 ${8+db.logs.length} 次，总共走过 ${km} 公里。有 ${2+db.logs.filter(l=>l.group).length} 次，身边还有同学。</p><p>${db.logs.length?'最近你记下的心情是「'+esc(db.logs[0].after)+'」。':'最熟悉的地方依旧是'+ground()+'。'}</p>`}
    <p class="fine">演示档案含预置历史，最新记录来自本机。</p></div>${act('close','收好这段回忆','primary wide')}`)
}

const moods=[
  ['有点焦虑','放空跑','Wind','隐藏配速，听听自己的脚步。',15,2],
  ['心情很好','自由跑','Sun','沿一条校园路线，试着点亮新地标。',16,2.4],
  ['学累了','课间跑','Coffee','留 12 分钟给自己，回来再翻下一页。',12,1.2],
  ['不想社交','独处跑','Headphones','只留自己的计时，运动中不显示社交提醒。',15,2],
  ['想挑战自己','突破跑','Zap','试着用 19 分钟完成 3 公里，上次用时 20 分钟。',19,3],
  ['单纯想出门','散步模式','Leaf','没有距离目标，跟着脚步慢慢走。',15,1.2]
]
let moodIndex=0, soloMinutes=20
function moodPicker(){
  modal('今天心情怎么样？',`<p class="muted">选个状态，给自己一点出门的时间。</p>
    <div class="moods">${moods.map(([name,mode,sym],i)=>act('feeling:'+i,icon(sym,24)+`<div><b>${name}</b><small>${mode}</small></div>`,'option '+selected(i===moodIndex),pressed(i===moodIndex))).join('')}</div>
    <p class="info">${moods[moodIndex][3]}</p>
    ${act('moodGo','体验'+moods[moodIndex][1],'primary wide')}
    ${act('solo','按时长开始单人跑'+icon('ChevronRight',16),'link plain-run')}`)
}
function soloSetup(){
  modal('一个人跑',`<div class="intro-art">${pic(schoolPicture())}</div>
    <p class="muted">${ground()} · 自己的节奏，累了随时改走。</p>
    <h3>今天想活动多久？</h3><div class="options">${[10,20,30].map(t=>act('soloTime:'+t,t+' 分钟','option '+selected(t===soloMinutes),pressed(t===soloMinutes))).join('')}</div>
    <p class="info">${icon('Timer',18)} 加速体验，1 秒模拟 1 分钟，不读取定位。</p>
    ${act('soloGo',icon('Play',18,'solid')+'开始模拟跑步','primary wide')}`,'settings')
}
function preview(){
  const members=plan(db)
  begin({group:true,name:'同频跑',start:db.start,total:db.minutes+together,minutes:db.minutes,
    before:profiles[db.profile].name,site:1,members})
}
function solo(spec={}){
  begin({name:'自由跑',start:db.start,total:soloMinutes,before:'想出门',km:soloMinutes/7,site:1,...spec})
}
function moodGo(){
  const [before,name,,,total,km]=moods[moodIndex]
  const next=landmarks.findIndex((_,i)=>!db.lit.includes(i))
  const site=moodIndex===1?(next<0?3:next):1
  solo({before,name,total,km:moodIndex===1?landmarks[site].km:km,site,mode:moodIndex,routeId:moodIndex===1?site:null})
}
function route(i,speed=450) {
  const plan=CampusRoutes.describe(i),km=plan.total/1000
  solo({name:plan.title,before:'想探索',total:km*speed/60,km,site:i===6?(isLlu()?0:1):i,place:i===6&&isLlu()?plan.start:undefined,routeId:i})
}
const stopwatch = min => [Math.floor(min),Math.floor(min*60)%60].map(v=>String(v).padStart(2,'0')).join(':')
function position(progress,r) {
  // 圆弧和直道按弧长等速移动，从下方白线出发
  let d = (progress%1)*(576+Math.PI*r*2)
  if(d < 144) return [300+d,157+r]
  if((d-=144) < Math.PI*r) return [444+r*Math.sin(d/r),157+r*Math.cos(d/r)]
  if((d-=Math.PI*r) < 288) return [444-d,157-r]
  if((d-=288) < Math.PI*r) return [156-r*Math.sin(d/r),157-r*Math.cos(d/r)]
  return [156+d-Math.PI*r,157+r]
}
function track(members){
  return `<div class="stadium"><svg viewBox="0 0 600 314" aria-label="操场模拟跑道">
    <defs><pattern id="grass" width="68" height="68" patternUnits="userSpaceOnUse"><path d="M0 0h34v68H0z" fill="#fff" opacity=".08"/></pattern></defs>
    <rect x="11" y="12" width="578" height="290" rx="145" fill="#ee9471"/>
    <rect x="77" y="78" width="446" height="158" rx="79" fill="#8dd09c"/>
    <rect x="77" y="78" width="446" height="158" rx="79" fill="url(#grass)"/>
    ${[80,96,112,128,144].map(r=>`<rect x="${156-r}" y="${157-r}" width="${288+2*r}" height="${2*r}" rx="${r}" stroke="white" stroke-width="2" opacity=".85" fill="none"/>`).join('')}
    <path d="M300 237v64" stroke="#fff" stroke-width="5"/>
    <g fill="none" stroke="#fff" opacity=".55" stroke-width="2">
      <rect x="144" y="91" width="312" height="132"/><path d="M300 91v132 M144 123h38v68h-38 M456 123h-38v68h38"/><circle cx="300" cy="157" r="30"/>
    </g>
    </svg>
    <div class="field"><strong id="runClock"></strong><div id="phase"></div></div>
    ${members.map((m,i)=>`<span class="runner" id="marker${i}" style="--ring:${m.color}">${m.alias?who(m.alias,30):avatar(m.id,32)}</span>`).join('')}
  </div>`
}
function begin(spec){
  stopClock()
  const g=game={...spec,t:0,playing:!matchMedia('(prefers-reduced-motion: reduce)').matches,last:performance.now()}
  const {group,members,name,site}=g
  modal(group?'同频跑预演':name+' · 模拟',`
    <div class="run-caption">${icon('MapPin',16)}${g.place||landmarks[site].name} <span>·</span> ${clock(g.start)} 出发 <span>·</span> ${group?clock(g.start+g.minutes)+' 集合':Number(g.total.toFixed(1))+' 分钟'}</div>
    ${group?track(members)+`<div class="legends" style="--count:${members.length}">${members.map((m,i)=>`<div class="legend">
      <div><i style="background:${m.color}"></i><b>${m.id===0?'我':m.name}</b></div>
      <small>${m.state.detail}</small><strong id="progress${i}"></strong>
    </div>`).join('')}</div>`:
    g.routeId!=null?`<div id="routeLive">${CampusRoutes.map(g.routeId)}<div class="route-readout"><strong id="soloClock"></strong><span id="soloStat"></span></div><p id="legText"></p></div>`:
    `<div class="solo-scene">${pic(schoolPicture())}<div><strong id="soloClock"></strong><p id="soloStat"></p></div></div>`}
    <div class="live-line"><span id="tip"></span>${act('less',icon('Minus',15)+(group?'减一圈':'改为散步'),'link push','id="less"')}</div>
    <div class="play-line">${act('playback','','playback','id="playback" aria-label="暂停"')}<input id="seek" aria-label="模拟进度" type="range" step="0.001" min="0" max="${g.total}" value="0"><span id="elapsed"></span></div>
    <div class="line transport"><span class="fine">加速预演 · 1 秒约 1 分钟</span>${act('next','','primary push','id="next"')}</div>`,'player')
  paint()
  if(g.playing) frame=requestAnimationFrame(tick)
}
function tick(now){
  const g=game
  if(!g || !g.playing) return
  const next=Math.min(g.total,g.t+Math.max(0,Math.min(0.15,(now-g.last)/1000)))
  g.last=now
  if(g.group&&g.t<g.minutes&&next>=g.minutes) {g.t=g.minutes;g.playing=false}
  else g.t=next
  if(g.t===g.total) g.playing=false
  paint()
  if(g.playing) frame=requestAnimationFrame(tick)
}
function soloKm(g){
  return g.walkAt==null ? g.km*g.t/g.total :
    g.km*Math.min(g.t,g.walkAt)/g.total+Math.max(0,g.t-g.walkAt)/12.5
}
function paint(){
  const g=game, t=g.t, done=t>=g.total, meet=g.group&&t>=g.minutes
  const stage=done?'end':meet?'meet':'start'
  const tip=$('#tip'), less=$('#less')
  if(g.group){
    $('#runClock').textContent=clock(g.start+t)
    $('#phase').textContent=done?'一起走完啦':meet?(t===g.minutes?'白线集合':'最后一圈一起走'):'各自跑走'
    g.members.forEach((m,i)=>{
      const {goal,laps,canReduce}=stateAt(m,t,g.minutes)
      const offset=(i-(g.members.length-1)/2)*.032
      const [x,y]=meet||!t?position(laps+1+offset,112):position(laps+1+offset,88+16*i)
      const marker=$('#marker'+i)
      marker.style.left=(x/6)+'%'
      marker.style.top=(y/3.14)+'%'
      $('#progress'+i).textContent=done?distance(goal+1)+' km':meet?goal+' + 1 圈':Math.floor(laps)+' / '+goal+' 圈'
      if(i===0) less.disabled=!canReduce
    })
    tip.textContent=done?'都到啦！一起回宿舍吧。':meet?(t===g.minutes?'都到齐了，接下来一起走 400 米。':'慢慢走，聊聊今天的事。'):
      g.minutes-t<=2?'还有不到两分钟，准备回白线集合。':'各按自己的节奏，'+clock(g.start+g.minutes)+' 一起集合。'
    less.hidden=meet
  } else {
    $('#soloClock').textContent=stopwatch(t)
    const quiet=g.mode===0||g.mode===5||g.walkAt!=null
    $('#soloStat').textContent=`${soloKm(g).toFixed(2)} km${quiet?'':'　'+stopwatch(g.total/g.km)+' / km'}`
    less.hidden=done||g.mode===5||g.walkAt!=null||g.routeId!=null
    if(g.routeId!=null)CampusRoutes.update(g.routeId,t/g.total)
    tip.textContent=done?(g.mode===4&&g.walkAt==null?'3 公里完成，比上次快 1 分钟！':'这次出门，辛苦啦。'):
      g.routeId!=null?'示意路线 · 拖动下方滑块查看沿途位置。':g.walkAt!=null?'已经切换成散步，慢慢来。':g.mode!=null?moods[g.mode][3]:'按自己的节奏，累了就走一走。'
  }
  $('#seek').value=t
  $('#elapsed').textContent=stopwatch(t)+' / '+stopwatch(g.total)
  const mark=stage+String(g.playing)+(t===g.minutes?'0':'')
  if(g.mark!==mark){
    $('#playback').innerHTML=icon(done?'RotateCcw':g.playing?'Pause':'Play',16,g.playing||!done?'solid':'')
    $('#playback').setAttribute('aria-label',done?'重播':g.playing?'暂停':'继续')
    $('#next').textContent=done?'记录心情':meet&&t===g.minutes?'一起走最后一圈':g.group&&!meet?'跳到集合':'直接走完'
    g.mark=mark
  }
}
function seek(time,playing=false){
  cancelAnimationFrame(frame)
  game.t=time; game.playing=playing; game.last=performance.now()
  paint()
  if(playing) frame=requestAnimationFrame(tick)
}
function next(){
  const g=game
  if(g.t===g.total) return finish()
  if(g.group && g.t<g.minutes) return seek(g.minutes)
  if(g.group && g.t===g.minutes) return seek(g.t+0.001,true)
  seek(g.total)
}
function decrease(){
  const g=game
  if(g.group){
    if(!reduce(g.members[0],g.t,g.minutes)) return
    toast('已少一圈，集合时间不变')
  } else {
    g.walkAt=g.t; toast('已改为散步')
  }
  paint()
}
function finish(){
  const g=game
  const km=g.group?Number(distance(stateAt(g.members[0],g.t,g.minutes).laps)):Number(soloKm(g).toFixed(2))
  const newSite=!db.lit.includes(g.site)
  currentLog={name:g.name,place:g.place,roomSeed:g.roomSeed,routeId:g.routeId,group:!!g.group,start:g.start,minutes:Number(g.total.toFixed(1)),km,before:g.before,site:g.site,newSite,leaves:earn(g.group&&!g.roomSeed,newSite)}
  stopClock()
  after='轻松多了'
  modal('回来啦，感觉怎么样？',`<div class="recap"><div><strong>${km.toFixed(2)}</strong> km</div><span>${g.total} 分钟 · ${g.name}</span></div>
    <p class="muted">出发前「${g.before}」 · 现在呢？</p>
    <div class="mood-result">${['轻松多了','很开心','平静','有点累','没变化'].map(s=>act('after:'+s,s,'option '+selected(after===s),pressed(after===s))).join('')}</div>
    <textarea aria-label="运动日记" maxlength="140" placeholder="记一句今天的事吧（选填，仅自己可见）"></textarea>
    <p class="info">${icon('Leaf',18)} 小岛 +${currentLog.leaves} 叶 ${newSite?' · 新地标「'+landmarks[g.site].name+'」':''}</p>
    ${act('saveLog','保存日记，生成明信片','primary wide')}`)
}
function saveLog(){
  if(!currentLog) return
  const log={...currentLog,after,note:$('textarea').value.trim()}
  log.date=Academy.day()
  db.logs.unshift(log)
  if(log.roomSeed){
    const room=db.rooms.find(x=>x.seed===log.roomSeed)
    if(room){room.status='done';room.messages=[]}
  }
  db.leaves+=log.leaves
  if(log.newSite) db.lit.push(log.site)
  db.synced=db.synced||log.group
  currentLog=null
  save();refresh();postcard(0)
}
function postcard(i){
  const log=db.logs[i]
  modal('运动明信片',`<div class="postcard">
    ${pic(schoolPicture(),'photo')}
    <div><small>${campus().name}　·　${Academy.day().replaceAll('-','.')} </small>
      <h2>${log.group?'最后一圈，我们一起走。':'又收集了一个校园傍晚。'}</h2>
      <p>${log.place||landmarks[log.site].name}　/　${log.km.toFixed(2)} km　/　${log.minutes} 分钟</p>
      <div class="post-sign"><img src="assets/logo.svg" alt="">少年跑</div>
    </div></div>
    <p class="fine">${icon('Lock',14)} 明信片不含心情、私密日记或好友信息</p>
    <div class="actions">${(log.roomSeed?act('room:'+log.roomSeed,'搭子互选','secondary'):act('nav:4','我的档案','secondary'))+act('download:'+i,icon('Download',18)+'保存图片','primary')}</div>`)
}
async function download(i){
  const log=db.logs[i], canvas=document.createElement('canvas')
  canvas.width=1200;canvas.height=920
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#fffdf1';ctx.fillRect(0,0,1200,920)
  const hero=new Image()
  hero.src=(isLlu()?window.lluPostcardImage:window.postcardImage)||img(schoolPicture())
  await hero.decode()
  const imageHeight=hero.width/3
  if(isLlu())ctx.drawImage(hero,0,hero.height-imageHeight,hero.width,imageHeight,0,0,1200,400)
  else ctx.drawImage(hero,0,0,1200,400)
  function write(line,y,size,color,bold=false){
    ctx.fillStyle=color;ctx.font=(bold?'bold ':'')+size+'px "Noto Sans SC", "Microsoft YaHei", sans-serif'
    ctx.fillText(line,72,y)
  }
  write(campus().name+'　·　'+Academy.day().replaceAll('-','.'),505,32,'#587566')
  write(log.group?'最后一圈，我们一起走。':'又收集了一个校园傍晚。',620,68,'#103c2c',true)
  write((log.place||landmarks[log.site].name)+'　/　'+log.km.toFixed(2)+' km　/　'+log.minutes+' 分钟',715,40,'#247751')
  write('少年跑',850,43,'#009b62',true)
  const a=document.createElement('a')
  a.href=canvas.toDataURL('image/png');a.download='少年跑-运动明信片.png';a.click()
}

function editPlan(){
  draft={team:[...db.team],minutes:db.minutes,start:db.start}
  setup()
}
function setWish(){
  const draft=intention
  if(db.wish!==draft.wish || db.slot!==draft.slot){
    if(db.chosen) resetTeam()
    db.wish=draft.wish; db.slot=draft.slot
  }
  save();refresh()
  if(innerWidth<761) $('.match-result').scrollIntoView({block:'center'})
}
function resetTeam(){
  db.team=[0,1,2,3];db.chosen=null
}
function pair(i){
  if(!match(db.wish,db.slot).some(p=>p.id===i)) return
  if(Matching.conflict({sport:0,start:db.slot},db.rooms))return toast('这段时间已有约局，请换个时段')
  db.chosen=i; db.team=[0,i]; db.minutes=20;db.start=db.slot
  if(db.wish===1)db.profile=0
  if(db.wish===4||db.wish===3)db.profile=2
  save();refresh()
  toast('已生成双人演示计划')
}
function build(i){
  if(db.built.includes(i)) return
  if(db.leaves<pieces[i][2]){toast('还差 '+(pieces[i][2]-db.leaves)+' 片叶子，完成一次运动来收集吧');return}
  db.leaves-=pieces[i][2];db.built.push(i)
  save();refresh();toast('小岛添了'+pieces[i][1]+'！')
}
function guide(){
  modal('三分钟体验少年跑',`<div class="steps">
    <div><b>试跑与达标</b><p>点首页「体验试跑」，选${isLlu()?'田径场':'操场'}环跑，开始后点「跑到目标」。点右上角标记可看每项条件。结束并保存后可以对比个人和校园跑里程。</p></div>
    <div><b>和室友养猫</b><p>进入「宿舍」装扮宠物和家园。点「试算死亡与重生」，先试不足两人，再尝试连续三天达标。</p></div>
    <div><b>从教师端看成绩</b><p>在「我的」打开教师工作台，注册演示账号或一键体验。导入虚构名册、设置标准、标记有效区域并导出成绩。两端仅在同一浏览器里联动。</p></div>
    <div><b>记录一次跑步</b><p>首页点「开始跑步」，用操场模式记圈、暂停、结束并保存。到「跑步记录」查看里程和每圈配速。</p></div>
    <div><b>替球局补两位同学</b><p>首页选篮球、组局缺人，试试 3 对 3 缺 2 人。确认匹配后，用本局代号打个招呼。</p></div>
    <div><b>先运动，再决定要不要认识</b><p>模拟到场、完成运动，选一位想再约的同学。只有互选才会建立搭子关系。</p></div>
    <div><b>试试宿舍同频跑</b><p>点首页「同频跑」，切换个人状态。预演时减一圈，跳到集合，四人一起走完最后一圈。</p></div>
  </div><p class="fine">只有主动开启户外定位跑时申请 GPS。点右上角「···」可重置社交与探索演示，个人跑步记录保留。</p>${act('nav:0','去试试看','primary wide')}`)
}
const actions={
  nav:i=>i===2?showHub(0):go(i),sync:openSync,
  profile, bell:messages, how, help:guide, close:dismiss, setup:editPlan,
  campus:()=>schoolPicker(),
  effort:i=>{db.profile=i; save();document.querySelectorAll('.effort').forEach((btn,n)=>{
    btn.setAttribute('aria-pressed',i===n);btn.classList.toggle('selected',i===n)
  });updateTarget()},
  person:i=>{draft.team=draft.team.includes(i)?draft.team.filter(n=>n!==i):[...draft.team,i].sort();setup()},
  time:i=>{draft.start=i;setup()},
  duration:i=>{draft.minutes=i;setup()},
  arrange:()=>{
    if(draft.team.length<2)return
    if(db.chosen && (draft.team.length!==2||!draft.team.includes(db.chosen)||draft.start!==db.start)) db.chosen=null
    Object.assign(db,draft);save();dismiss()
    refresh();openSync();toast('安排已保存，今晚 '+clock(db.start)+' 见')
  },
  preview, playback:()=>seek(game.t===game.total?0:game.t,!game.playing), less:decrease, next,
  solo:soloSetup,soloTime:i=>{soloMinutes=i;soloSetup()},soloGo:()=>solo(),
  mood:moodPicker, feeling:i=>{moodIndex=i;moodPicker()},moodGo, route:i=>route(i),loop:()=>route(6),
  after:(s,btn)=>{
    after=s
    document.querySelectorAll('.mood-result button').forEach(b=>{b.classList.toggle('selected',b===btn);b.setAttribute('aria-pressed',b===btn)})
  },
  saveLog, card:postcard,download:i=>download(i).catch(()=>toast('当前浏览器阻止了下载，请使用单文件演示版')),
  wish:i=>{intention.wish=i;refresh()}, slot:i=>{intention.slot=i;refresh()},match:setWish, pair,
  cancelWish:()=>{
    if(db.chosen)resetTeam()
    intention.wish=db.wish=-1;save();refresh();toast('意愿已撤回')
  },
  spot:i=>{focusLandmark=i;refresh()},build,journal:i=>{journal=i;refresh()},
  album:()=>report(true), report:()=>report(false),
  resetConfirm:()=>modal('重置本校演示进度？',`<p>恢复本校模拟约局、搭子、预演日记和小岛。个人跑步记录、其他学校进度和已下载的明信片会保留。</p><div class="actions">${act('close','保留进度','secondary')+act('reset','确认重置','primary')}</div>`),
  reset:()=>{db=initial();resetPage();save();go(0);toast('已恢复本校演示数据')}
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('button[data-act]')
  if(!btn||btn.disabled)return
  clearTimeout(toastTimer)
  $('#toast').classList.remove('show')
  const [name,value]=btn.dataset.act.split(':')
  actions[name](/^\d+$/.test(value)?Number(value):value,btn)
})
document.addEventListener('input',e=>{
  if(e.target.id==='seek') seek(+e.target.value)
})
