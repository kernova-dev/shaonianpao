// 将脚本和样式内联到同一个入口，缩短手机网络下的等待时间，插画按需从同源加载
const fs=require('node:fs')
const path=require('node:path')
process.chdir(__dirname)
const read=file=>fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n')
const inline=(html,js=read)=>html
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>'<style>\n/* '+file+' */\n'+read(file).trimEnd()+'\n</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>'<script>\n// '+file+'\n'+js(file).trimEnd().replace(/<\/script/gi,'<\\/script')+'\n</script>')
if(require.main===module){
  const html=inline(read('web.template')).replace('<html lang="zh-CN">','<!-- 编辑 web.template 和模块源码后执行 node build.cjs -->\n<html lang="zh-CN">')
  fs.writeFileSync('index.html',html)
  console.log('index.html',Buffer.byteLength(html),'bytes')
}
module.exports={inline,read}
