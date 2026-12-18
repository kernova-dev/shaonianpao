// 每日结算只读取本组总量及成员是否达到 1000 米，不依赖校园跑成绩
const Dorm=(()=>{
  const A=typeof module!=='undefined'?require('./academy.js'):Academy
  const seat=(id,name,face,date)=>({id,name,face,joined:date})
  function make(title,pet,limit,members,today,code){
    if(![6,7,8].includes(limit)||members.length>limit)throw Error('请选择 6、7 或 8 人。')
    if(!title.trim()||!pet.trim())throw Error('请填写宿舍名和宠物名。')
    return {code,title:title.trim(),pet:pet.trim(),members,limit,owner:members[0]?.id,
      date:today,created:today,alive:true,rebirth:0,renames:1,usedNames:0,
      awardWeeks:[],history:[],entries:[],hat:1,neck:0,place:0,decor:1}
  }
  const owner=s=>A.studentKey(s)
  function demo(s){
    const date=A.day(),before=A.shift(date,-11)
    const sample=make(s.id===A.pilotId?'文华苑 406':'406 宿舍','麦芽',6,[
      seat('p1','小陈',1,before),seat('p2','小夏',2,before),seat('p3','小唐',3,before)
    ],date,'406822')
    sample.created=before
    const set=[sample]
    if(s.id===0||s.id===A.pilotId){
      const id=A.seedNumber(s.id)
      sample.members.unshift(seat(id,'小林',0,before));sample.owner=id
    }
    for(let d=-7;d<0;d++){
      const date2=A.shift(date,d)
      const all=d!==-2&&d!==-6
      sample.history.push({date:date2,ok:true,all,life:'alive',ids:sample.members.map(m=>m.id),daily:sample.members.map((m,i)=>all||i<2?1400:600)})
    }
    for(const [id,meters] of [['p1',1430],['p2',680],['p3',420]])sample.entries.push({id,meters,date,key:'init'+id})
    return set
  }
  function rooms(s){
    if(!s.rooms)s.rooms=demo(s)
    return s.rooms
  }
  function active(s){return rooms(s).find(g=>g.members.some(m=>m.id===owner(s)))}
  function attach(s,g){
    if(active(s))throw Error('已有宿舍，请先退出当前组。')
    if(g.members.length>=g.limit)throw Error('该宿舍已满员。')
    const who=A.bound(s)
    if(!who)throw Error('请先绑定本校学籍。')
    advance(g,A.day())
    g.members.push(seat(who.number,who.name,0,g.date))
    if(!g.owner)g.owner=who.number
  }
  function join(s,code){
    const g=rooms(s).find(x=>x.code===code.trim())
    if(!g)throw Error('本校没有这个邀请码。')
    attach(s,g)
    return g
  }
  function create(s,title,pet,limit){
    let code
    do{code=String(Math.floor(100000+Math.random()*899999))}while(rooms(s).some(g=>g.code===code))
    const g=make(title,pet,limit,[],A.day(),code)
    attach(s,g);rooms(s).unshift(g);return g
  }
  function leave(s){
    const g=active(s)
    if(!g)return
    g.members=g.members.filter(m=>m.id!==owner(s))
    if(g.owner===owner(s))g.owner=g.members[0]?.id||''
  }
  function add(g,id,meters,key){
    if(!g||!g.members.some(m=>m.id===id)||!Number.isFinite(meters)||meters<=0||g.entries.some(x=>x.key===key))return false
    g.entries.push({id,meters,key,date:g.date});return true
  }
  function stats(g){
    const daily=g.members.map(m=>g.entries.filter(x=>x.id===m.id&&x.date===g.date).reduce((sum,e)=>sum+e.meters,0))
    const total=daily.reduce((n,m)=>n+m,0)
    const count=daily.filter(m=>m>=1000).length,ok=count>=2,all=count===g.members.length&&count>0
    const hp=g.alive?Math.min(100,Math.floor(total/60)):0
    const mood=!g.alive?'等待重生':hp>=85?'活力满满':hp>=55?'精力充沛':hp>=30?'状态不错':'有点困了'
    return {daily,total,count,ok,all,hp,mood}
  }
  function settle(g){
    const date=g.date,st=stats(g)
    const ids=g.members.map(m=>m.id)
    let event='平安度过'
    if(g.alive&&!st.ok){g.alive=false;g.rebirth=0;event='宠物死亡'}
    else if(!g.alive){
      g.rebirth=st.ok?g.rebirth+1:0
      event=st.ok?'恢复 '+g.rebirth+' / 3':'连续天数重置'
      if(g.rebirth===3){g.alive=true;g.rebirth=0;event='重生成功'}
    }
    g.history.push({date,ok:st.ok,all:st.all,daily:st.daily,ids,life:g.alive?'alive':'dead',event})
    if(A.weekday(date)===6&&!g.awardWeeks.includes(date)){
      const week=g.history.slice(-7)
      const perfect=week.length===7&&week.every((r,i)=>r.date===A.shift(date,i-6)&&r.all&&r.ids.length===ids.length&&ids.every(id=>r.ids.includes(id)))
      if(perfect){g.awardWeeks.push(date);g.renames++;event+=' · 改名机会 +1'}
    }
    g.date=A.shift(date,1);g.entries=[];g.history=g.history.slice(-35)
    return {event,st}
  }
  function advance(g,today){
    if(g.date>=today)return false
    while(g.date<today){
      settle(g)
      if(!g.alive&&g.date<A.shift(today,-36))g.date=A.shift(today,-36)
    }
    return true
  }
  function rename(g,name){
    if(!name.trim()||Array.from(name.trim()).length>8)throw Error('请填写 1 至 8 个字符的名字。')
    if(g.pet===name.trim())throw Error('名字还没有变化。')
    if(!g.renames)throw Error('改名次数已用完，等全员一周全勤再来。')
    g.pet=name.trim();g.renames--;g.usedNames++
  }
  function play(g,kind){
    if(kind==='week'){
      if(!g.members.length)throw Error('请先加入宿舍。')
      while(A.weekday(g.date)!==0)play(g,'ok')
      for(let i=0;i<7;i++)play(g,'all')
      return '全员周一至周日全勤 · 改名机会 +1'
    }
    // 沙盒中按独立场景结算该日，不写回真实组
    if(kind!=='now'){
      g.entries=[]
      if(g.members.length<2)g.members.push(seat('pretend','模拟室友',2,g.date))
      const count=kind==='all'?g.members.length:kind==='ok'?2:1
      for(let i=0;i<count;i++)add(g,g.members[i].id,1200+i*40,'p'+i)
    }
    return settle(g).event
  }
  return {seat,make,demo,rooms,active,join,create,leave,add,stats,advance,settle,rename,play}
})()
if(typeof module!=='undefined')module.exports=Dorm
