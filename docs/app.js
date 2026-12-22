"use strict";
const $=id=>document.getElementById(id),viewer=$('viewer'),player=$('player'),dl=$('download'),share=$('share');
let key,entries,op,localURL;
const host='https://raw.githubusercontent.com/fengnewsky-glitch/family-album-1213/';
async function decrypt(buffer){
 const bytes=new Uint8Array(buffer);
 return crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(0,12)},key,bytes.subarray(12))
}
async function load(link){
 const raw=link.trim().split('#').at(-1);
 if(!crypto.subtle){$('msg').textContent='请用手机系统浏览器打开完整的 HTTPS 链接。';return}
 if(!/^[a-zA-Z0-9_-]{43}$/.test(raw)){$('msg').textContent='需要分享者提供的完整链接，请保留 # 后面的内容。';$('manual').hidden=false;return}
 $('msg').textContent='正在打开相册…';$('manual').hidden=true;
 try {
 const bytes=Uint8Array.from(atob(raw.replaceAll('-','+').replaceAll('_','/')+'='),a=>a.charCodeAt(0));
 key=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
 const res=await fetch('./album.bin');if(!res.ok)throw Error();
 entries=JSON.parse(new TextDecoder().decode(await decrypt(await res.arrayBuffer())));
 $('link').value='';$('lock').hidden=true;$('app').hidden=false;
 $('heading').textContent='孩子们的领奖时刻';$('brand').textContent='向阳英语成长圈　·　智越未来学习中心';$('date').textContent='2026 年 12 月 13 日　 /　 颁奖典礼';document.title='孩子们的领奖时刻 · 颁奖典礼';
 draw();
 }catch{$('msg').textContent='未能打开。请确认链接完整，或检查网络后重试。';$('manual').hidden=false}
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
 const video=create('button','primary','下载视频'),cover=create('button','secondary','封面');video.onclick=()=>display(m,'save');cover.onclick=()=>display(m,'poster');tools.append(video,cover);
 card.append(pic,line,create('small','', 'MP4　·　'+(m.size/1e6).toFixed(1)+' MB'),tools);$('grid').append(card)
 }
}
function clear(){
 op?.abort();player.pause();player.removeAttribute('src');player.load();$('large').removeAttribute('src');
 if(localURL)URL.revokeObjectURL(localURL);localURL=null;dl.removeAttribute('href');share.onclick=null;
 for(const id of ['player','large','share','download','retry'])$(id).hidden=true
}
async function part(m,id,signal){
 const url=host+'media-'+m.id+'/m/'+m.id+'/'+id+'.dat';
 for(let i=0;i<4;i++){
 if(signal.aborted)throw Error();
 const ctl=new AbortController(),cancel=()=>ctl.abort(),timeout=setTimeout(cancel,90000);
 signal.addEventListener('abort',cancel,{once:true});
 try{const res=await fetch(url+(i?'?retry='+i:''),{signal:ctl.signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!res.ok)throw Error();return await decrypt(await res.arrayBuffer())}
 catch(e){if(i===3||signal.aborted)throw e;await new Promise(r=>setTimeout(r,800*(i+1)))}
 finally{clearTimeout(timeout);signal.removeEventListener('abort',cancel)}
 }
}
async function display(m,kind){
 clear();op=new AbortController();const signal=op.signal,poster=kind==='poster';
 $('name').textContent=m.name.replaceAll('_',' · ');if(!viewer.open)viewer.showModal();
 const progress=$('progress'),status=$('status');progress.value=0;progress.hidden=false;
 status.textContent=poster?'正在获取封面…':'正在准备视频，共 '+(m.size/1e6).toFixed(1)+' MB…';
 $('retry').onclick=()=>display(m,kind);
 try{
 const length=poster?1:m.parts,parts=new Array(length);let index=0,done=0;
 async function worker(){
 while(index<length&&!signal.aborted){
 const k=index++,bytes=await part(m,poster?'p':k,signal);
 if(signal.aborted)return;
 parts[k]=bytes;done+=bytes.byteLength;progress.value=poster?1:done/m.size;
 status.textContent='已读取 '+Math.round(progress.value*100)+'%　请保持此页打开'
 }}
 await Promise.all(Array.from({length:Math.min(3,length)},worker));
 if(signal.aborted)return;
 if(!poster&&done!==m.size)throw Error();
 const file=new File(parts,m.name+(poster?'_封面.jpg':'.mp4'),{type:poster?'image/jpeg':'video/mp4'});parts.length=0;
 localURL=URL.createObjectURL(file);progress.hidden=true;
 dl.href=localURL;dl.download=file.name;dl.hidden=false;dl.textContent=poster?'保存封面':'保存视频';
 if(poster){$('large').src=localURL;$('large').hidden=false}else{player.src=localURL;player.hidden=false;if(kind==='preview')player.play().catch(()=>{})}
 status.textContent=poster?'点击保存封面，手机上也可长按图片。':'视频已就绪，点击「保存视频」即可下载。';
 if(navigator.canShare?.({files:[file]})){
 share.hidden=false;share.onclick=async()=>{try{await navigator.share({files:[file]})}catch(e){if(e.name!=='AbortError')status.textContent='请改用旁边的保存按钮。'}}
 }
 if(kind==='save'&&!/Android|iPhone|iPad|MicroMessenger/i.test(navigator.userAgent)&&navigator.maxTouchPoints<2){
 dl.click();status.textContent='已请求下载。如果浏览器没有自动保存，请点「保存视频」。'
 }
 }catch{if(signal.aborted)return;op.abort();progress.hidden=true;status.textContent='文件暂时无法读取。请检查网络或换用系统浏览器重试。';$('retry').hidden=false}
}
$('query').oninput=draw;$('unlock').onclick=()=>load($('link').value);
$('close').onclick=()=>viewer.close();viewer.onclose=clear;load(location.hash);
