// 演示名册在浏览器里解析，文件内容不离开设备
const Workbook=(()=>{
  const utf=new TextEncoder(),dec=new TextDecoder()
  const encode=x=>utf.encode(x)
  const join=parts=>{
    const all=new Uint8Array(parts.reduce((a,b)=>a+b.byteLength,0));let n=0
    for(const part of parts){all.set(part,n);n+=part.byteLength}
    return all
  }
  const safe=v=>String(v??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'')
  const xml=v=>safe(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const checksum=data=>{
    let n=0xffffffff
    for(const b of data){
      n^=b
      for(let j=0;j<8;j++)n=n&1?(n>>>1)^0xedb88320:n>>>1
    }
    return (n^0xffffffff)>>>0
  }
  const word=n=>new Uint8Array([n&255,n>>>8&255])
  const four=n=>join([word(n),word(n>>>16)])
  function pack(files){
    const local=[],directory=[]
    let offset=0
    for(const [filename,str] of Object.entries(files)){
      const name=encode(filename),data=encode(str),crc=checksum(data)
      const common=join([word(20),word(0),word(0),word(0),word(33),four(crc),four(data.length),four(data.length),word(name.length),word(0)])
      const l=join([four(0x04034b50),common,name,data])
      const central=join([four(0x02014b50),word(20),common,word(0),word(0),word(0),four(0),four(offset),name])
      local.push(l);directory.push(central);offset+=l.byteLength
    }
    const dir=join(directory),count=local.length
    return join([...local,dir,four(0x06054b50),four(0),word(count),word(count),four(dir.length),four(offset),word(0)])
  }
  function xlsx(rows,title='少年跑'){
    const pre='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    const schema='http://schemas.openxmlformats.org/',link=schema+'officeDocument/2006/relationships'
    const main=schema+'spreadsheetml/2006/main',ns=schema+'package/2006/relationships'
    const types='application/vnd.openxmlformats-officedocument.spreadsheetml.'
    const widths=rows[0].map((_,i)=>Math.min(32,Math.max(14,...rows.map(r=>String(r[i]??'').replace(/[^\x00-\xff]/g,'aa').length+4))))
    const data=rows.map((r,i)=>'<row r="'+(i+1)+'" ht="'+(i===0?30:22)+'" customHeight="1">'+r.map((v,j)=>{
      const address=String.fromCharCode(65+j)+(i+1)
      const cell=typeof v==='number'&&Number.isFinite(v)?' t="n"><v>'+v+'</v>':' t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is>'
      return '<c r="'+address+'" s="'+(i===0?1:0)+'"'+cell+'</c>'
    }).join('')+'</row>').join('')
    const end=String.fromCharCode(64+rows[0].length)+rows.length
    const files={
      '[Content_Types].xml':pre+`<Types xmlns="${schema}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${types}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${types}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${types}styles+xml"/></Types>`,
      '_rels/.rels':pre+`<Relationships xmlns="${ns}"><Relationship Id="rId1" Type="${link}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      'xl/workbook.xml':pre+`<workbook xmlns="${main}" xmlns:r="${link}"><sheets><sheet name="${xml(title)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels':pre+`<Relationships xmlns="${ns}"><Relationship Id="rId1" Type="${link}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${link}/styles" Target="styles.xml"/></Relationships>`,
      'xl/styles.xml':pre+`<styleSheet xmlns="${main}"><fonts count="2"><font><sz val="11"/><name val="Microsoft YaHei"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Microsoft YaHei"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF087951"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
      'xl/worksheets/sheet1.xml':pre+`<worksheet xmlns="${main}"><dimension ref="A1:${end}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')}</cols><sheetData>${data}</sheetData><autoFilter ref="A1:${end}"/></worksheet>`
    }
    return pack(files)
  }
  async function sheet(bytes){
    const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
    const u16=k=>data.getUint16(k,true),u32=k=>data.getUint32(k,true)
    let k=bytes.length-22
    while(k>=0&&u32(k)!==0x06054b50)k--
    if(k<0||u16(k+10)>150)throw Error('请使用未加密的 .xlsx 文件或另存为 CSV。')
    const count=u16(k+10),entries={}
    let pos=u32(k+16)
    for(let j=0;j<count;j++){
      if(u32(pos)!==0x02014b50)throw Error('工作簿目录损坏。')
      const namelen=u16(pos+28),name=dec.decode(bytes.slice(pos+46,pos+46+namelen))
      if(/^xl\/(worksheets\/sheet\d+|sharedStrings)\.xml$/.test(name))
        entries[name]={at:u32(pos+42),type:u16(pos+10),compressed:u32(pos+20),size:u32(pos+24),crc:u32(pos+16)}
      pos+=46+namelen+u16(pos+30)+u16(pos+32)
    }
    const get=async key=>{
      const {at,type,compressed,size,crc}=entries[key]
      const start=at+30+u16(at+26)+u16(at+28)
      if(size>4e6||start+compressed>bytes.length||u32(at)!==0x04034b50)throw Error('表格过大或文件损坏，请拆分后导入。')
      let raw=bytes.slice(start,start+compressed)
      if(type===8){
        if(typeof DecompressionStream==='undefined')throw Error('当前浏览器无法读取压缩表格，请改用 CSV。')
        const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
        const parts=[];let total=0
        for(;;){const part=await reader.read();if(part.done)break;total+=part.value.length;if(total>size){await reader.cancel();throw Error('表格长度异常。')}parts.push(part.value)}
        raw=join(parts)
      }else if(type!==0)throw Error('请改用标准 XLSX 文件。')
      if(raw.length!==size||checksum(raw)!==crc)throw Error('表格校验未通过。')
      const txt=dec.decode(raw)
      if(/<!DOCTYPE|<!ENTITY/i.test(txt))throw Error('不支持该工作簿。')
      const doc=new DOMParser().parseFromString(txt,'application/xml')
      if(doc.querySelector('parsererror'))throw Error('表格内容无法解析。')
      return doc
    }
    const shared='xl/sharedStrings.xml',table=Object.keys(entries).find(x=>x.startsWith('xl/worksheets/'))
    if(!table)throw Error('没有找到工作表。')
    const strings=entries[shared]?[...(await get(shared)).querySelectorAll('si')].map(e=>e.textContent):[]
    const doc=await get(table)
    return [...doc.querySelectorAll('sheetData row')].map(row=>{
      const items=[]
      for(const cell of row.querySelectorAll('c')){
        if(cell.querySelector('f'))throw Error('名单不支持公式，请复制为纯数值后重试。')
        const col=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0]
        if(!col||col.length!==1)continue
        const t=cell.getAttribute('t'),v=cell.querySelector('v')?.textContent
        items[col.charCodeAt(0)-65]=t==='s'?strings[Number(v)]:(t==='inlineStr'?cell.querySelector('is')?.textContent:v)||''
      }
      return items
    }).filter(r=>r.some(v=>v?.trim()))
  }
  const csv=rows=>'\ufeff'+rows.map(r=>r.map(v=>{
    const t=safe(v)
    return '"'+(/^\s*[=+\-@]/.test(t)?"'":'')+t.replaceAll('"','""')+'"'
  }).join(',')).join('\r\n')
  function parse(input){
    const text=input.replace(/^\ufeff/,'').trim(),sep=text.split('\n')[0].includes('\t')?'\t':','
    const rows=[];let quoted=false,row=[],v=''
    for(let i=0;i<=text.length;i++){
      const c=text[i]??'\n'
      if(c==='"'){
        if(quoted&&text[i+1]==='"'){v+='"';i++}
        else quoted=!quoted
      }else if(!quoted&&(c===sep||c==='\n')){
        row.push(v.trim());v=''
        if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
      }else if(c!=='\r')v+=c
    }
    if(quoted)throw Error('引号未闭合，请核对 CSV。')
    return rows
  }
  const columns=['学号','姓名','系部','班级','绑定码']
  function normalize(rows){
    if(!rows.length)throw Error('请先选择文件或粘贴名单。')
    const first=rows[0].map(x=>x.trim().replace(/^院系$|^学院$/,'系部'))
    if(!first.includes('学号'))return rows
    if(!columns.slice(0,4).every(s=>first.includes(s)))throw Error('表头需要包含学号、姓名、系部、班级。')
    return rows.slice(1).map(r=>columns.map(k=>r[first.indexOf(k)]??''))
  }
  async function load(file){
    if(file.size>3000000)throw Error('文件请小于 3 MB。')
    const bytes=new Uint8Array(await file.arrayBuffer())
    if(/\.xlsx$/i.test(file.name))return normalize(await sheet(bytes))
    if(!/\.(csv|tsv|txt)$/i.test(file.name))throw Error('请选 .xlsx 或 UTF-8 CSV 文件。')
    let value=dec.decode(bytes)
    if(value.includes('�'))value=new TextDecoder('gb18030').decode(bytes)
    return normalize(parse(value))
  }
  function download(rows,name,format='xlsx'){
    const blob=format==='xlsx'?new Blob([xlsx(rows,name.slice(0,29))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}):new Blob([csv(rows)],{type:'text/csv;charset=utf-8'})
    const el=document.createElement('a')
    el.href=URL.createObjectURL(blob);el.download='少年跑-'+name+'.'+format
    document.body.append(el);el.click();el.remove()
    setTimeout(()=>URL.revokeObjectURL(el.href),8000)
  }
  return {xlsx,csv,sheet,parse,normalize,columns,load,download}
})()
if(typeof module!=='undefined')module.exports=Workbook
