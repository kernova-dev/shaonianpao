// 浏览器 GPS 采样。绝对坐标仅在跟踪器闭包使用，导出相对点和每段的有效区域长度
const Precision=(()=>{
  const G=typeof module!=='undefined'?require('./geo-fence.js'):GeoFence
  const rad=Math.PI/180,a=6378137,e2=0.00669437999014
  function vector(o,p){
    const mid=(o.lat+p.lat)*rad/2,w=1-e2*Math.sin(mid)**2
    const dx=((p.lon-o.lon+540)%360-180)*rad*a*Math.cos(mid)/Math.sqrt(w)
    const dy=(p.lat-o.lat)*rad*a*(1-e2)/Math.pow(w,1.5)
    return {x:dx,y:dy,d:Math.hypot(dx,dy)}
  }
  function circlePart(a,b,radius){
    const x=b.x-a.x,y=b.y-a.y,A=x*x+y*y,B=2*(a.x*x+a.y*y),C=a.x*a.x+a.y*a.y-radius*radius
    if(A<1e-10)return C<=0?1:0
    const delta=B*B-4*A*C
    if(delta<=0)return 0
    const lo=(-B-Math.sqrt(delta))/(2*A),hi=(-B+Math.sqrt(delta))/(2*A)
    return Math.max(0,Math.min(1,hi)-Math.max(0,lo))
  }
  function gps(fence){
    const zone=G.isFence(fence)?G.tracker(fence):null
    let origin=null,prev=null,last=null,lastTime=-Infinity,raw=[],valid=0
    function reset(){prev=null;last=null;raw=[]}
    function point(pos,ageMs=0){
      const c=pos?.coords,t=pos?.timestamp
      if(!c||![c.latitude,c.longitude,c.accuracy,t,ageMs].every(Number.isFinite)||Math.abs(c.latitude)>90||Math.abs(c.longitude)>180||
        c.accuracy<=0||c.accuracy>12||ageMs>8000||ageMs< -2000)return {status:'weak',distance:0}
      if(t<=lastTime)return {status:'ignore',distance:0}
      if(zone&&Math.abs(c.latitude)>85)return {status:'weak',distance:0}
      const r={lat:c.latitude,lon:c.longitude,t,acc:c.accuracy}
      const gap=!!last&&t-last.t>12000
      if(gap)reset()
      if(prev){
        const s=(t-prev.t)/1000
        if(s<.35)return {status:'ignore',distance:0}
        const d=vector(prev,r).d
        if(d>8.7*s+Math.min(4,r.acc*.5))return {status:'jump',distance:0}
      }
      if(!origin)origin=r
      const at=v=>G.toMap([v.lon,v.lat])
      // 接受的原始点即时提示位置。平滑后的分段再裁剪里程，避免跨越场外时按整段计入
      const area=zone?zone.locate(at(r),c.accuracy):null
      const result=(v,status,distance=0,inside=0)=>{
        const q=vector(origin,v)
        return {x:q.x,y:q.y,status,distance,inside,gap,valid,...(area?{area,trackPoint:at(v)}:{})}
      }
      prev=r;lastTime=t
      // 误差较大的点适当延长平滑窗口，避免在弯道累计过多锯齿
      const coarse=r.acc>6
      raw=raw.filter(x=>t-x.t<=(coarse?4800:2200)).slice(coarse?-4:-2);raw.push(r)
      if(!last){
        last=r
        return result(r,'anchor')
      }
      // 小窗口逆方差加权。依照当前定位误差设定位移门槛，抑制静止时的锯齿
      let v=r
      if(raw.length>=2&&c.accuracy>=2){
        let w=0,dy=0,dx=0
        for(const p of raw){
          const k=1/Math.max(1,p.acc*p.acc)
          w+=k;dy+=k*(p.lat-r.lat);dx+=k*((p.lon-r.lon+540)%360-180)
        }
        v={...r,lat:r.lat+dy/w,lon:r.lon+dx/w}
      }
      const seg=vector(last,v)
      const limit=Math.max(2.7,Math.min(22,Math.max(r.acc,last.acc)*1.85))
      const quiet=Number.isFinite(c.speed)&&c.speed>=0&&c.speed<.35
      if(seg.d<limit||(quiet&&seg.d<limit*1.7)){
        // 正常连续的静止采样也会刷新时间，不将静止误判为断线
        last.t=t
        return {status:'still',distance:0,...(area?{area}:{})}
      }
      const inside=zone?zone.portion(at(last),at(v))*seg.d:fence?circlePart(vector(fence,last),vector(fence,v),fence.radius)*seg.d:0
      valid+=inside;last=v
      return result(v,'ok',seg.d,inside)
    }
    return {reset,point}
  }
  return {vector,gps,circlePart}
})()
if(typeof module!=='undefined')module.exports=Precision
