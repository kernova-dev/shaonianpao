// 少年跑 · 纯计算，浏览器与 Node 共用
const RunModel = (() => {
  const profiles = [
    { name:'散散步', image:'leaf', pace:750, detail:'一路散步' },
    { name:'走走跑跑', image:'phones', pace:600, detail:'跑走交替' },
    { name:'轻松跑', image:'shoe', pace:420, detail:'轻松跑' },
    { name:'挑战一下', image:'fire', pace:330, detail:'活力跑' }
  ]
  const people = [
    { name:'小林', image:'lin', color:'#008a57' },
    { name:'阿澈', image:'chen', color:'#367be6', profile:3 },
    { name:'小唐', image:'tang', color:'#ec7633', profile:1 },
    { name:'小夏', image:'xia', color:'#a16bc4', profile:0 }
  ]
  const intents = ['今晚想跑步','想找个人散步','有人陪就去','安静跑，不聊天','今天只想慢跑']
  // 示例好友只在双方意愿相容、时段相交时向用户展示
  const intentions = [
    { id:1, from:1200, to:1260, accepts:[0,2,3,4] },
    { id:2, from:1140, to:1200, accepts:[0,2,4] },
    { id:3, from:1200, to:1260, accepts:[1,2] }
  ]
  const match = (wish, start) => intentions.filter(x =>
    x.accepts.includes(wish) && x.from <= start && x.to >= start + 30
  )
  const clock = min => [Math.floor(min/60)%24,Math.floor(min)%60].map(x=>String(x).padStart(2,'0')).join(':')
  const distance = laps => (laps * 0.4).toFixed(1)
  const together = 5
  function plan({profile,minutes,team}) {
    return team.map(id => {
      const member = people[id]
      const state = profiles[id === 0 ? profile : member.profile]
      const goal = Math.floor(minutes * 60 / (state.pace * 0.4))
      return {...member, id, state, goal, steps:[{time:0, laps:0, goal}]}
    })
  }
  // 减量时只重新分配余下路程，保留已走过的位置和回放历史
  function stateAt(member, time, minutes) {
    const step = [...member.steps].reverse().find(s => s.time <= time)
    const {goal} = step
    const laps = time < minutes ?
      step.laps + (goal - step.laps) * (time - step.time) / (minutes - step.time) :
      goal + Math.min(1, (time-minutes)/together)
    return {goal, laps, canReduce: time < minutes && goal-1 >= laps}
  }
  function reduce(member,time,minutes) {
    const {goal,laps,canReduce} = stateAt(member,time,minutes)
    if (!canReduce) return false
    member.steps = member.steps.filter(step=>step.time<time)
    member.steps.push({time,laps,goal:goal-1})
    return true
  }
  const earn = (group,firstVisit) => 10 + (group ? 5 : 0) + (firstVisit ? 5 : 0)
  return {profiles,people,intents,match,clock,distance,together,plan,stateAt,reduce,earn}
})()
if (typeof module !== 'undefined') module.exports = RunModel
