(function(){
'use strict';
var D=window.ONECUT_DATA,E=window.ONECUT_ENGINE,levels=D.levels;
var $=function(id){return document.getElementById(id);};
var KEY='onecut.v2',store,saveOK=true,view='home',selected=0,mode='formal',phase='idle',run=null,lastResult=null;
var images={},initialized=false,failed=false,toastTimer=0,frame=0,lastFrame=0,audio=null;
var helpBack='home',settingsBack='home',rulesBack='ready',detailBack='album',detailTab='precision',albumScroll=0;
var medals={pass:'通关章',silver:'银章',gold:'金章',perfect:'封神章'};
var chapters=['识形','破形','入微'];
var skinDefs=[{id:'knife_meteorite',name:'初锋',material:'陨铁匕首',desc:'陨铁晶纹，沉静而锋利。',need:'初始收藏'}, {id:'knife_marble',name:'凝霜',material:'汉白玉匕首',desc:'白石灰脉，藏一寸清光。',need:'正式通关八个不同关卡'}, {id:'knife_gold',name:'鎏金',material:'黄金匕首',desc:'金色锋芒，为精准加冕。',need:'二十四关全部获得金章以上'}];
function text(id,t){$(id).textContent=t;}
function el(tag,cls,content){var n=document.createElement(tag);if(cls)n.className=cls;if(content!==undefined)n.textContent=content;return n;}
function clear(n){while(n.firstChild)n.removeChild(n.firstChild);}
function pad(n){return String(n).padStart(2,'0');}
function num(n){return Number(n.toFixed(3)).toString();}
function delta(n){return n>0&&n<0.001?'<0.001':n.toFixed(3);}
function seconds(ms){return(ms/1000).toFixed(3);}
function dateLabel(stamp){var d=new Date(stamp);return isNaN(d.getTime())?'':(d.getMonth()+1)+'月'+d.getDate()+'日';}
function fresh(){return{schemaVersion:2,geometryVersion:D.geometryVersion,rulesVersion:D.rulesVersion,settings:{sound:true,reduced:window.matchMedia('(prefers-reduced-motion: reduce)').matches,clean:false},tutorialSeen:false,equipped:'knife_meteorite',selected:0,records:{},pending:null};}
function record(i){var id=levels[i].id;if(!store.records[id])store.records[id]=E.emptyRecord();return store.records[id];}
function validLine(line){return line&&['p0','p1'].every(function(k){return Array.isArray(line[k])&&line[k].length===2&&line[k].every(function(v){return typeof v==='number'&&isFinite(v)&&Math.abs(v)<=5000;});});}
function cleanRun(v,l){
 if(!v||typeof v.elapsedMs!=='number'||!isFinite(v.elapsedMs)||v.elapsedMs<0)return null;
 var o={elapsedMs:Math.min(v.elapsedMs,3600000),at:typeof v.at==='string'?v.at.slice(0,40):new Date().toISOString(),status:v.status,line:null,delta:null,ratioA:null,medal:null};
 if(v.status==='timeout'||v.status==='interrupted'){o.status=v.status;return o;}
 if(!validLine(v.line))return null;
 try{var g=E.slice(l,v.line.p0,v.line.p1);if(!g||!g.valid)return null;var a=E.award(l,g.delta,o.elapsedMs);if(a.status==='invalid')return null;o.line=v.line;o.delta=g.delta;o.ratioA=g.ratioA;o.status=a.status;o.medal=a.medal;return o;}catch(ignore){return null;}
}
function loadStore(){
 var raw=null,s=fresh();
 try{
  raw=localStorage.getItem(KEY);if(!raw)return s;var v=JSON.parse(raw);
  if(!v||v.schemaVersion!==2||v.geometryVersion!==D.geometryVersion||v.rulesVersion!==D.rulesVersion){try{localStorage.setItem('onecut.archive',raw);}catch(ignore){}return s;}
  if(v.settings){['sound','reduced','clean'].forEach(function(k){if(typeof v.settings[k]==='boolean')s.settings[k]=v.settings[k];});}
  s.tutorialSeen=!!v.tutorialSeen;s.selected=Number.isInteger(v.selected)&&v.selected>=0&&v.selected<24?v.selected:0;
  if(skinDefs.some(function(k){return k.id===v.equipped;}))s.equipped=v.equipped;
  levels.forEach(function(l){var old=v.records&&v.records[l.id];if(!old)return;var r=E.emptyRecord();r.attemptCount=typeof old.attemptCount==='number'&&isFinite(old.attemptCount)?Math.max(0,Math.min(10000000,Math.floor(old.attemptCount))):0;r.firstDelta=typeof old.firstDelta==='number'&&old.firstDelta>=0&&old.firstDelta<=50?old.firstDelta:null;
   ['bestPrecisionRun','fastestPassRun','bestMedalRun'].forEach(function(k){var x=cleanRun(old[k],l);if(x&&(k==='bestPrecisionRun'?x.line&&x.status!=='timeout':x.status==='passed'))r[k]=x;});
   r.history=Array.isArray(old.history)?old.history.slice(-20).map(function(x){return cleanRun(x,l);}).filter(Boolean):[];
   if(old.practice&&validLine(old.practice.line)&&typeof old.practice.elapsedMs==='number'&&isFinite(old.practice.elapsedMs)&&old.practice.elapsedMs>=0){var p=E.slice(l,old.practice.line.p0,old.practice.line.p1);if(p&&p.valid)r.practice={line:old.practice.line,delta:p.delta,ratioA:p.ratioA,elapsedMs:old.practice.elapsedMs,at:old.practice.at,status:'practice',medal:null};}
   s.records[l.id]=r;
  });
  if(v.pending&&levels.some(function(l){return l.id===v.pending.levelId;})){var id=v.pending.levelId,r=s.records[id]||E.emptyRecord();r.history.push({status:'interrupted',medal:null,line:null,delta:null,ratioA:null,elapsedMs:0,at:new Date().toISOString()});r.history=r.history.slice(-20);s.records[id]=r;}
 }catch(ignore){if(raw){try{localStorage.setItem('onecut.damaged',raw);}catch(ignored){}}saveOK=false;}
 return s;
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(store));saveOK=true;return true;}catch(ignore){saveOK=false;return false;}}
function summary(){var passed=0,gold=0,perfect=0;levels.forEach(function(l,i){var r=record(i),m=r.bestMedalRun?E.rank(r.bestMedalRun.medal):0;if(m){passed++;if(m>=3)gold++;if(m===4)perfect++;}});return{passed:passed,gold:gold,perfect:perfect};}
function unlocked(){var n=0;while(n<23&&record(n).bestMedalRun)n++;return n;}
function skinUnlocked(id){var s=summary();return id==='knife_meteorite'||(id==='knife_marble'&&s.passed>=8)||(id==='knife_gold'&&s.gold===24);}
function currentSkin(){return skinDefs.filter(function(k){return k.id===store.equipped;})[0]||skinDefs[0];}
function notify(t){clearTimeout(toastTimer);text('toast',t);$('toast').classList.add('visible');toastTimer=setTimeout(function(){$('toast').classList.remove('visible');},2400);}
function show(name){
 document.querySelectorAll('.screen').forEach(function(n){var on=n.id==='screen-'+name;n.classList.toggle('active',on);n.setAttribute('aria-hidden',on?'false':'true');});view=name;
 requestAnimationFrame(function(){drawView();var h=$('screen-'+name).querySelector('h1,h2');if(h&&name!=='play'){try{h.focus({preventScroll:true});}catch(ignore){}}});
}
function warmAudio(){if(!store||!store.settings.sound)return;try{if(!audio){var A=window.AudioContext||window.webkitAudioContext;if(A)audio=new A();}if(audio&&audio.state==='suspended')audio.resume().catch(function(){});}catch(ignore){}}
function tone(f,dur,delay,type){if(!audio||audio.state!=='running'||!store.settings.sound)return;try{var o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+(delay||0);o.type=type||'sine';o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.055,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+dur+.02);}catch(ignore){}}
function cutSound(){tone(580,.09,0,'triangle');tone(280,.12,.025,'sine');}
function fit(c){var r=c.getBoundingClientRect(),w=Math.max(1,r.width),h=Math.max(1,r.height),dpr=Math.min(window.devicePixelRatio||1,2);if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);}var ctx=c.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);return{ctx:ctx,w:w,h:h};}
function path(ctx,p){ctx.beginPath();p.forEach(function(v,i){if(i)ctx.lineTo(v[0],v[1]);else ctx.moveTo(v[0],v[1]);});ctx.closePath();}
function transform(c){var r=c.getBoundingClientRect(),s=Math.min(r.width,r.height)*.94/1000;return{s:s,x:(r.width-1000*s)/2,y:(r.height-1000*s)/2,w:r.width,h:r.height};}
function lineDraw(ctx,line,color,width,dashed){var inf=E.lineInfo(line.p0,line.p1);if(!inf)return;var cx=inf.nx*inf.t,cy=inf.ny*inf.t;ctx.save();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dashed?[17,14]:[]);ctx.beginPath();ctx.moveTo(cx-inf.dx*2500,cy-inf.dy*2500);ctx.lineTo(cx+inf.dx*2500,cy+inf.dy*2500);ctx.stroke();ctx.restore();}
function drawShape(ctx,l,fill){path(ctx,l.vertices);ctx.fillStyle=fill||l.style.fill;ctx.fill();ctx.strokeStyle='#3e584c';ctx.lineWidth=3.3;ctx.lineJoin='round';ctx.stroke();}
function drawSplit(ctx,l,line,amount){var n=E.lineInfo(line.p0,line.p1);if(!n){drawShape(ctx,l);return;}[-1,1].forEach(function(side){ctx.save();ctx.translate(n.nx*side*amount,n.ny*side*amount);var region=E.clip([[-3000,-3000],[4000,-3000],[4000,4000],[-3000,4000]],-side*n.nx,-side*n.ny,-side*n.t);path(ctx,region);ctx.clip();drawShape(ctx,l,side===-1?'#a8c9b9':'#d7b984');ctx.save();path(ctx,l.vertices);ctx.clip();lineDraw(ctx,line,'#fcfbef',6,false);ctx.restore();ctx.restore();});}
function drawScene(c,l,line,amount,ghost){var f=fit(c),tr=transform(c),ctx=f.ctx;ctx.save();ctx.translate(tr.x,tr.y);ctx.scale(tr.s,tr.s);if(line&&amount!==null)drawSplit(ctx,l,line,amount);else drawShape(ctx,l);if(ghost)lineDraw(ctx,ghost,'#b69456',4,true);if(line&&amount===null)lineDraw(ctx,line,'#2d7060',5,false);ctx.restore();return{ctx:ctx,tr:tr};}
function drawKnife(ctx,id,x,y,height,angle,tipAnchor){var sp=D.sprites.filter(function(v){return v.id===id;})[0],img=images[id];if(!sp||!img)return;var q=sp.sourceRect,scale=height/q[3],w=q[2]*scale;ctx.save();ctx.translate(x,y);ctx.rotate(angle||0);var dx=tipAnchor?-(sp.tipSourcePx[0]-q[0])*scale:-w/2,dy=tipAnchor?-(sp.tipSourcePx[1]-q[1])*scale:-height/2;ctx.drawImage(img,q[0],q[1],q[2],q[3],dx,dy,w,height);ctx.restore();}
function drawSkin(c,id){var f=fit(c);drawKnife(f.ctx,id,f.w/2,f.h/2,f.h*.94,0,false);}
function drawHero(now){if(!initialized)return;var f=fit($('hero-canvas')),ctx=f.ctx,w=f.w,h=f.h,s=Math.min(w,h)*.62/1000,bob=store.settings.reduced?0:Math.sin(now/1900)*3;
 ctx.save();ctx.translate(w/2,h/2+bob);ctx.strokeStyle='#ced7c2';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,Math.min(w,h)*.40,0,Math.PI*2);ctx.stroke();ctx.setLineDash([2,9]);ctx.beginPath();ctx.arc(0,0,Math.min(w,h)*.45,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.rotate(-.16);ctx.scale(s,s);ctx.translate(-500,-500);drawSplit(ctx,levels[7],{p0:[80,800],p1:[920,170]},26);ctx.restore();drawKnife(ctx,store.equipped,w*.54,h*.49+bob,Math.min(h*.89,220),.55,false);}
