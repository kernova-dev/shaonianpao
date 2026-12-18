// 普通跑步的计算。单位统一为米、毫秒，和同频跑的加速预演分开。
const RunStats=(()=>{
  const pad=x=>String(x).padStart(2,'0')
  const dateKey=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
  const displayTime=ms=>{
    const n=Math.max(0,Math.floor(ms/1000))
    return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(pad).join(':')
  }
  const pace=(ms,meters)=>{
    if(!(meters>0&&ms>0))return '–′––″'
    const seconds=Math.round(ms/meters)
    return seconds>0?Math.floor(seconds/60)+'′'+pad(seconds%60)+'″':'<1″'
  }
  const km=meters=>(meters/1000).toFixed(2)
  const elapsed=(run,now)=>run.used+(run.since==null?0:Math.max(0,now-run.since))
  const combine=rows=>{
    const sum=rows.reduce((v,r)=>{
      v.meters+=r.meters
      v.ms+=r.ms
      if(r.meters>0)v.timed+=r.ms
      return v
    },{meters:0,ms:0,timed:0})
    return {...sum,count:rows.length,pace:pace(sum.timed,sum.meters)}
  }
  function recent(rows,now=new Date()){
    const days=Array.from({length:7},(_,i)=>{
      const d=new Date(now);d.setDate(d.getDate()-6+i)
      return {label:i===6?'今':'日一二三四五六'[d.getDay()],date:dateKey(d),meters:0,count:0}
    })
    const selected=rows.filter(r=>{
      const day=days.find(d=>d.date===r.date)
      if(day){day.meters+=r.meters;day.count++}
      return !!day
    })
    return {days,rows:selected,...combine(selected)}
  }
  // 只用经纬度差进行局部投影，返回相对起点的米数。经纬度仅在采样器的闭包内短暂保留。
  function delta(a,b){
    const toRadian=Math.PI/180
    const dx=((b.lon-a.lon+540)%360-180)*toRadian
    const dy=(b.lat-a.lat)*toRadian
    const lat=(a.lat+b.lat)*toRadian/2
    const east=6371008.8*Math.cos(lat)*dx, north=6371008.8*dy
    return {east,north,length:Math.hypot(east,north)}
  }
  // 采样中断或点击暂停后重新分段，不为缺失的路程连直线。
  function gps(){
    let last=null,origin=null,x=0,y=0
    function reset(){last=null}
    function point(pos,ageMs=0){
      const c=pos?.coords
      if(!c||![c.latitude,c.longitude,c.accuracy,pos.timestamp].every(Number.isFinite)||
        Math.abs(c.latitude)>90||Math.abs(c.longitude)>180||c.accuracy<0||c.accuracy>35||ageMs>15000)
        return {status:'weak'}
      const now={lat:c.latitude,lon:c.longitude,accuracy:c.accuracy,t:pos.timestamp}
      if(!last||now.t-last.t>30000){
        if(!origin)origin=now
        const anchor=delta(origin,now)
        x=anchor.east;y=anchor.north
        last=now
        return {status:'anchor',x:Math.round(x),y:Math.round(y),distance:0}
      }
      const sec=(now.t-last.t)/1000
      if(sec<=0)return {status:'ignore'}
      const {east,north,length}=delta(last,now)
      if(length<Math.max(3,Math.min(12,(last.accuracy+now.accuracy)*.25)))return {status:'still'}
      if(length/sec>12)return {status:'jump'}
      last=now;x+=east;y+=north
      return {status:'ok',x:Math.round(x),y:Math.round(y),distance:length}
    }
    return {point,reset}
  }
  // 拆分跨越整公里的采样段，暂停期的时间不会传入。
  function splitTimes(list,from,to,t1,t2){
    if(!(to>from&&t2>=t1))return
    let next=1000*(1+Math.floor(from/1000))
    for(;next<=to;next+=1000)list.push(Math.round(t1+(t2-t1)*(next-from)/(to-from)))
  }
  function segments(r){
    if(!r.marks?.length)return []
    const rows=r.marks.map((t,i)=>({meters:r.unit,ms:t-(r.marks[i-1]||0)}))
    const remaining=r.meters-r.marks.length*r.unit
    if(remaining>=1&&r.ms>r.marks.at(-1))rows.push({meters:remaining,ms:r.ms-r.marks.at(-1)})
    return rows
  }
  function metersInput(text){
    const v=String(text).trim().replace('。','.').replace(',','.')
    if(!v)return 0
    if(!/^(?:\d{1,3}(?:\.\d{0,3})?|\.\d{1,3})$/.test(v)||Number(v)>500)return null
    return Math.round(Number(v)*1000)
  }
  return {dateKey,displayTime,pace,km,elapsed,recent,combine,gps,splitTimes,segments,metersInput,pad}
})()
if(typeof module!=='undefined')module.exports=RunStats
