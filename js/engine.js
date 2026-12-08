(function(root){
  'use strict';
  function area(p){var s=0;for(var i=0;i<p.length;i++){var a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1];}return Math.abs(s)/2;}
  function clip(p,nx,ny,t){
    var out=[];
    for(var i=0;i<p.length;i++){
      var a=p[i],b=p[(i+1)%p.length],da=nx*a[0]+ny*a[1]-t,db=nx*b[0]+ny*b[1]-t;
      if(da<=0)out.push(a);
      if((da<0&&db>0)||(da>0&&db<0)){var u=da/(da-db);out.push([a[0]+u*(b[0]-a[0]),a[1]+u*(b[1]-a[1])]);}
      else if(da>0&&db===0)out.push(b);
    }return out;
  }
  function lineInfo(p0,p1){
    var dx=p1[0]-p0[0],dy=p1[1]-p0[1],len=Math.sqrt(dx*dx+dy*dy);
    if(!isFinite(len)||len<1e-9)return null;
    var nx=-dy/len,ny=dx/len;return{nx:nx,ny:ny,t:nx*p0[0]+ny*p0[1],dx:dx/len,dy:dy/len};
  }
  function slice(level,p0,p1){
    var line=lineInfo(p0,p1);if(!line)return null;
    var a=0,b=0;
    level.triangles.forEach(function(tri){var p=tri.map(function(i){return level.vertices[i];});a+=area(clip(p,line.nx,line.ny,line.t));b+=area(clip(p,-line.nx,-line.ny,-line.t));});
    var total=level.area;
    if(!isFinite(a)||!isFinite(b)||Math.abs(a+b-total)/total>1e-8)throw new Error('area');
    var ratio=a/total;return{ratioA:ratio,delta:Math.abs(ratio*100-50),valid:Math.min(a,b)/total>=0.0001,line:line};
  }
  function award(level,delta,time){
    if(!isFinite(delta)||!isFinite(time)||delta<0||delta>50||time<0)return{status:'invalid',medal:null};
    var c=level.challenge;if(time>c.timeLimitMs)return{status:'timeout',medal:null};
    if(delta>c.passMaxDeltaPP)return{status:'precision_fail',medal:null};
    var order=['perfect','gold','silver','pass'];
    for(var i=0;i<order.length;i++){var m=c.medals[order[i]];if(delta<=m.maxDeltaPP&&time<=m.maxElapsedMs)return{status:'passed',medal:order[i]};}
    return{status:'precision_fail',medal:null};
  }
  function rank(m){return{pass:1,silver:2,gold:3,perfect:4}[m]||0;}
  function emptyRecord(){return{attemptCount:0,firstDelta:null,bestPrecisionRun:null,fastestPassRun:null,bestMedalRun:null,history:[],practice:null};}
  function applyRun(record,run){
    var r=record||emptyRecord(),prev=r.bestPrecisionRun,improved=false;
    if(run.line&&isFinite(run.delta)&&run.status!=='timeout'&&run.status!=='interrupted'){
      if(r.firstDelta===null)r.firstDelta=run.delta;
      if(!prev||run.delta<prev.delta||(run.delta===prev.delta&&run.elapsedMs<prev.elapsedMs)){r.bestPrecisionRun=run;improved=true;}
    }
    if(run.status==='passed'){
      if(!r.fastestPassRun||run.elapsedMs<r.fastestPassRun.elapsedMs)r.fastestPassRun=run;
      if(!r.bestMedalRun||rank(run.medal)>rank(r.bestMedalRun.medal))r.bestMedalRun=run;
    }
    r.history.push(run);r.history=r.history.slice(-20);return{record:r,improved:improved,previous:prev};
  }
  root.ONECUT_ENGINE={area:area,clip:clip,lineInfo:lineInfo,slice:slice,award:award,rank:rank,emptyRecord:emptyRecord,applyRun:applyRun};
})(typeof window!=='undefined'?window:globalThis);
