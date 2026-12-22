'use strict';
const $=id=>document.getElementById(id), viewer=$('viewer'), player=$('player'), dl=$('download'), share=$('share');
const wx=/MicroMessenger/i.test(navigator.userAgent),ios=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(/Macintosh/i.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
const sizes={"10":{"size":9625858,"parts":7,"coverSize":748537},"11":{"size":9660959,"parts":7,"coverSize":819227},"12":{"size":9290702,"parts":6,"coverSize":757953},"13":{"size":8950026,"parts":6,"coverSize":712654},"14":{"size":8708945,"parts":6,"coverSize":698164},"15":{"size":6153095,"parts":4,"coverSize":775230},"16":{"size":10142831,"parts":7,"coverSize":745321},"17":{"size":4213280,"parts":3,"coverSize":769888},"18":{"size":8476175,"parts":6,"coverSize":731211},"19":{"size":10081793,"parts":7,"coverSize":769348},"20":{"size":10084656,"parts":7,"coverSize":768697},"21":{"size":8335733,"parts":6,"coverSize":558499},"22":{"size":9874302,"parts":7,"coverSize":641003},"23":{"size":11083603,"parts":8,"coverSize":720599},"24":{"size":8343650,"parts":6,"coverSize":665955},"25":{"size":10418951,"parts":7,"coverSize":710271},"01":{"size":10254058,"parts":7,"coverSize":773828},"02":{"size":12243061,"parts":8,"coverSize":800291},"03":{"size":11280484,"parts":8,"coverSize":754371},"04":{"size":9960280,"parts":7,"coverSize":730199},"05":{"size":9768906,"parts":7,"coverSize":744654},"06":{"size":9848936,"parts":7,"coverSize":789172},"07":{"size":9331936,"parts":6,"coverSize":780011},"08":{"size":9385804,"parts":6,"coverSize":752899},"09":{"size":11117459,"parts":8,"coverSize":714620}};
const raw='https://raw.githubusercontent.com/fengnewsky-glitch/family-album-1213/';
const cache=new Map();
const mb=n=>(n/1e6).toFixed(1)+' MB';
let key,entries,op,url,fragment,active,mode;
async function decrypt(bytes){
 return crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(0,12)},key,bytes.subarray(12));
}
function promptLink(message){
 $('msg').textContent=message;$('manual').hidden=false;
}
async function load(link){
 const secret=link.trim().split('#').at(-1);
 if(!crypto.subtle)return promptLink('请用系统浏览器打开完整的 HTTPS 链接。');
 if(!/^[a-zA-Z0-9_-]{43}$/.test(secret))return promptLink('请粘贴完整的相册链接，保留 # 后面的内容。');
 $('msg').textContent='正在打开相册…';$('manual').hidden=true;
 try{
 const bytes=Uint8Array.from(atob(secret.replaceAll('-','+').replaceAll('_','/')+'='),a=>a.charCodeAt(0));
 key=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
 const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),24000);
 try{
 const res=await fetch('./album.bin',{signal:ctl.signal});if(!res.ok)throw Error();
 entries=JSON.parse(new TextDecoder().decode(await decrypt(new Uint8Array(await res.arrayBuffer()))));
 }finally{clearTimeout(tm)}
 fragment=secret;$('link').value='';$('lock').hidden=true;$('app').hidden=false;
 $('heading').textContent='孩子们的领奖时刻';$('brand').textContent='向阳英语成长圈　·　智越未来学习中心';$('date').textContent='2026 年 12 月 13 日　 /　 颁奖典礼';document.title='孩子们的领奖时刻 · 颁奖典礼';
 if(wx)$('help').textContent='微信内可预览。保存到相册，建议点右上角「···」，选择「在浏览器打开」。';
 draw();
 const id=new URLSearchParams(location.search).get('clip');
 const item=entries.find(m=>m.id===id);if(item)display(item,'phone')
 }catch{promptLink('未能打开。请检查网络，重新粘贴完整链接。')}
}
function create(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el}
function draw(){
 const match=$('query').value.trim().toLowerCase().replace(/\s/g,'');
 const filtered=entries.filter(m=>m.name.replaceAll('_','').toLowerCase().includes(match));
 $('grid').replaceChildren();$('count').textContent=filtered.length+' / '+entries.length+' 条';$('none').hidden=filtered.length>0;
 for(const m of filtered){
 const title=m.name.slice(3).replaceAll('_',' · '), card=create('article'),pic=create('button','pic'),img=create('img'),line=create('h2'),tools=create('div','tools');
 img.src='data:image/jpeg;base64,'+m.poster;img.alt=title;pic.append(img,create('span','', '▶ '+Math.floor(m.secs/60)+':'+String(m.secs%60).padStart(2,'0')));pic.onclick=()=>display(m,'preview');
 line.append(create('span','num',m.id),title);
 const video=create('button','primary','下载视频'),cover=create('button','secondary','封面'),original=create('button','original','原画质 1080p · '+mb(m.size));
 video.onclick=()=>display(m,'phone');cover.onclick=()=>display(m,'poster');original.onclick=()=>display(m,'full');tools.append(video,cover);
 card.append(pic,line,create('small','', '手机版 720p · '+mb(sizes[m.id].size)),tools,original);$('grid').append(card)
 }
}
function clear(){
 op?.abort();player.pause();player.removeAttribute('src');player.removeAttribute('poster');player.load();$('large').removeAttribute('src');
 if(url)URL.revokeObjectURL(url);url=null;dl.removeAttribute('href');share.onclick=null;
 for(const id of ['player','large','share','download','retry','manualCopy','smaller','tips'])$(id).hidden=true
}
function stop(){clear();cache.clear();active=null}
function remember(k,bytes){
 cache.set(k,bytes);
 if(cache.size>10)cache.delete(cache.keys().next().value);
}
async function retrieve(m,k,source,signal,onBytes,onRetry){
 const original=source==='full',file=m.id+'/'+k;
 const cacheKey=source+'/'+file;
 if(cache.has(cacheKey)){const v=cache.get(cacheKey);onBytes(v.byteLength);return v}
 const primary=original?raw+'media-'+m.id+'/m/'+file+'.dat':'./phone/'+file+'.bin';
 for(let t=0;t<3;t++){
 if(signal.aborted)throw Error();
 const ctl=new AbortController(),cancel=()=>ctl.abort();
 let timer;
 function arm(){clearTimeout(timer);timer=setTimeout(cancel,original?20000:13000)}
 signal.addEventListener('abort',cancel,{once:true});
 try{
 arm();
 const target=t===2&&!original?raw+'main/docs/phone/'+file+'.bin':primary+(t?'?try='+t:'');
 const res=await fetch(target,{signal:ctl.signal,credentials:'omit',referrerPolicy:'no-referrer'});
 if(!res.ok)throw Error();
 let bytes;
 if(res.body?.getReader){
 const reader=res.body.getReader(),pieces=[];let count=0;
 while(true){
 const {done,value}=await reader.read();if(done)break;
 arm();pieces.push(value);count+=value.byteLength;onBytes(Math.max(0,count-28))
 }
 bytes=new Uint8Array(count);let j=0;for(const piece of pieces){bytes.set(piece,j);j+=piece.length}
 }else bytes=new Uint8Array(await res.arrayBuffer());
 clearTimeout(timer);
 const plain=await decrypt(bytes);
 if(signal.aborted)throw Error();
 if(!original)remember(cacheKey,plain);
 onBytes(plain.byteLength);
 return plain
 }catch(e){
 if(t===2||signal.aborted)throw e;
 onRetry();await new Promise(r=>setTimeout(r,500*(t+1)))
 }finally{clearTimeout(timer);signal.removeEventListener('abort',cancel)}
 }
}
async function display(m,kind){
 clear();if(active!==m)cache.clear();active=m;mode=kind;
 op=new AbortController();const signal=op.signal,poster=kind==='poster',full=kind==='full',source=poster?'poster':full?'full':'phone';
 const spec=full?m:sizes[m.id],size=poster?spec.coverSize:spec.size,length=poster?1:spec.parts;
 const progress=$('progress'),status=$('status'),tips=$('tips');
 $('name').textContent=m.name.replaceAll('_',' · ');if(!viewer.open)viewer.showModal();
 viewer.scrollTop=0;progress.value=0;progress.hidden=false;
 const label=poster?'高清封面':full?'原画质 1080p':'手机版 720p';
 $('format').textContent=label+' · '+mb(size);
 status.textContent='正在连接…';$('copy').textContent='复制本条链接';
 $('smaller').hidden=!full;$('smaller').onclick=()=>display(m,'phone');
 $('retry').onclick=()=>display(m,kind);
 tips.hidden=!wx;tips.textContent=wx?'微信内保存受限时，请点右上角「···」在浏览器打开，或复制本条链接到'+(ios?' Safari。':'系统浏览器。'):'';
 const counts=Array(length).fill(0),parts=new Array(length);let index=0,last=Date.now(),shown=0;
 function paint(force){
 if(signal.aborted)return;
 const sum=Math.min(size,counts.reduce((a,b)=>a+b,0));
 if(!force&&Date.now()-shown<120)return;
 shown=Date.now();progress.value=sum/size;
 status.textContent=sum?'已接收 '+mb(sum)+' / '+mb(size)+'　'+Math.min(99,Math.floor(sum*100/size))+'%':'正在连接…';
 }
 const tick=setInterval(()=>{const elapsed=Math.floor((Date.now()-last)/1000);if(elapsed>=4&&!signal.aborted)status.textContent='网络较慢，已等待 '+elapsed+' 秒。暂停后会自动重试。'},1000);
 try{
 async function worker(){
 while(index<length&&!signal.aborted){
 const j=index++;
 const b=await retrieve(m,poster?'p':j,source,signal,n=>{last=Date.now();counts[j]=n;paint(false)},()=>{if(!signal.aborted){last=Date.now();status.textContent='连接中断，正在重试当前片段…'}});
 if(signal.aborted)return;
 parts[j]=b;paint(true)
 }}
 await Promise.all(Array.from({length:Math.min(full?2:3,length)},worker));
 if(signal.aborted)return;
 if(parts.reduce((sum,b)=>sum+b.byteLength,0)!==size)throw Error();
 const filename=m.name+(poster?'_封面.jpg':full?'.mp4':'_720p.mp4'),type=poster?'image/jpeg':'video/mp4';
 const file=typeof File==='function'?new File(parts,filename,{type}):new Blob(parts,{type});parts.length=0;
 url=URL.createObjectURL(file);progress.hidden=true;
 dl.href=url;dl.download=filename;dl.hidden=false;dl.textContent=poster?'保存封面':'下载到文件';
 if(poster){$('large').src=url;$('large').hidden=false}else{player.poster='data:image/jpeg;base64,'+m.poster;player.src=url;player.hidden=false;if(kind==='preview')player.play().catch(()=>{})}
 status.textContent=poster?'点「保存封面」或长按上图。':'视频已就绪。点「下载到文件」保存。';
 let canShare=false;
 try{canShare=!!navigator.share&&!!navigator.canShare?.({files:[file]})}catch{}
 if(canShare){
 share.hidden=false;share.textContent=ios?'存到相册':'分享或存储';
 status.textContent=ios?'点「存到相册」，在系统菜单里选择「'+(poster?'存储图像':'存储视频')+'」。':'文件已就绪，可下载或通过系统菜单分享。';
 share.onclick=async()=>{try{await navigator.share({files:[file]})}catch(e){if(e.name!=='AbortError')status.textContent='请使用下载按钮，或复制本条链接到系统浏览器。'}}
 }else if(ios&&!wx&&!poster){status.textContent='点「下载到文件」，在「文件」里打开视频，点分享再选「存储视频」。'}
 }catch{
 if(signal.aborted)return;op.abort();progress.hidden=true;status.textContent=full?'原画质线路未连上，请切换到手机版。':'下载中断。点「继续下载」保留已接收的片段。';
 $('retry').hidden=false;$('retry').textContent=full?'重试原画质':'继续下载';
 tips.hidden=false;tips.textContent='仍然打不开时，复制本条链接到'+(ios?' Safari':'系统浏览器')+'，或切换 Wi-Fi 和移动网络。'
 }finally{clearInterval(tick)}
}
$('copy').onclick=async()=>{
 if(!active)return;
 const address=new URL('./mobile.html',location.href);address.searchParams.set('clip',active.id);address.hash=fragment;
 try{await navigator.clipboard.writeText(address.href);$('copy').textContent='已复制，到浏览器粘贴打开'}
 catch{$('manualCopy').hidden=false;$('manualCopy').value=address.href;$('manualCopy').select();$('copy').textContent='请长按下方链接复制'}
};
$('query').oninput=draw;$('unlock').onclick=()=>load($('link').value);
$('close').onclick=()=>viewer.close();viewer.onclose=stop;load(location.hash);
