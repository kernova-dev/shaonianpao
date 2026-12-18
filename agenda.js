// 同校活动的本地日程。只保存匿名代号和约好的时间，不申请设备日历或后台通知权限
const Agenda=(()=>{
  const M=StudentModel,A=Academy
  const parts=['早上','白天','傍晚']
  const period=t=>t<660?0:t<1080?1:2
  const ordered=slots.slice().sort((a,b)=>a-b)
  const label=q=>M.dayName(q.date||M.appointmentDate(q.start))
  const free=(date,start)=>M.at(date,start)>Date.now()
  let dayPart=2,inviteDate=''
  function ensure(){
    const changed=M.advance(db)
    if(changed){save();intention={wish:db.wish,slot:db.slot,date:db.wishDate}}
    const timedOut=!query.date||!M.canBook(query)
    if(timedOut)query.date=M.appointmentDate(query.start)
    return changed||timedOut
  }
  const syncDay=()=>label({date:db.chosen?db.wishDate:'',start:db.start})
  let lastMinute=M.minute()
  function due(){
    if(lastMinute===M.minute())return false
    lastMinute=M.minute()
    return ensure()||!!$('.ag-upcoming')
  }
  function next(){
    const room=db.rooms.filter(r=>r.status==='active').sort((a,b)=>M.at(a.date,a.start)-M.at(b.date,b.start))[0]
    const friend=db.chosen&&{date:db.wishDate,start:db.start,sport:0}
    const q=friend&&(!room||M.at(friend.date,friend.start)<M.at(room.date,room.start))?friend:room
    if(!q)return ''
    const minutes=Math.ceil((M.at(q.date,q.start)-Date.now())/60000)
    const place=q===friend?ground():venueInfo(q)[0]
    return act(q===friend?'hub:1':'room:'+q.seed,icon('CalendarCheck',20)+`<span><b>${M.stamp(q)} · ${q===friend?'好友同频跑':spec(q).name}</b><small>${esc(place)} · ${minutes<=0?'约定时段内':minutes<61?'还有 '+minutes+' 分钟':'查看集合安排'}</small></span>`+icon('ChevronRight',16,'push'),'ag-upcoming paper')
  }
  function dates(q,action){
    const list=M.dates()
    return `<div class="ag-days" aria-label="选择约局日期">${list.map((date,i)=>{
      const past=!free(date,action==='agWish'?1260:1290)
      const when=i<2?M.dayName(date):'周'+'一二三四五六日'[A.weekday(date)]
      return act(action+':'+date,`<small>${when}</small><b>${Number(date.slice(-2))}</b>`,selected(q.date===date),pressed(q.date===date)+' aria-label="'+date+' '+when+'"'+(past?' disabled':''))
    }).join('')}</div>`
  }
  function times(q){
    return `<div class="ag-row"><h3>哪天有空？</h3><span>${q.date.slice(5).replace('-',' 月 ')} 日</span></div>${dates(q,'agDate')}
      <div class="ag-parts">${parts.map((str,i)=>act('agPeriod:'+i,str,selected(dayPart===i),pressed(dayPart===i)+(ordered.some(t=>period(t)===i&&free(q.date,t))?'':' disabled'))).join('')}</div>
      <div class="ag-times">${ordered.filter(t=>period(t)===dayPart).map(t=>act('filterTime:'+slots.indexOf(t),clock(t),'option '+selected(t===q.start),pressed(t===q.start)+(free(q.date,t)?'':' disabled'))).join('')}</div>`
  }
  function begin(){
    ensure()
    filter={...query}
    dayPart=period(filter.start)
    filterSheet()
  }
  function changeDay(date){
    if(!M.dates().includes(date))return
    const allowed=ordered.filter(t=>free(date,t))
    if(!allowed.length)return
    filter.date=date
    if(!allowed.includes(filter.start))filter.start=allowed[0]
    dayPart=period(filter.start)
    filterSheet()
  }
  function changePeriod(i){
    const found=ordered.find(t=>period(t)===i&&free(filter.date,t))
    if(found==null)return
    if(period(filter.start)!==i)filter.start=found
    dayPart=i
    filterSheet()
  }
  function apply(){
    if(!M.canBook(filter))return toast('这个时间已过，请重选日期或时段')
    query={...filter}
    dismiss();reloadPanel()
  }
  function block(q){
    if(!q.date)q.date=M.appointmentDate(q.start)
    if(M.canBook(q))return false
    begin();toast('所选时间已过，请确认新日期')
    return true
  }
  function invite(i,date){
    inviteFriend=i
    const f=db.friends[i]
    if(!f||db.blocked.includes(f.id))return toast('这位搭子已不在你的列表中')
    inviteDate=date||M.appointmentDate(1200)
    const slots=ordered.filter(start=>{
      const q={...f,start,date:inviteDate}
      return M.canBook(q)&&!Matching.conflict(q,db.rooms)&&!M.conflictFriend(q,db)
    })
    modal('和'+esc(f.label)+'再约一次',`<p>${spec(f).name} · ${modeText(f)}。${capacity(f)>2?'搭子同意后，再匿名匹配剩下的同学。':'双方同意后生成双人计划。'}</p>
      ${dates({date:inviteDate},'agInvite')}
      <div class="ag-times">${slots.map(t=>act('inviteAt:'+t,clock(t),'option')).join('')||'<p>这一天暂无可用时段，换个日期试试。</p>'}</div>
      <p class="info">演示会模拟搭子同意，不会向真人发送消息。</p>`)
  }
  function wish(){
    const date=intention.date||db.wishDate||M.appointmentDate(intention.slot)
    intention.date=date
    const data={date}
    return `<h3>选一段空闲时间</h3>${dates(data,'agWish')}<div class="options times">
    ${[1140,1200,1260].map(t=>act('slot:'+t,clock(t)+' – '+clock(t+30),'option '+selected(intention.slot===t),pressed(intention.slot===t)+(free(date,t)?'':' disabled'))).join('')}</div>`
  }
  function repeat(seed){
    const r=db.rooms.find(x=>x.seed===seed)
    if(!r)return
    const {sport,format,habit,host,need,venue,start,fieldId}=r
    query={sport,format,habit,host,need,venue,start,fieldId,date:M.appointmentDate(start)}
    go(0)
    $('#matchPanel').scrollIntoView({block:'center'})
    begin()
  }
  function calendar(){
    const r=currentRoom()
    if(r?.status!=='active')return
    const {from,to}=M.meetTime(r)
    const body=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Shaonianpao//Demo//ZH','CALSCALE:GREGORIAN',
      'BEGIN:VEVENT','UID:'+A.uid()+'@shaonianpao.local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),
      'DTSTART:'+from,'DTEND:'+to,'SUMMARY:少年跑 · '+spec(r).name+'（演示）',
      'DESCRIPTION:请回到少年跑查看集合安排','BEGIN:VALARM','TRIGGER:-PT10M','ACTION:DISPLAY','DESCRIPTION:约运动即将开始','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n')
    const url=URL.createObjectURL(new Blob([body],{type:'text/calendar;charset=utf-8'}))
    const a=document.createElement('a')
    a.href=url;a.download='少年跑-约运动-'+r.date+'.ics'
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),8000)
    toast('导入系统日历后提前 10 分钟提醒，文件不含成员或地点')
  }
  function privacy(){
    const rows=db.blocked.map((id,i)=>{
      const m=db.rooms.flatMap(r=>r.members).find(m=>m.id===id)
      return `<div class="ag-blocked">${m?who(m):icon('Shield',20)}<span>${esc(m?.label||'已屏蔽的代号')}</span>${act('agAsk:'+i,'解除屏蔽','secondary push')}</div>`
    })
    modal('匿名与屏蔽',`<div class="ag-safety"><p>约局只展示本局代号，双方确认后才显示集合点。姓名、学号、跑后心情和个人轨迹不会显示给搭子。</p>
      <h3>已屏蔽 · ${rows.length}</h3>${rows.join('')||'<p>目前没有屏蔽的同学。约局中可使用「举报与屏蔽」。</p>'}
      <p class="fine">屏蔽仅影响当前账号的后续匹配。解除后不会自动加回搭子。举报只在本机演示，没有提交给学校。</p>
      ${act('privacy','查看匿名匹配规则','link wide')}</div>`)
  }
  Object.assign(actions,{
    agDate:changeDay,agPeriod:changePeriod,agRepeat:repeat,agCalendar:calendar,agSafety:privacy,
    agInvite:d=>invite(inviteFriend,d),agWish:d=>{
      if(!free(d,1260))return toast('这一天的好友意愿时段已结束')
      intention.date=d
      if(!free(d,intention.slot))intention.slot=[1140,1200,1260].find(t=>free(d,t))
      refresh()
    },
    agAsk:i=>modal('解除屏蔽？',`<p>以后可能再次匹配到该同学。已结束的约局和举报记录不会改变。</p><div class="actions">${act('agSafety','取消','secondary')+act('agFree:'+i,'确认解除','primary')}</div>`),
    agFree:i=>{db.blocked.splice(i,1);save();refresh();privacy();toast('已解除屏蔽')}
  })
  return {ensure,due,syncDay,next,times,begin,apply,block,invite,wish,label,inviteDate:()=>inviteDate}
})()
