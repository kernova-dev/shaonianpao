// 学生端的日期、个人训练与学期汇总。校内约定统一使用北京时间
const StudentModel=(()=>{
  const node=typeof module!=='undefined'
  const A=node?require('./academy.js'):Academy
  const M=node?require('./matching.js'):Matching
  const R=node?require('./run-model.js'):RunStats
  const minute=(now=Date.now())=>Math.floor((now+8*3600000)%86400000/60000)
  const at=(day,start)=>Date.parse(day+'T00:00:00+08:00')+60000*start
  const appointmentDate=(start,now=Date.now())=>A.shift(A.day(now),start>minute(now)?0:1)
  const dates=(now=Date.now())=>Array.from({length:7},(_,i)=>A.shift(A.day(now),i))
  const canBook=(q,now=Date.now())=>dates(now).includes(q.date)&&M.slots.includes(q.start)&&at(q.date,q.start)>now
  const dayName=(day,now=Date.now())=>day===A.day(now)?'今天':day===A.shift(A.day(now),1)?'明天':day===A.shift(A.day(now),2)?'后天':day.slice(5).replace('-','月')+'日'
  const stamp=(p,now=Date.now())=>dayName(p.date||A.day(now),now)+' '+A.stamp(p.start)
  const conflictFriend=(q,d)=>!!d.chosen&&q.date===d.wishDate&&q.start<d.start+d.minutes+5&&q.start+M.duration(q)>d.start
  function advance(d,now=Date.now()){
    let changed=false
    const today=A.day(now)
    for(const r of d.rooms){
      if(!r.date){r.date=today;changed=true}
      if(r.status==='active'&&at(r.date,r.start+M.duration(r))<=now){
        r.status='expired';r.messages=[];changed=true
      }
    }
    if(d.wish>=0||d.chosen){
      if(!d.wishDate){d.wishDate=today;changed=true}
      const end=d.chosen?d.start+d.minutes+5:d.slot+30
      if(at(d.wishDate,end)<=now){
        d.wish=-1;d.wishDate='';changed=true
        if(d.chosen){d.team=[0,1,2,3];d.chosen=null}
      }
    }
    return changed
  }
  // 当前学年以 9 月为秋季起点、2 月为春季起点，仅供个人日记分组
  function term(day){
    const y=+day.slice(0,4),m=+day.slice(5,7)
    const year=m===1?y-1:y
    const fall=m===1||m>=9
    return {title:year+' 年'+(fall?'秋':'春')+'季学期',from:year+(fall?'-09-01':'-02-01'),to:fall?(year+1)+'-01-31':year+'-08-31'}
  }
  function week(rows,today=A.day()){
    const start=A.shift(today,-A.weekday(today)),end=A.shift(start,6)
    const records=rows.filter(r=>r.date>=start&&r.date<=end&&r.date<=today)
    const days=Array.from({length:7},(_,n)=>{
      const date=A.shift(start,n)
      return {date,...R.combine(records.filter(r=>r.date===date))}
    })
    return {days,start,end,active:days.filter(d=>d.count).length,...R.combine(records)}
  }
  function summary(rows){
    const totals=R.combine(rows)
    const ordered=rows.slice().sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))
    const runs=ordered.filter(r=>r.meters>0)
    const meters=r=>r.meters
    const longest=runs.reduce((a,r)=>!a||meters(r)>meters(a)?r:a,null)
    const milestones=[['第一次记录运动',ordered[0],'Flag'],['第一次跑满 1 公里',runs.find(r=>r.meters>=1000),'Award'],
      ['第一次跑满 3 公里',runs.find(r=>r.meters>=3000),'Trophy'],['第一次跑满 5 公里',runs.find(r=>r.meters>=5000),'Medal'],
      ['第一次同频出发',runs.find(r=>r.training?.kind==='sync'),'UsersRound'],['第一次完成体测训练',runs.find(validTest),'Timer']]
      .filter(([,r])=>r)
    return {...totals,longest,first:ordered[0],milestones,days:new Set(ordered.map(r=>r.date)).size,
      evenings:ordered.filter(r=>r.start>='17:00'&&r.start<'20:00').length,
      moods:ordered.filter(r=>r.mood).length}
  }
  function goalFor(text){
    if(!/^\d{1,3}(?:\.\d)?$/.test(String(text).trim())||Number(text)<.5||Number(text)>200)throw Error('请输入 0.5 到 200 公里，最多保留一位小数。')
    return Math.round(Number(text)*1000)
  }
  function targetTime(text){
    const match=String(text).trim().match(/^(\d{1,2})[:：](\d{2})$/)
    if(!match||Number(match[2])>59)throw Error('请按分和秒填写目标时间，例如 04:30。')
    const seconds=Number(match[1])*60+Number(match[2])
    if(seconds<60||seconds>1800)throw Error('目标用时应在 01:00 至 30:00 之间。')
    return seconds*1000
  }
  function validTest(r){
    const t=r.training
    return t?.kind==='test'&&[800,1000].includes(t.distance)&&r.mode===0&&!r.edited&&r.meters===t.distance&&r.unit===200&&
      r.marks.length===t.distance/200&&r.marks.every((n,i)=>Number.isFinite(n)&&n>0&&(!i||n>r.marks[i-1]))&&r.marks.at(-1)===r.ms
  }
  const best=(rows,distance)=>rows.filter(r=>validTest(r)&&r.meters===distance).sort((a,b)=>a.ms-b.ms)[0]||null
  function syncStage(t,now=Date.now()){
    const left=t.meetAt-now
    return {left,phase:left>120000?'free':left>0?'near':left> -300000?'walk':'end'}
  }
  function meetTime(q){
    const asUTC=n=>new Date(at(q.date,n)).toISOString().replace(/[-:]/g,'').replace('.000','')
    return {from:asUTC(q.start),to:asUTC(q.start+M.duration(q))}
  }
  const questions=['跑区与定位','距离与配速','考核时段','学籍与次数','其他问题']
  const replies=['维持判定','建议补测']
  const reviewable=(s,r)=>!!r&&!r.pass&&r.status==='done'&&r.rule?.school===s.id&&r.number!=='guest'&&s.students.some(x=>x.number===r.number)
  function requestReview(s,id,index,note='',now=Date.now()){
    const r=s.runs.find(x=>x.id===id)
    if(!reviewable(s,r)||A.bound(s)?.number!==r.number)throw Error('学籍或记录已变化，请返回明细重新查看')
    if(r.review)throw Error('该记录已提交过复核')
    if(s.offline)throw Error('请先在校园跑记录中恢复模拟网络')
    const detail=note.trim()
    if(!questions[index]||detail.length>120)throw Error('请选择问题类型，补充说明限 120 字')
    r.review={state:'pending',reason:questions[index],detail,created:now}
  }
  function answerReview(s,staff,id,index,note,now=Date.now()){
    const r=s.runs.find(x=>x.id===id)
    if(staff?.school!==s.id||!reviewable(s,r)||r.review?.state!=='pending')throw Error('当前记录已处理或不属于本校')
    const reply=note.trim()
    if(!replies[index]||!reply||reply.length>160)throw Error('请填写 1 至 160 字的复核说明')
    if(s.offline)throw Error('请先恢复模拟网络再回复')
    Object.assign(r.review,{state:'answered',decision:replies[index],reply,answered:now})
  }
  return {minute,at,appointmentDate,dates,canBook,dayName,stamp,advance,conflictFriend,week,term,summary,goalFor,targetTime,validTest,best,syncStage,meetTime,
    questions,replies,reviewable,requestReview,answerReview}
})()
if(typeof module!=='undefined')module.exports=StudentModel
