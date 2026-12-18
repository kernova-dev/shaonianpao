// 双视角演示。两边各自操作，用正式演示的同一匹配函数，独立于个人进度。
let demoSides=[], demoId=4
function dualPlaces(p){
  const list=CampusStore.sites(Academy.school(p.school)).filter(x=>x.live)
  if(list.length===1&&!list[0].live.edited)return null
  return list.flatMap(x=>CampusStore.available(x,p.sport,p.format).map(f=>({
    key:p.school+'/'+x.id+'/'+f.id,title:x.live.name+' · '+f.name,meet:f.meet
  })))
}
function dualSession(sport=1) {
  demoSides=[0,1].map(i=>({...Matching.defaults(sport),school:schoolId,host:!i,need:1,waiting:false,ok:false,again:false,arrived:false,person:Matching.alias(demoId,i)}))
  drawDual()
}
function canMeet(){
  const [a,b]=demoSides
  if(!a.waiting||!b.waiting||a.where===''||b.where==='')return false
  const person={id:'manual',school:b.school,sport:b.sport,where:b.where,from:b.start,to:b.start+duration(b),format:b.format,habit:b.habit,group:false,seats:1}
  return Matching.search(a,a.school,[],[person]).length>0
}
function drawDual(){
  for(const p of demoSides){
    p.places=dualPlaces(p)
    if(!p.places)delete p.where
    else if(!p.places.find(v=>v.key===p.where))p.where=p.places[0]?.key||''
  }
  const [a,b]=demoSides, matched=canMeet(),confirmed=matched&&a.ok&&b.ok,finished=confirmed&&a.arrived&&b.arrived, both=finished&&a.again&&b.again
  const error=a.school!==b.school?'不同学校的同学不会进入同一个匹配池。':a.start!==b.start?'两人选的时间不同，调整到同一时段再试。':a.sport!==b.sport?'运动项目不同，双方继续等待。':a.format!==b.format?'比赛形式不同，选择相同的赛制后再试。':a.where===''||b.where===''?'该运动规格暂无开放场地。':a.where!==b.where?'请切换到同一校区的同一场地。':''
  let status=both?'双方都想再约，成为常用搭子。':
    finished?'现在两人可以独立互选，单方选择不会通知对方。':
    confirmed?'双方都已同意，集合点现在可见。':
    matched?'匹配成功。试着只让一位同学确认，再观察对方页面。':
    a.waiting&&b.waiting?error:
    a.waiting||b.waiting?'一方已在等待。请从另一方发起匹配。':'先替两位同学分别点击「开始匹配」，也可以改变其中一方的学校。'
  const panel=(p,i)=>{
    const other=demoSides[1-i],s=spec(p)
    const pick=(k,name,list,value)=>`<label><span>${name}</span><select aria-label="${i?'乙':'甲'}的${name}" data-dual="${i}:${k}" ${p.waiting?'disabled':''}>${list.map(([x,label])=>`<option value="${x}" ${x===value?'selected':''}>${label}</option>`).join('')}</select></label>`
    const panelForm=pick('school','学校',Academy.schoolOrder.map(j=>[j,schools[j].name]),p.school)+pick('sport','运动',sports.map((item,j)=>[j,item.name]),p.sport)+(p.sport===2?pick('format','赛制',s.formats.map((title,j)=>[j,title]),p.format):'')+pick('start','时间',[1140,1200,1260].map(x=>[x,'今晚 '+clock(x)]),p.start)
    const loc=p.places?.find(v=>v.key===p.where)
    const venues=p.places?pick('where','场地',p.places.length?p.places.map(v=>[v.key,esc(v.title)]):[['','暂无开放场地']],p.where):''
    let inner=`<div class="pair-form">${panelForm+venues}</div>`,
      button=act('duoSearch:'+i,p.waiting?'取消等待':'开始匹配',p.waiting?'secondary wide':'primary wide')
    if(matched){
      inner=`<div class="pair-ticket">
        <div class="line">${pic(s.image)}<div><b>${s.name} · ${s.formats[p.format]}</b><p>今晚 ${showTime(p)}</p></div></div>
        <div class="ticket-row">${who(other.person,30)}${other.person.label} <small>本校同学</small></div>
        <div class="ticket-row">${icon(confirmed?'MapPin':'Lock',17)}${confirmed?(loc?esc(loc.title+' · '+loc.meet):isLlu(p.school)?Luliang.venue(p).slice(0,2).join(' · '):schools[p.school].grounds[p.sport]+' · '+schools[p.school].point[p.sport]):'双方确认后显示集合点'}</div>
      </div>`
      button=confirmed?finished?both?act('duoReset','再试一次','secondary wide'):act('duoLike:'+i,p.again?'已选择，等互选':'想再约','primary wide',p.again?'disabled':''):
        act('duoFinish:'+i,p.arrived?'本场已完成':'模拟完成运动','primary wide',p.arrived?'disabled':''):
        act('duoYes:'+i,p.ok?'已确认，等待成局':i?'确认加入':'确认组局','primary wide',p.ok?'disabled':'')
    }
    const badge=matched?both?'已互选':finished?'运动结束':confirmed?'已成局':'已匹配':p.waiting?'等待中':'待开始'
    return `<section class="pair-pane">
      <div class="line">${who(p.person,44)}<div><h3>${i?'同学乙':'同学甲'} · ${p.person.label}</h3><p>${i?'一个人，想加入':capacity(p)+' 人局，已有 '+(capacity(p)-1)+' 人'}</p></div>${wave(badge,'push')}</div>
      ${inner}${button}
    </section>`
  }
  modal('双人匹配演示',`<p class="muted">在同一屏操作两个独立角色，演示进度不会保存到「我的约局」。</p>
    <div class="pair-stage">${panel(a,0)}${panel(b,1)}</div>
    <div class="pair-status" role="status">${icon(both||confirmed?'CircleCheck':matched?'Handshake':'Info',20)}<span>${status}</span></div>
    <div class="pair-tools">${act('duoOther',icon('School',16)+'试试不同学校','link grey')}${act('duoReset',icon('RotateCcw',16)+'重置双人演示','link')}</div>`,'duo')
}
sheet.addEventListener('change',event=>{
  if(!event.target.dataset.dual)return
  const [who,key]=event.target.dataset.dual.split(':')
  if(demoSides[who].waiting)return
  if(key==='sport')demoSides[who].format=0
  if(key==='where')demoSides[who].where=event.target.value
  else demoSides[who][key]=Number(event.target.value)
  drawDual()
})
Object.assign(actions,{
  duo:()=>dualSession(1),
  duoOther:()=>{
    const sport=demoSides[0].sport
    dualSession(sport)
    demoSides[1].school=(schoolId+1)%schools.length
    demoSides.forEach(p=>p.waiting=true)
    drawDual()
  },
  duoReset:()=>{demoId++;dualSession(demoSides[0].sport)},
  duoSearch:i=>{demoSides[i].waiting=!demoSides[i].waiting;drawDual()},
  duoYes:i=>{demoSides[i].ok=true;drawDual()},
  duoFinish:i=>{demoSides[i].arrived=true;drawDual()},
  duoLike:i=>{demoSides[i].again=true;drawDual()}
})
if(location.hash==='#duo') dualSession()
