// 教师端和学生端共用的坐标约定。地图点均为 [经度, 纬度]，只有浏览器原始定位使用 WGS84
const GeoFence=(()=>{
  const node=typeof module!=='undefined'
  const convert=node?require('./assets/gcoord.js'):gcoord
  const model=()=>node?require('./academy.js'):Academy
  const track=[111.14454,37.58566],campus=[111.1474,37.58254]
  const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=85
  const round=p=>p.map(x=>+x.toFixed(7))
  const isFence=f=>f?.kind==='polygon'&&f.crs==='GCJ-02'&&f.enabled===true&&Number.isSafeInteger(f.version)&&f.version>0&&Array.isArray(f.areas)&&!!f.areas.length
  function toMap(p){
    if(!point(p))throw Error('坐标无效')
    return convert.transform(p,convert.WGS84,convert.GCJ02)
  }
  // 局部米制坐标用于边界相交、近边提醒和示意图。跑步测距由 Precision 单独使用 WGS84
  function frame(center){
    const lat=center[1]*Math.PI/180,w=1-.00669437999014*Math.sin(lat)**2
    const sx=111319.490793*Math.cos(lat)/Math.sqrt(w),sy=111319.490793*.99330562000986/Math.pow(w,1.5)
    return {xy:([x,y])=>[(x-center[0])*sx,(y-center[1])*sy],ll:([x,y])=>[x/sx+center[0],y/sy+center[1]]}
  }
  // 吕梁学院的定位参考，不是校方测绘数据，不自动发布
  function ring(radius=46,straight=42.2){
    const {ll}=frame(track),pts=[]
    for(let s=0;s<2;s++)for(let k=0;k<=12;k++){
      const a=(s+k/12)*Math.PI
      pts.push(round(ll([Math.cos(a)*radius,Math.sin(a)*radius+(s?-straight:straight)])))
    }
    return pts
  }
  function size(pts){
    if(!pts.length)return 0
    const p=pts.map(frame(pts[0]).xy)
    return Math.abs(p.reduce((n,[x,y],k)=>n+x*p[(k+1)%p.length][1]-y*p[(k+1)%p.length][0],0))/2
  }
  function limitTrack(pts){
    const {xy}=frame(track)
    return pts.every(p=>{
      const [x,y]=xy(p)
      return Math.hypot(x,Math.max(0,Math.abs(y)-42.2))<=55
    })
  }
  function validate(shape,school,id){
    const A=model(),h=shape.boundary,areas=shape.areas
    if(!Array.isArray(h)||!Array.isArray(shape.fields)||!Array.isArray(areas)||shape.crs!=='GCJ-02'||!point(shape.center))throw Error('请检查腾讯地图坐标。')
    if(shape.fields.length>60||areas.length>12)throw Error('每个校区最多标注 60 个场地、12 个跑区。')
    if(school===A.pilotId&&(areas.length>1||areas.some(a=>a.name!=='塑胶田径场')))throw Error('吕梁学院每个校区仅可划定一个塑胶田径场。')
    const list=[...h,...areas.flatMap(a=>a.pts),...shape.fields.map(f=>f.point)]
    if(!list.every(point))throw Error('坐标超出范围，请检查经纬度顺序。')
    const {xy}=frame(list[0]||shape.center)
    if(list.some(p=>Math.hypot(...xy(p))>30000))throw Error('标记距离过远，请检查坐标或分校区绘制。')
    const poly=pts=>{
      const p=pts.map(xy)
      if(!A.validPolygon(p)||p.some((a,i)=>{
        const b=p[(i+1)%p.length],c=p[(i+2)%p.length]
        return Math.abs((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))<1e-6&&(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1])<0
      }))throw Error('请标出 3 至 32 个不相交的顶点，边长至少 3 米，面积超过 400 平方米。')
      return p
    }
    const bounds=h.length?poly(h):null
    for(const a of areas){
      const p=poly(a.pts)
      if(school===A.pilotId&&id==='main'&&!limitTrack(a.pts))throw Error('试点只开放新校区塑胶田径场，请沿田径场外缘重新选点。')
      if(bounds&&p.some((v,k)=>!A.contains(v,bounds)||A.portion(v,p[(k+1)%p.length],[bounds])<1-1e-7))throw Error('有效跑区超出校区边界，请检查所有边线。')
    }
    if(bounds&&shape.fields.some(f=>!A.contains(xy(f.point),bounds)))throw Error('有场地超出校区边界，请先移动场地或调整边界。')
    return shape
  }
  function matches(r){
    const f=r?.geo
    if(!isFence(f)||f.school!==r.school||f.site!==r.map?.id)return false
    try{
      validate({boundary:[],fields:[],center:f.areas[0].pts[0],areas:f.areas,crs:f.crs},r.school,f.site)
      return true
    }catch{return false}
  }
  function distance(p,a,b){
    const x=b[0]-a[0],y=b[1]-a[1]
    const f=Math.min(1,Math.max(0,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)))
    return Math.hypot(p[0]-a[0]-x*f,p[1]-a[1]-y*f)
  }
  function tracker(f){
    const A=model(),{xy}=frame(f.areas[0].pts[0])
    const polygons=f.areas.map(a=>a.pts.map(xy))
    function locate(p,error=0){
      const pt=xy(p)
      let margin=-Infinity,zone=''
      for(let i=0;i<polygons.length;i++){
        const poly=polygons[i],inside=A.contains(pt,poly)
        const d=Math.min(...poly.map((a,k)=>distance(pt,a,poly[(k+1)%poly.length])))
        const signed=inside?d:-d
        if(signed>margin){margin=signed;zone=inside?f.areas[i].name:''}
      }
      return {state:error>0&&Math.abs(margin)<=error?'edge':margin>=0?'in':'out',zone,margin,point:p}
    }
    return {locate,portion:(a,b)=>A.portion(xy(a),xy(b),polygons)}
  }
  // 北向等比例投影，仅显示相对关系。图片和经纬度围栏互不反推
  function fit(points,width,height,pad){
    const {xy}=frame(points[0]||track),p=points.map(xy)
    const ranges=[0,1].map(k=>{
      const values=p.length?p.map(v=>v[k]):[0],min=Math.min(...values),max=Math.max(...values)
      return {mid:(min+max)/2,size:Math.max(max-min,32)}
    })
    const scale=Math.min((width-2*pad)/ranges[0].size,(height-2*pad)/ranges[1].size)
    const map=v=>{
      const [x,y]=xy(v)
      return [width/2+(x-ranges[0].mid)*scale,height/2-(y-ranges[1].mid)*scale]
    }
    return {map,scale}
  }
  function diagram(m){
    const points=[...m.boundary,...m.areas.flatMap(a=>a.pts),...m.fields.map(f=>f.point)]
    const width=1100,height=668,{map}=fit(points,width,height,82)
    const boundary=m.boundary.length?m.boundary.map(map):[[0,0],[width,0],[width,height],[0,height]]
    return {width,height,art:'gps-plan',edited:true,boundary,name:m.name,version:m.version,address:m.address,
      fields:m.fields.map(f=>({...f,point:map(f.point)})),areas:m.areas.map(a=>({...a,pts:a.pts.map(map)}))}
  }
  const paper='data:image/svg+xml;charset=UTF-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="668" viewBox="0 0 1100 668"><defs><pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#eaf3ee"/><path fill="none" stroke="#b6d4c5" d="M40 0H0V40"/></pattern></defs><rect width="100%" height="100%" fill="url(#grid)"/><path fill="#356252" d="M1040 42l-13 38 13-9 13 9z"/><text x="1040" y="105" text-anchor="middle" font-family="sans-serif" font-size="20" fill="#356252">N</text></svg>')
  return {toMap,point,round,track,campus,frame,isFence,matches,limitTrack,ring,validate,size,tracker,fit,diagram,paper}
})()
if(typeof module!=='undefined')module.exports=GeoFence
