// 吕梁学院新校区 · 学校公开信息和试点演示数据分开维护
const Luliang=(()=>{
  const id=3
  const school={name:'吕梁学院',short:'吕院',icon:'School',grounds:['田径场','南篮球场','五人制足球场'],point:['看台前白线','球场入口处','场边入口处']}
  const departments=[
    '化工与材料工程系','资源与机械工程系','建筑与土木工程系','计算机科学与技术系','物理与电子信息工程系',
    '生物与食品工程系','体育与健康系','教师教育系','数学与人工智能系','经济管理系',
    '外语系','中文系','历史文化系','艺术系','马克思主义学院'
  ]
  const sources=[
    ['学院简介','校区、校址与校训','https://www.llu.edu.cn/xxgk/xyjj.htm'],
    ['校园地图','校区轮廓和道路布局','https://www.llu.edu.cn/info/1321/6961.htm'],
    ['教学机构','院系名称','https://www.llu.edu.cn/jgsz/jxjg.htm'],
    ['体育与健康系发展巡礼','南北篮球场、足球场和校园赛事','https://tyx.llu.edu.cn/info/1560/9333.htm'],
    ['春季运动会报道','田径场 400 米跑道','https://smkxx.llu.edu.cn/info/1192/5552.htm'],
    ['第十三届环校越野赛','逸夫图书馆、英雄广场与环校传统','https://www.llu.edu.cn/info/1191/53181.htm'],
    ['新生校园指南','文华苑、文达苑和两座餐厅','https://ysx.llu.edu.cn/info/1288/1738.htm'],
    ['后勤饮食服务指南','怡丁轩餐厅、凤凰餐厅','https://hqc.llu.edu.cn/info/1697/6691.htm'],
    ['群众性体育活动材料汇编','十一人制足球赛记录（PDF）','https://pjb.llu.edu.cn/__local/5/79/25/135E78BFC18ECE41582415D6490_DE5E3E73_105C101.pdf#page=125'],
    ['《大学体育》教学大纲','2025 年 5 月汇编 · 乐跑次数参考（PDF）','https://pjb.llu.edu.cn/__local/2/E6/17/BC5B336A07A69066490488B852A_EADB6C3B_86FD7B.pdf#page=51']
  ]
  // 以下班级、学号、学生与校内约局均为虚构，名称不指向实际班级
  const groups=[
    [3,'计算机科学与技术 2301'],[8,'数学与应用数学 2401'],[6,'体育教育 2401'],
    [11,'汉语言文学 2501'],[9,'会计学 2501'],[4,'电子信息工程 2601']
  ]
  const sampleRows=[
    ['20269901','许小满',departments[3],'计算机科学与技术 2601','751201'],
    ['20269902','秦知晓',departments[3],'计算机科学与技术 2601','751202'],
    ['20269903','何辰',departments[11],'汉语言文学 2602','751203']
  ]
  // 场地只用于模拟约局。具体集合点在双方确认后才显示
  const venues=[
    [['田径场','看台前白线','标准跑道 · 每圈 400 米'],['英雄广场','图书馆前广场边','逸夫图书馆前 · 一起出发']],
    [['南篮球场','球场入口处','塑胶场地 · 11 片'],['北篮球场','球场入口处','沥青场地 · 9 片']],
    [['五人制足球场','场边入口处','5 人制 · 凑齐 10 人'],['人工草坪足球场','球场边线外','7 人制 · 凑齐 14 人'],['人工草坪足球场','看台前场边','11 人制 · 凑齐 22 人']]
  ]
  const venueIndex=q=>q.sport===2?q.format:(q.venue||0)
  const venue=q=>venues[q.sport][venueIndex(q)]
  // 以南门在下的纵向插画为坐标基准。所有坐标均为插画像素，与经纬度无关
  const width=1080,height=1480
  // 按红色跑道最外沿的两段半圆和直道圈定，避免把看台和球场算进去
  const curve=(cy,sign)=>Array.from({length:33},(_,i)=>{
    const a=Math.PI*i/32
    return [143-sign*92*Math.cos(a),cy-sign*92*Math.sin(a)]
  })
  const zones=[{id:'track',name:'塑胶田径场',color:'#008865',pts:[...curve(185,1),...curve(319,-1)]}]
  const trialTitles={1:'田径场环跑',7:'中途离场',3:'弘礼楼小环线'}
  const exitPath='M66 321 C75 397 160 423 238 401 L240 542 L454 542 L455 260 L240 260 L238 401 C160 423 75 397 66 321'
  const places={
    lib:[460,824,'逸夫图书馆前'],hero:[460,866,'英雄广场'],west:[97,854,'广场西侧'],
    hall:[168,627,'综合训练馆旁'],gate:[238,401,'田径场入口'],track:[66,321,'看台前白线'],
    zhi:[921,706,'弘智楼前'],li:[921,873,'弘礼楼前'],lawn:[752,796,'楼前绿地'],
    square:[737,553,'凤凰餐厅路口'],house:[454,542,'文华苑南侧'],canteen:[240,542,'怡丁轩餐厅旁'],
    gym:[455,260,'文体馆路口'],north:[240,260,'北篮球场旁'],
    bend:[697,1198,'南区弯道'],hoop:[860,1150,'南篮球场旁'],south:[460,1422,'南门内'],pond:[460,1275,'水景南侧']
  }
  // 线路沿示意道路绘制，分段里程为交互用样例，未作实地测绘
  const roads={
    library:['lib','hero','L460 866'],west:['hero','west','L97 854'],
    climb:['west','hall','Q78 757 168 627'],stadium:['hall','gate','Q237 550 238 401'],
    after:['zhi','li','L921 873'],plaza:['li','hero','L644 873 L640 765 L561 765 L561 866 L460 866'],
    southTurn:['li','bend','Q917 1047 697 1198'],arc:['bend','pond','Q592 1265 460 1275'],
    southWest:['pond','west','C211 1253 86 1073 97 854'],
    green:['li','lawn','L856 873 Q788 878 752 796'],
    tree:['lawn','zhi','Q830 794 862 742 Q886 714 921 706'],
    gateWalk:['south','pond','L401 1422 L401 1275 L460 1275'],byPond:['pond','bend','Q592 1265 697 1198'],
    courts:['bend','hoop','Q768 1154 860 1150'],dinner:['house','canteen','L240 542'],short:['canteen','gate','L238 401'],
    east:['hero','li','L561 866 L561 765 L640 765 L644 873 L921 873'],turn:['li','zhi','L921 706'],
    garden:['zhi','square','L921 616 Q919 554 849 554 L737 553'],dorm:['square','house','L454 542'],
    uphill:['house','gym','L455 260'],pitch:['gym','north','L240 260'],down:['north','gate','L238 401'],
    hallBack:['gate','hall','Q237 550 168 627'],southPath:['hall','west','Q78 757 97 854'],
    westPond:['west','pond','C86 1073 211 1253 460 1275'],returnEast:['bend','li','Q917 1047 921 873']
  }
  const course='M66 321 L66 183 A77 77 0 0 1 220 183 L220 321 A77 77 0 0 1 66 321 Z'
  const routes=[
    ['自习后去田径场','从逸夫图书馆走下台阶，经过英雄广场，沿西侧弯道到田径场。','图书馆 · 田径场',[['library',60],['west',270],['climb',160],['stadium',170]]],
    ['田径场四圈','看台前白线出发，每圈 400 米。和室友约好，最后一圈一起走。','标准跑道 · 4 圈',Array.from({length:4},()=>['lap',400])],
    ['弘智楼下课线','从弘智楼经过弘礼楼，沿南区弧形校道绕过水景，再向北到田径场。','穿越校园 · 单程',[['after',150],['southTurn',390],['arc',230],['southWest',610],['climb',300],['stadium',320]]],
    ['弘礼楼小环线','从弘礼楼前出发，沿绿地小径绕到弘智楼，再顺楼前步道回到起点。','东区步道 · 小环线',[['green',110],['tree',100],['after',90]]],
    ['南门到南篮球场','从南门沿水景西侧走到路口，转向东边的南篮球场。','南区 · 约球热身',[['gateWalk',140],['byPond',190],['courts',130]]],
    ['文华苑出发','在文华苑南侧集合，经过怡丁轩餐厅，和室友一起去田径场。','宿舍 · 饭后散步',[['dinner',160],['short',100]]],
    ['英雄广场环校挑战','灵感来自吕院的纪念“12·9”环校越野赛。从英雄广场出发，经过东区、文华苑和田径场绕回广场。线路为演示设计。','隐藏路线 · 环校',[['east',580],['turn',220],['garden',390],['dorm',340],['uphill',340],['pitch',280],['down',180],['hallBack',320],['southPath',300],['westPond',720],['byPond',280],['returnEast',450],['plaza',400]]]
  ]
  const landmarks=[
    ['逸夫图书馆','LibraryBig',42,50,'书页与脚步'],['田径场','Flag',16,16,'看台下的第四圈'],
    ['弘智楼','Landmark',85,45,'下课铃响，去跑步'],['弘礼楼','Leaf',85,60,'东区的一阵风'],
    ['南篮球场','Trophy',84,78,'南场见，球我带'],['文华苑','BedDouble',52,26,'宿舍一起出门']
  ].map(([name,sym,x,y,badge],i)=>({name,sym,x,y,badge,desc:routes[i][1],tag:routes[i][2],km:routes[i][3].reduce((n,v)=>n+v[1],0)/1000}))
  // 路线细节页局部取景，探索页面和教师绘制区域使用整张图
  const crops=[[0,332,730,614],[0,38,542,422],[0,300,1080,1050],[568,548,510,441],[256,969,824,511],[74,222,665,395],[0,152,1080,1214],[0,44,680,565]]
  return {id,school,departments,groups,sampleRows,sources,venues,venue,venueIndex,width,height,zones,places,roads,course,routes,landmarks,crops,trialTitles,exitPath}
})()
if(typeof module!=='undefined')module.exports=Luliang