function drawPlay(now){if(!run)return;var c=$('play-canvas'),f;
 if(phase==='countdown'){f=fit(c);return;}
 var cut=run.line,amount=null;if(phase==='reveal'){var elapsed=now-run.revealAt;amount=Math.min(1,Math.max(0,(elapsed-160)/260))*34;}
 var result=drawScene(c,levels[selected],cut,phase==='reveal'?amount:null,null),ctx=result.ctx,tr=result.tr;
 if(phase==='active'&&run.pointer){ctx.save();ctx.translate(tr.x,tr.y);ctx.scale(tr.s,tr.s);lineDraw(ctx,{p0:run.pointer.p0,p1:run.pointer.p1},'#2d7060',5,true);var pp=run.pointer.p1;ctx.fillStyle='#fcfaf0';ctx.strokeStyle='#2d7060';ctx.lineWidth=4;ctx.beginPath();ctx.arc(pp[0],pp[1],13,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();var p=run.pointer,ang=Math.atan2(p.p1[1]-p.p0[1],p.p1[0]-p.p0[0])+Math.PI/2;drawKnife(ctx,store.equipped,tr.x+pp[0]*tr.s,tr.y+pp[1]*tr.s,65,ang,true);}
 if(phase==='reveal'&&cut){var e=now-run.revealAt,n=E.lineInfo(cut.p0,cut.p1),progress=Math.min(1,e/160),mx=(cut.p0[0]+cut.p1[0])/2,my=(cut.p0[1]+cut.p1[1])/2;if(e<210&&n){var x=mx+n.dx*(progress-.5)*1200,y=my+n.dy*(progress-.5)*1200;drawKnife(ctx,store.equipped,tr.x+x*tr.s,tr.y+y*tr.s,72,Math.atan2(n.dy,n.dx)+Math.PI/2,true);}if(run.improved&&!store.settings.reduced&&e>300){var a=Math.max(0,1-(e-300)/800);ctx.save();ctx.globalAlpha=a;ctx.fillStyle='#bd974d';for(var j=0;j<5;j++){var angle=j*2.399;var rr=(40+(e-300)*.08);var xx=tr.w/2+Math.cos(angle)*rr,yy=tr.h/2+Math.sin(angle)*rr;ctx.beginPath();ctx.arc(xx,yy,2.5,0,Math.PI*2);ctx.fill();}ctx.restore();}}
}
function drawView(){if(!initialized)return;if(view==='home')drawHero(performance.now());else if(view==='play')drawPlay(performance.now());else if(view==='result'&&lastResult)drawResultArt();else if(view==='detail')drawDetail();else if(view==='armory')document.querySelectorAll('.knife-card canvas').forEach(function(c){drawSkin(c,c.dataset.skin);});else if(view==='album')drawAlbum();}
function renderHome(){var s=summary();text('home-passed',pad(s.passed));text('home-gold',pad(s.gold));text('home-perfect',pad(s.perfect));text('home-title-badge',s.perfect===24?'一刀封神':s.passed===24?'全境通关':s.passed>=16?'入微之境':s.passed>=8?'破形之境':'初入刀境');var b=$('home-continue');clear(b);b.appendChild(document.createTextNode(!store.tutorialSeen?'开始第一刀':s.passed===24?'再赴刀境':'继续 · 第'+pad(unlocked()+1)+'关'));b.appendChild(el('span','', '→'));show('home');phase='idle';}
function ready(i){selected=Math.max(0,Math.min(i,unlocked()));store.selected=selected;save();phase='idle';run=null;var l=levels[selected];text('ready-chapter','第'+['一','二','三'][l.chapter-1]+'章 · '+chapters[l.chapter-1]);text('ready-title',l.name);text('ready-number',pad(selected+1));text('ready-error','≤ '+num(l.challenge.passMaxDeltaPP));text('ready-time',num(l.challenge.timeLimitMs/1000));show('ready');}
function startRun(type){
 warmAudio();mode=type;var l=levels[selected];store.tutorialSeen=true;save();lastResult=null;run={pointer:null,line:null,geo:null,startTime:0,countdownAt:performance.now(),revealAt:0,lastTick:-1,improved:false};phase=type==='formal'?'countdown':'active';
 text('play-title',l.name);text('play-chapter','第 '+pad(selected+1)+' 关 · '+chapters[l.chapter-1]);text('play-mode',type==='formal'?'正式挑战':'自由练习 · 不计通关');text('play-requirement',type==='formal'?'偏差 ≤ '+num(l.challenge.passMaxDeltaPP)+' 个百分点 · 限时 '+num(l.challenge.timeLimitMs/1000)+' 秒':'不限时观察 · 练习不计正式奖章');text('play-hint','按住拖动，松手出刀');text('play-note',type==='formal'?'观察和拖动都计时；切空后可以继续调整。':l.hint);text('stage-tag',type==='formal'?'一刀之后，揭晓答案':'练习 · 放慢一点，看得更准');text('equipped-name',currentSkin().name+' · '+currentSkin().material.replace('匕首',''));
 var best=record(selected).bestPrecisionRun;text('play-record',best?'最佳偏差 '+delta(best.delta):'第一刀，从此刻开始');text('play-sound',store.settings.sound?'音':'静');$('time-fill').style.transform='scaleX(1)';$('time-fill').parentNode.classList.remove('urgent');$('timer').parentNode.classList.remove('urgent');$('countdown').classList.toggle('hidden',type!=='formal');text('count-number','3');text('timer',type==='formal'?'准备':'不限时');text('timer-caption',type==='formal'?'即将揭开轮廓':'练习不计通关');show('play');
 if(type==='practice')run.startTime=performance.now();requestAnimationFrame(function(){drawSkin($('equipped-canvas'),store.equipped);drawPlay(performance.now());});
}
function beginClock(now){phase='active';run.startTime=now;run.lastTick=-1;$('countdown').classList.add('hidden');record(selected).attemptCount++;store.pending={levelId:levels[selected].id,at:new Date().toISOString()};if(!save())notify('本次成绩暂未保存，当前页面仍可继续。');tone(720,.14);}
function finish(status,geometry,line,elapsed){
 if(phase!=='active')return;phase='reveal';run.pointer=null;var before=summary(),l=levels[selected],r=record(selected),a=mode==='formal'&&geometry?E.award(l,geometry.delta,elapsed):{status:status,medal:null};
 var result={status:mode==='practice'?'practice':geometry?a.status:status,medal:mode==='practice'?null:a.medal,line:line||null,delta:geometry?geometry.delta:null,ratioA:geometry?geometry.ratioA:null,elapsedMs:elapsed,at:new Date().toISOString()};
 var previous=r.bestPrecisionRun,improved=false;
 if(mode==='formal'){var update=E.applyRun(r,result);store.records[l.id]=update.record;improved=update.improved;store.pending=null;}else r.practice=result;
 var saved=save(),after=summary(),unlocks=[];
 if(mode==='formal'){if(before.passed<8&&after.passed>=8)unlocks.push('凝霜 · 汉白玉匕首已解锁');if(before.gold<24&&after.gold===24)unlocks.push('鎏金 · 黄金匕首已解锁');if(before.passed<24&&after.passed===24)unlocks.push('二十四关全部通关');if(before.perfect<24&&after.perfect===24)unlocks.push('获得「一刀封神」称号');}
 lastResult={level:selected,mode:mode,result:result,previous:previous,improved:improved,unlocks:unlocks,saved:saved};run.line=line;run.geo=geometry;run.improved=improved;run.revealAt=performance.now();text('play-hint',geometry?'刀锋已落，答案即将揭晓':status==='timeout'?'时间到了，下一刀再来':'本轮已结束');text('play-note',geometry?'直线两侧面积分别合计。':'已有奖章与纪录都会保留。');
 if(geometry)cutSound();else tone(190,.12);if(improved){tone(660,.18,.3);tone(880,.25,.44);}if(!geometry||store.settings.reduced){run.revealDuration=150;}else run.revealDuration=1120;
}
function interrupt(reason){
 if(phase!=='active'&&phase!=='countdown')return;
 var wasActive=phase==='active',elapsed=wasActive?Math.max(0,performance.now()-run.startTime):0;phase='idle';if(run)run.pointer=null;
 if(wasActive&&mode==='formal'){E.applyRun(record(selected),{status:'interrupted',medal:null,line:null,delta:null,ratioA:null,elapsedMs:elapsed,at:new Date().toISOString()});store.pending=null;save();}
 ready(selected);if(reason)notify(reason);
}
function update(now){
 if(failed)return;
 if(view==='play'&&run){
  if(phase==='countdown'){var count=3-Math.floor((now-run.countdownAt)/1000);if(count<=0)beginClock(now);else if(run.lastTick!==count){run.lastTick=count;text('count-number',count);tone(420,.075);}}
  if(phase==='active'){
   var used=now-run.startTime,l=levels[selected];
   if(mode==='formal'){var left=Math.max(0,l.challenge.timeLimitMs-used),urgent=left<=3000;text('timer',(left/1000).toFixed(1)+' 秒');text('timer-caption','剩余时间');$('time-fill').style.transform='scaleX('+(left/l.challenge.timeLimitMs)+')';$('time-fill').parentNode.classList.toggle('urgent',urgent);$('timer').parentNode.classList.toggle('urgent',urgent);var tick=Math.ceil(left/1000);if(urgent&&tick!==run.lastTick&&tick>0){tone(520,.04);run.lastTick=tick;}if(used>l.challenge.timeLimitMs)finish('timeout',null,null,l.challenge.timeLimitMs+1);}
  }
  if(phase==='reveal'&&now-run.revealAt>=run.revealDuration){phase='result';renderResult();}
  if(view==='play')drawPlay(now);
 }else if(view==='home'&&!store.settings.reduced)drawHero(now);
}
function loop(now){frame=requestAnimationFrame(loop);if(now-lastFrame<30)return;lastFrame=now;try{update(now);}catch(err){fatal();}}
function pointFromEvent(e){var c=$('play-canvas'),r=c.getBoundingClientRect(),tr=transform(c);return{p:[(e.clientX-r.left-tr.x)/tr.s,(e.clientY-r.top-tr.y)/tr.s],inside:e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom};}
function pointerDown(e){if(view!=='play'||phase!=='active'||!e.isPrimary||run.pointer||(e.pointerType==='mouse'&&e.button!==0))return;e.preventDefault();warmAudio();var pt=pointFromEvent(e);run.pointer={id:e.pointerId,p0:pt.p,p1:pt.p};try{$('play-canvas').setPointerCapture(e.pointerId);}catch(ignore){}drawPlay(performance.now());}
function pointerMove(e){if(!run||!run.pointer||run.pointer.id!==e.pointerId||phase!=='active')return;e.preventDefault();run.pointer.p1=pointFromEvent(e).p;}
function pointerUp(e){if(!run||!run.pointer||run.pointer.id!==e.pointerId||phase!=='active')return;e.preventDefault();var used=Math.max(0,performance.now()-run.startTime),p=run.pointer,pt=pointFromEvent(e);run.pointer=null;try{$('play-canvas').releasePointerCapture(e.pointerId);}catch(ignore){}
 if(mode==='formal'&&used>levels[selected].challenge.timeLimitMs){finish('timeout',null,null,used);return;}
 if(!pt.inside){notify('请在工作台内松手，时间仍在继续。');return;}
 var dist=Math.hypot(pt.p[0]-p.p0[0],pt.p[1]-p.p0[1])*transform($('play-canvas')).s;if(dist<40){notify('把线拉长一点，再松手。');return;}
 var g=E.slice(levels[selected],p.p0,pt.p);if(!g||!g.valid){notify('这一刀没有分开图形，请调整方向。');return;}
 finish('cut',g,{p0:p.p0,p1:pt.p},used);
}
function renderResult(){
 var x=lastResult,r=x.result,l=levels[x.level],practice=x.mode==='practice',pass=r.status==='passed';selected=x.level;
 text('result-level','第 '+pad(selected+1)+' 关 · '+l.name);text('result-kicker',practice?'自由练习 · 不计正式成绩':x.improved?'个人最佳 · 已更新':pass?'这一刀，已经收好':r.status==='timeout'?'时间到了 · 可以再来':'差一点，再准一些');
 text('result-title',practice?(r.delta<=.05?'漂亮的一刀':'练习完成'):r.medal==='perfect'?'神之一刀':r.medal==='gold'?'金章到手':r.medal==='silver'?'稳准一刀':pass?'顺利通关':r.status==='timeout'?'再快一点':'再准一点');
 var m=$('result-medal');m.className='medal-pill '+(r.medal||(!practice?'failure':''));text('result-medal',practice?'不设时限 · 慢慢找准感觉':pass?medals[r.medal]+' · 精度与用时均达标':r.status==='timeout'?'本关限时 '+num(l.challenge.timeLimitMs/1000)+' 秒':'本关偏差需 ≤ '+num(l.challenge.passMaxDeltaPP)+' 个百分点');
 $('ratio-row').style.visibility=r.line?'visible':'hidden';if(r.line){var bp=Math.round(r.ratioA*10000);text('ratio-a',(bp/100).toFixed(2)+'%');text('ratio-b',((10000-bp)/100).toFixed(2)+'%');}
 text('result-error',r.line?delta(r.delta):'—');text('result-time',r.status==='timeout'?'已超时':seconds(r.elapsedMs)+' 秒');
 text('error-pass',r.line?(practice?'百分点':r.delta<=l.challenge.passMaxDeltaPP?'精度达标':'精度未达标'):'未形成有效切线');$('error-pass').classList.toggle('fail',!practice&&(!r.line||r.delta>l.challenge.passMaxDeltaPP));
 text('time-pass',practice?'练习用时':r.status==='timeout'?'速度未达标':'速度达标');$('time-pass').classList.toggle('fail',r.status==='timeout');
 text('result-comparison',!x.saved?'本次成绩暂未保存，当前页面仍可继续。':practice?'练习不计奖章，准备好就正式出刀。':x.previous&&r.line?'历史最佳 '+delta(x.previous.delta)+' → 本次 '+delta(r.delta)+' 个百分点':r.line?'第一道正式切线，已收进你的刀谱。':'已有的奖章与纪录都会保留。');
 text('result-unlock',x.unlocks.join(' · '));text('result-next',practice?'正式挑战':selected===23?'回看完整刀谱':'下一关');$('result-next').style.display=practice||pass?'flex':'none';text('result-review',r.line?'复盘这一刀':'先去练习');
 $('screen-result').querySelector('.result-page').classList.toggle('clean',store.settings.clean);show('result');
}
function drawResultArt(){var r=lastResult.result,c=$('result-canvas');if(r.line)drawScene(c,levels[lastResult.level],r.line,35,null);else{var f=fit(c);f.ctx.fillStyle='#a3b39e';f.ctx.font='44px serif';f.ctx.textAlign='center';f.ctx.fillText('再来一刀',f.w/2,f.h/2);}}
function renderAlbum(){var s=summary();text('album-count',pad(s.passed));clear($('album-track'));levels.forEach(function(l,i){var m=record(i).bestMedalRun;var n=el('i',m?m.medal==='perfect'?'perfect':'passed':'');$('album-track').appendChild(n);});var grid=$('album-grid');clear(grid);var max=unlocked();for(var chapter=1;chapter<=3;chapter++){var head=el('div','chapter-header'),count=0;levels.forEach(function(l,i){if(l.chapter===chapter&&record(i).bestMedalRun)count++;});head.appendChild(el('b','', ['一','二','三'][chapter-1]+' · '+chapters[chapter-1]));head.appendChild(el('span','',count+' / 8 幅已通关'));grid.appendChild(head);var group=el('div','chapter-grid');levels.forEach(function(l,i){if(l.chapter!==chapter)return;var r=record(i),locked=i>max,b=el('button','level-card'+(locked?' locked':''));b.type='button';b.dataset.level=String(i);b.disabled=locked;b.setAttribute('aria-label',l.name+(locked?'，尚未解锁':'，查看刀谱'));var c=el('canvas');c.dataset.level=String(i);b.appendChild(c);b.appendChild(el('b','',pad(i+1)+' · '+l.name));b.appendChild(el('span','card-record',locked?'完成上一关解锁':r.bestPrecisionRun?delta(r.bestPrecisionRun.delta)+' · '+seconds(r.bestPrecisionRun.elapsedMs)+' 秒':'等你留下第一刀'));b.appendChild(el('span','card-medal',r.bestMedalRun?medals[r.bestMedalRun.medal]:locked?'未解锁':'偏差 ≤'+num(l.challenge.passMaxDeltaPP)+' · '+num(l.challenge.timeLimitMs/1000)+' 秒'));group.appendChild(b);});grid.appendChild(group);}show('album');requestAnimationFrame(function(){$('screen-album').querySelector('.page').scrollTop=albumScroll;drawAlbum();});}
function drawAlbum(){document.querySelectorAll('.level-card canvas').forEach(function(c){var i=Number(c.dataset.level),r=record(i);drawScene(c,levels[i],r.bestPrecisionRun?r.bestPrecisionRun.line:null,null,null);});}
function detailRun(){var r=record(selected);if(detailTab==='current')return lastResult&&lastResult.level===selected?lastResult.result:null;return detailTab==='fastest'?r.fastestPassRun:detailTab==='medal'?r.bestMedalRun:r.bestPrecisionRun;}
function renderDetail(){
 var l=levels[selected],r=record(selected),options=detailBack==='result'?[['current','本次切线'],['precision','最佳精度'],['medal','最高奖章']]:[['precision','最佳精度'],['fastest','最快通关'],['medal','最高奖章']];
 text('detail-title',l.name);text('detail-chapter','第 '+pad(selected+1)+' 关 · '+chapters[l.chapter-1]);clear($('detail-tabs'));options.forEach(function(o){var b=el('button',detailTab===o[0]?'selected':'',o[1]);b.type='button';b.dataset.tab=o[0];b.disabled=o[0]==='fastest'?!r.fastestPassRun:o[0]==='medal'?!r.bestMedalRun:false;$('detail-tabs').appendChild(b);});
 var rr=detailRun();clear($('detail-info'));if(rr&&rr.line){$('detail-info').appendChild(el('strong','',delta(rr.delta)+' 个百分点 · '+seconds(rr.elapsedMs)+' 秒'));$('detail-info').appendChild(el('p','muted',rr.status==='practice'?'自由练习 · 不计正式成绩':rr.medal?medals[rr.medal]+' · '+dateLabel(rr.at):'尚未达成本关精度 · '+dateLabel(rr.at)));}else $('detail-info').appendChild(el('p','muted','还没有这一类纪录，下一刀就从这里开始。'));
 var ghost=detailTab==='current'&&lastResult.previous&&lastResult.previous.line;text('detail-legend',ghost?'实线：本次切线　虚线：出刀前的个人最佳':'实线：所选纪录的真实切线');var history=$('detail-history');clear(history);history.appendChild(el('h3','history-title','正式挑战 '+r.attemptCount+' 次'));if(r.firstDelta!==null)history.appendChild(el('p','muted','第一刀偏差 '+delta(r.firstDelta)+'，如今最佳 '+delta(r.bestPrecisionRun?r.bestPrecisionRun.delta:r.firstDelta)+' 个百分点。'));r.history.slice(-5).reverse().forEach(function(x){var row=el('div','history-row');row.appendChild(el('span','',x.status==='timeout'?'本次超时':x.status==='interrupted'?'本轮中断':x.medal?medals[x.medal]:'精度未达标'));row.appendChild(el('small','',x.line?delta(x.delta)+' · '+seconds(x.elapsedMs)+' 秒':dateLabel(x.at)));history.appendChild(row);});show('detail');
}
function drawDetail(){var r=detailRun(),ghost=detailTab==='current'&&lastResult&&lastResult.previous?lastResult.previous.line:null;drawScene($('detail-canvas'),levels[selected],r?r.line:null,null,ghost);}
function renderArmory(){var list=$('knife-list'),s=summary();clear(list);skinDefs.forEach(function(k){var available=skinUnlocked(k.id),chosen=k.id===store.equipped,card=el('div','knife-card'+(chosen?' equipped-card':'')+(!available?' locked-card':''));var c=el('canvas');c.dataset.skin=k.id;card.appendChild(c);var detail=el('div');detail.appendChild(el('h2','',k.name));detail.appendChild(el('div','material',k.material));detail.appendChild(el('p','',k.desc));detail.appendChild(el('p','',available?k.need:k.need+'（'+(k.id==='knife_marble'?s.passed+'/8':s.gold+'/24')+'）'));var b=el('button','button '+(chosen?'primary':'secondary'),chosen?'已装备':available?'装备这一把':'尚未解锁');b.type='button';b.dataset.skin=k.id;b.disabled=!available||chosen;detail.appendChild(b);card.appendChild(detail);list.appendChild(card);});show('armory');}
function renderSettings(){text('storage-status',saveOK?'当前刀谱已保存在本机。':'当前存储不可用，成绩仅保留在本次页面。');$('setting-sound').classList.toggle('on',store.settings.sound);$('setting-motion').classList.toggle('on',store.settings.reduced);$('setting-clean').classList.toggle('on',store.settings.clean);show('settings');}
function renderRules(){var l=levels[selected];text('rules-level','第 '+pad(selected+1)+' 关 · '+l.name+' · 两项条件同时满足');clear($('rules-list'));['pass','silver','gold','perfect'].forEach(function(k){var row=el('div','rule-row'),m=l.challenge.medals[k];row.appendChild(el('div','rule-badge',medals[k].replace('章','')));var body=el('div');body.appendChild(el('strong','','偏差 ≤ '+num(m.maxDeltaPP)+' 个百分点'));body.appendChild(el('span','','出刀用时 ≤ '+num(m.maxElapsedMs/1000)+' 秒'));row.appendChild(body);$('rules-list').appendChild(row);});show('rules');}
function help(from){helpBack=from;show('help');}
function toggleSound(){store.settings.sound=!store.settings.sound;save();if(store.settings.sound){warmAudio();tone(660,.10);}text('play-sound',store.settings.sound?'音':'静');if(view==='settings')renderSettings();else notify(store.settings.sound?'轻声反馈已开启':'已静音');}
function action(a){
 switch(a){
 case 'home':phase='idle';renderHome();break;
 case 'continue':selected=unlocked();if(!store.tutorialSeen)help('home');else ready(selected);break;
 case 'settings':settingsBack=view;renderSettings();break;
 case 'settings-back':if(settingsBack==='home')renderHome();else show(settingsBack);break;
 case 'sound':toggleSound();break;
 case 'motion':store.settings.reduced=!store.settings.reduced;save();renderSettings();break;
 case 'clean-setting':store.settings.clean=!store.settings.clean;save();renderSettings();break;
 case 'clean':store.settings.clean=!store.settings.clean;save();$('screen-result').querySelector('.result-page').classList.toggle('clean',store.settings.clean);break;
 case 'help':help(view);break;
 case 'help-ready':help('ready');break;
 case 'help-back':show(helpBack);break;
 case 'help-practice':store.tutorialSeen=true;startRun('practice');break;
 case 'help-formal':store.tutorialSeen=true;save();ready(selected);break;
 case 'start-formal':startRun('formal');break;
 case 'start-practice':startRun('practice');break;
 case 'exit-run':interrupt(mode==='formal'?'本轮已结束，重新开始时重新计时。':'已退出本次练习。');break;
 case 'retry':startRun(lastResult?lastResult.mode:'formal');break;
 case 'next':if(lastResult.mode==='practice')ready(selected);else if(selected<23)ready(selected+1);else renderAlbum();break;
 case 'review':if(!lastResult.result.line){startRun('practice');break;}detailBack='result';detailTab='current';renderDetail();break;
 case 'album':albumScroll=0;renderAlbum();break;
 case 'armory':renderArmory();break;
 case 'detail-back':if(detailBack==='result')renderResult();else renderAlbum();break;
 case 'challenge-selected':ready(selected);break;
 case 'rules':rulesBack=view;renderRules();break;
 case 'rules-back':show(rulesBack);break;
 case 'reset-confirm':show('confirm');break;
 case 'reset-cancel':renderSettings();break;
 case 'reset':store=fresh();selected=0;lastResult=null;phase='idle';save();renderHome();notify('刀谱已清空，重新出发。');break;
 case 'recover':failed=false;if(!initialized)initialize();else{phase='idle';store.pending=null;save();renderHome();}break;
 }
}
function fatal(){if(failed)return;failed=true;phase='idle';if(store){store.pending=null;save();}try{show('error');}catch(ignore){$('screen-error').classList.add('active');}}
function setViewport(){document.documentElement.style.setProperty('--vh',window.innerHeight*.01+'px');}
async function initialize(){
 try{
  store=loadStore();if(!skinUnlocked(store.equipped))store.equipped='knife_meteorite';selected=Math.min(store.selected,unlocked());setViewport();
  await Promise.all(D.sprites.map(function(sp){return new Promise(function(resolve,reject){var im=new Image();im.addEventListener('load',function(){images[sp.id]=im;resolve();});im.addEventListener('error',reject);im.src=sp.path;});}));
  initialized=true;failed=false;save();renderHome();if(!frame)frame=requestAnimationFrame(loop);
 }catch(err){fatal();}
}
document.addEventListener('click',function(e){var b=e.target.closest('button');if(!b||b.disabled)return;if(!initialized&&b.dataset.action!=='recover')return;warmAudio();try{if(b.dataset.action)action(b.dataset.action);else if(b.dataset.level!==undefined){albumScroll=$('screen-album').querySelector('.page').scrollTop;selected=Number(b.dataset.level);detailBack='album';detailTab='precision';renderDetail();}else if(b.dataset.skin){if(skinUnlocked(b.dataset.skin)){store.equipped=b.dataset.skin;save();renderArmory();notify(currentSkin().name+'已装备');}}else if(b.dataset.tab){detailTab=b.dataset.tab;renderDetail();}}catch(err){fatal();}});
$('play-canvas').addEventListener('pointerdown',pointerDown);$('play-canvas').addEventListener('pointermove',pointerMove);$('play-canvas').addEventListener('pointerup',function(e){try{pointerUp(e);}catch(err){fatal();}});$('play-canvas').addEventListener('pointercancel',function(){interrupt('操作已中断，请重新开始。');});
window.addEventListener('resize',function(){if(phase==='active'||phase==='countdown')interrupt('画面尺寸改变，本轮已中断。');setViewport();requestAnimationFrame(drawView);});
window.addEventListener('blur',function(){if(phase==='active'||phase==='countdown')interrupt('本轮已中断，返回后可重新开始。');});
document.addEventListener('visibilitychange',function(){if(document.hidden&&(phase==='active'||phase==='countdown'))interrupt('已暂停离开，本轮不计通关。');});
window.addEventListener('error',fatal);window.addEventListener('unhandledrejection',fatal);
initialize();
})();
