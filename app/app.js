/* Python 期末题库 - 移动端应用逻辑 */
(function(){
"use strict";
var LS_KEY = "pybank_state_v1";
var state = loadState();
var bank = window.BANK;
var viewEl = document.getElementById("view");
var titleEl = document.getElementById("title");
var backBtn = document.getElementById("backBtn");
var menuBtn = document.getElementById("menuBtn");
var toastEl = document.getElementById("toast");
var history = [];
var route = {v:"home"};

function loadState(){
  try{ var s = JSON.parse(localStorage.getItem(LS_KEY)||"{}"); }catch(e){ s={}; }
  s.choice = s.choice||{};        // {setId: {qNo: "A"}}
  s.revealed = s.revealed||{};    // {"basic_5_1": true}
  s.settings = s.settings||{theme:"light", showAnswer:false, fontScale:1};
  return s;
}
function saveState(){ localStorage.setItem(LS_KEY, JSON.stringify(state)); }

function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];}); }
function hiliBlanks(s){ return esc(s).replace(/_{2,}/g,'<span class="blank">$&</span>'); }
function fmtCode(s){ return '<div class="code">'+hiliBlanks(s)+'</div>'; }

function catById(id){ return bank.categories.filter(function(c){return c.id===id;})[0]; }
function setOf(cat, sid){ return cat.sets.filter(function(s){return s.id===sid;})[0]; }

/* ---------- routing ---------- */
function go(r, push){
  if(push!==false) history.push(route);
  route = r; render(); window.scrollTo(0,0);
}
function back(){ if(history.length){ route = history.pop(); render(); window.scrollTo(0,0); } }
backBtn.addEventListener("click", function(){
  if((route.v==="exam"||route.v==="examReview") && !confirm("退出当前考试？本次作答将丢失。")) return;
  back();
});
menuBtn.addEventListener("click", openMenu);

function setTopbar(title, showBack, showMenu){
  titleEl.textContent = title;
  backBtn.hidden = !showBack;
  menuBtn.hidden = !showMenu;
}

function render(){
  document.body.setAttribute("data-theme", state.settings.theme);
  var v = route.v;
  if(v==="home") return renderHome();
  if(v==="sets") return renderSets(route.cat);
  if(v==="quiz") return renderQuiz(route.cat, route.set, route.q||0);
  if(v==="codeList") return renderCodeList(route.cat, route.set);
  if(v==="codeQ") return renderCodeQ(route.cat, route.set, route.qno);
  if(v==="examConfig") return renderExamConfig();
  if(v==="exam") return renderExam(route.idx||0);
  if(v==="examResult") return renderExamResult();
  if(v==="examReview") return renderExamReview(route.idx||0);
}

/* ---------- home ---------- */
function renderHome(){
  setTopbar("Python 期末题库", false, true);
  var totalQ = 0;
  bank.categories.forEach(function(c){ c.sets.forEach(function(s){
    totalQ += s.questions.reduce(function(a,q){return a+(q.problems?q.problems.length:1);},0);
  }); });
  var catHtml = bank.categories.map(function(c){
    var n = c.sets.reduce(function(a,s){return a+s.questions.reduce(function(a2,q){return a2+(q.problems?q.problems.length:1);},0);},0);
    var unit = c.id==="comprehensive"?"问":"题";
    return '<a class="card cat-card" data-cat="'+c.id+'">'+
      '<div class="cat-ic">'+c.icon+'</div>'+
      '<div class="cat-name">'+esc(c.name)+'</div>'+
      '<div class="cat-desc">'+esc(c.desc)+'</div>'+
      '<div class="meta-row" style="margin:4px 0 0"><span>19 套</span><span>'+n+' '+unit+'</span></div>'+
      '</a>';
  }).join("");
  var last = state.lastVisited;
  var resume = "";
  if(last){
    var c = catById(last.cat); var s = c?setOf(c,last.set):null;
    if(s) resume = '<div class="card" id="resume"><b>继续上次</b><div class="toggle-hint">'+esc(c.name)+' · '+esc(s.name)+(last.q!=null?' · 第'+(last.q+1)+'题':'')+'</div></div>';
  }
  var examResume = "";
  if(state._exam && state._exam.paper && state._exam.paper.length && !state._exam.submitted){
    examResume = '<div class="card" id="examResume"><b>继续模拟考试</b><div class="toggle-hint">上次组卷 '+state._exam.paper.length+' 题尚未交卷</div></div>';
  }
  viewEl.innerHTML =
    '<div class="banner"><h1>Python 期末题库</h1><p>'+esc(bank.meta.subtitle)+' · 共 '+totalQ+' 题</p></div>'+
    '<div class="card exam-hero" id="examBtn"><div class="cat-ic" style="font-size:30px">🎯</div><div><div class="cat-name">模拟期末考试</div><div class="cat-desc">随机抽题组卷 · 各题型题量自由选择 · 交卷判分与解析</div></div></div>'+
    resume+
    examResume+
    '<div class="section-title">题型分类</div>'+
    '<div class="cat-grid">'+catHtml+'</div>'+
    '<div class="section-title">快捷入口</div>'+
    '<div class="card cat-card" id="randomBtn"><div class="cat-ic">🎲</div><div class="cat-name">选择题随机练习</div><div class="cat-desc">从 569 道选择题中随机抽 20 题</div></div>'+
    '<div class="card cat-card" id="searchBtn"><div class="cat-ic">🔍</div><div class="cat-name">搜索题目</div><div class="cat-desc">按关键词查找选择题</div></div>';
  viewEl.querySelectorAll(".cat-card[data-cat]").forEach(function(el){
    el.addEventListener("click", function(){ go({v:"sets", cat:el.dataset.cat}); });
  });
  var rb=document.getElementById("resume"); if(rb) rb.addEventListener("click", function(){ go(last); });
  document.getElementById("randomBtn").addEventListener("click", startRandom);
  document.getElementById("searchBtn").addEventListener("click", function(){ go({v:"search"}); renderSearch(); });
  document.getElementById("examBtn").addEventListener("click", function(){ go({v:"examConfig"}); });
  var er=document.getElementById("examResume"); if(er) er.addEventListener("click", function(){ go({v:"exam", idx:0}); });
}

/* ---------- sets ---------- */
function renderSets(catId){
  var c = catById(catId);
  setTopbar(c.name, true, true);
  var choice = (catId==="choice");
  var html = '<div class="meta-row"><span>共 '+c.sets.length+' 套</span><span>'+ (choice?'可作答判分':'查看题目与答案') +'</span></div>';
  html += '<div class="set-list">';
  c.sets.forEach(function(s){
    var total = s.questions.length, done = 0;
    if(choice){
      var ans = state.choice[s.id]||{};
      done = Object.keys(ans).length;
    } else {
      done = s.questions.filter(function(q){return state.revealed[catId+"_"+s.id+"_"+q.no];}).length;
    }
    var cls = done===0?"":(done>=total?"full":"partial");
    var mark = done===0?"":(done>=total?"✓":done);
    html += '<button class="set-btn '+cls+'" data-set="'+s.id+'"><span class="num">'+s.id+'</span><span class="st">'+done+'/'+total+'</span><span class="done">'+mark+'</span></button>';
  });
  html += '</div>';
  viewEl.innerHTML = html;
  viewEl.querySelectorAll(".set-btn").forEach(function(b){
    b.addEventListener("click", function(){
      state.lastVisited = {v: choice?"quiz":"codeList", cat:catId, set:parseInt(b.dataset.set)};
      saveState();
      go(state.lastVisited);
    });
  });
}

/* ---------- choice quiz ---------- */
function getQuizQuestions(catId, setId){
  var c = catById(catId), s = setOf(c, setId);
  return s ? s.questions.slice() : [];
}
function renderQuiz(catId, setId, idx){
  var c = catById(catId); var s = setOf(c, setId);
  if(!s){ go({v:"sets", cat:catId}); return; }
  var qs = s.questions;
  idx = Math.max(0, Math.min(idx, qs.length-1));
  route.q = idx;
  setTopbar(s.name, true, true);
  state.lastVisited = {v:"quiz", cat:catId, set:setId, q:idx}; saveState();

  var ansMap = state.choice[s.id]||{};
  var answeredCount = Object.keys(ansMap).length;
  var score = 0;
  qs.forEach(function(q){ if(ansMap[q.no]===q.answer) score++; });

  var showAns = state.settings.showAnswer;
  var q = qs[idx];
  var sel = ansMap[q.no] || null;
  var answered = !!sel;
  var showAnalysis = answered || showAns;

  var stemHtml = esc(q.stem);
  var optsHtml = ["A","B","C","D"].map(function(k){
    var txt = q.options[k]||""; if(!txt) return "";
    var cls = "opt";
    if(showAnalysis){
      if(k===q.answer) cls+=" ok";
      else if(k===sel) cls+=" bad";
      else cls+=" dim";
    } else if(sel===k) cls+=" sel";
    return '<div class="opt '+cls+'" data-k="'+k+'"><span class="key">'+k+'</span><span>'+esc(txt)+'</span></div>';
  }).join("");

  var anaHtml = showAnalysis ? ('<div class="analysis"><b>答案：'+q.answer+'</b>\n'+esc(q.analysis||"")+'</div>') : "";

  viewEl.innerHTML =
    '<div class="q-head"><span>第 '+(idx+1)+' / '+qs.length+' 题</span><span class="badge">已答 '+answeredCount+' · 得分 '+score+'</span></div>'+
    '<div class="progress"><i style="width:'+((idx+1)/qs.length*100)+'%"></i></div>'+
    '<div class="card">'+
      '<div class="stem">'+stemHtml+'</div>'+
      '<div class="opts">'+optsHtml+'</div>'+
      anaHtml+
    '</div>'+
    '<div class="nav-bar">'+
      '<button class="btn sec" id="prevBtn">‹ 上一题</button>'+
      '<button class="btn sec" id="ansBtn">'+(showAnalysis?'隐藏解析':'显示答案')+'</button>'+
      '<button class="btn" id="nextBtn">下一题 ›</button>'+
    '</div>';

  viewEl.querySelectorAll(".opt").forEach(function(el){
    el.addEventListener("click", function(){
      if(answered && !showAns){ return; } // lock once answered (practice mode)
      var k = el.dataset.k;
      if(!state.choice[s.id]) state.choice[s.id]={};
      state.choice[s.id][q.no] = k; saveState();
      renderQuiz(catId, setId, idx);
    });
  });
  document.getElementById("prevBtn").addEventListener("click", function(){ if(idx>0) renderQuiz(catId,setId,idx-1); });
  document.getElementById("nextBtn").addEventListener("click", function(){ if(idx<qs.length-1) renderQuiz(catId,setId,idx+1); else toast("已是最后一题"); });
  var ab=document.getElementById("ansBtn");
  ab.addEventListener("click", function(){
    if(showAnalysis && !answered){
      // hide
      renderQuiz(catId,setId,idx);
    } else {
      state._forceReveal = !state._forceReveal;
      renderQuizForce(catId,setId,idx, state._forceReveal);
    }
  });
}
function renderQuizForce(catId,setId,idx,reveal){
  // temporarily render with manual reveal override
  var c = catById(catId); var s = setOf(c, setId); var qs=s.questions; var q=qs[idx];
  var ansMap = state.choice[s.id]||{}; var sel=ansMap[q.no]||null; var answered=!!sel;
  var showAnalysis = reveal || answered || state.settings.showAnswer;
  var stemHtml = esc(q.stem);
  var optsHtml = ["A","B","C","D"].map(function(k){
    var txt=q.options[k]||""; if(!txt) return "";
    var cls="opt";
    if(showAnalysis){ if(k===q.answer)cls+=" ok"; else if(k===sel)cls+=" bad"; else cls+=" dim"; }
    else if(sel===k) cls+=" sel";
    return '<div class="opt '+cls+'" data-k="'+k+'"><span class="key">'+k+'</span><span>'+esc(txt)+'</span></div>';
  }).join("");
  var anaHtml = showAnalysis?('<div class="analysis"><b>答案：'+q.answer+'</b>\n'+esc(q.analysis||"")+'</div>'):"";
  var answeredCount=Object.keys(ansMap).length; var score=0;
  qs.forEach(function(x){ if(ansMap[x.no]===x.answer) score++; });
  setTopbar(s.name,true,true);
  viewEl.innerHTML =
    '<div class="q-head"><span>第 '+(idx+1)+' / '+qs.length+' 题</span><span class="badge">已答 '+answeredCount+' · 得分 '+score+'</span></div>'+
    '<div class="progress"><i style="width:'+((idx+1)/qs.length*100)+'%"></i></div>'+
    '<div class="card"><div class="stem">'+stemHtml+'</div><div class="opts">'+optsHtml+'</div>'+anaHtml+'</div>'+
    '<div class="nav-bar"><button class="btn sec" id="prevBtn">‹ 上一题</button><button class="btn sec" id="ansBtn">'+(showAnalysis?'隐藏解析':'显示答案')+'</button><button class="btn" id="nextBtn">下一题 ›</button></div>';
  viewEl.querySelectorAll(".opt").forEach(function(el){el.addEventListener("click",function(){
    if(answered && !state.settings.showAnswer) return;
    var k=el.dataset.k; if(!state.choice[s.id])state.choice[s.id]={}; state.choice[s.id][q.no]=k; saveState(); state._forceReveal=false; renderQuiz(catId,setId,idx);
  });});
  document.getElementById("prevBtn").addEventListener("click",function(){if(idx>0){state._forceReveal=false;renderQuiz(catId,setId,idx-1);}});
  document.getElementById("nextBtn").addEventListener("click",function(){if(idx<qs.length-1){state._forceReveal=false;renderQuiz(catId,setId,idx+1);}else toast("已是最后一题");});
  document.getElementById("ansBtn").addEventListener("click",function(){state._forceReveal=!state._forceReveal; renderQuizForce(catId,setId,idx,state._forceReveal);});
}

/* ---------- random quiz ---------- */
function startRandom(){
  var c = catById("choice");
  var pool = [];
  c.sets.forEach(function(s){ s.questions.forEach(function(q){ pool.push({set:s.id, no:q.no}); }); });
  // shuffle, pick 20
  for(var i=pool.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=pool[i];pool[i]=pool[j];pool[j]=t;}
  pool = pool.slice(0,20);
  // build a virtual set
  var vset = {id:"random", name:"随机练习 (20题)", questions: pool.map(function(p){
    var s = setOf(c, p.set); var q = s.questions.filter(function(x){return x.no===p.no;})[0];
    return q;
  })};
  state._randomSet = vset;
  go({v:"quizRandom", q:0});
  renderQuizRandom(0);
}
function renderQuizRandom(idx){
  var s = state._randomSet; if(!s){ go({v:"home"}); return; }
  var qs = s.questions; idx = Math.max(0,Math.min(idx,qs.length-1)); route.q=idx;
  setTopbar("随机练习", true, false);
  var ansMap = state.choice["random"]||{};
  var answeredCount = Object.keys(ansMap).length; var score=0;
  qs.forEach(function(q,i){ if(ansMap[i]===q.answer) score++; });
  var q=qs[idx]; var sel=ansMap[idx]!=null?ansMap[idx]:null; var answered=sel!=null;
  var showAnalysis = answered || state.settings.showAnswer;
  var stemHtml=esc(q.stem);
  var optsHtml=["A","B","C","D"].map(function(k){var txt=q.options[k]||"";if(!txt)return"";var cls="opt";if(showAnalysis){if(k===q.answer)cls+=" ok";else if(k===sel)cls+=" bad";else cls+=" dim";}else if(sel===k)cls+=" sel";return '<div class="opt '+cls+'" data-k="'+k+'"><span class="key">'+k+'</span><span>'+esc(txt)+'</span></div>';}).join("");
  var anaHtml=showAnalysis?('<div class="analysis"><b>答案：'+q.answer+'</b>\n'+esc(q.analysis||"")+'</div>'):"";
  viewEl.innerHTML='<div class="q-head"><span>第 '+(idx+1)+' / '+qs.length+' 题</span><span class="badge">已答 '+answeredCount+' · 得分 '+score+'</span></div><div class="progress"><i style="width:'+((idx+1)/qs.length*100)+'%"></i></div><div class="card"><div class="stem">'+stemHtml+'</div><div class="opts">'+optsHtml+'</div>'+anaHtml+'</div><div class="nav-bar"><button class="btn sec" id="prevBtn">‹ 上一题</button><button class="btn sec" id="ansBtn">'+(showAnalysis?'隐藏解析':'显示答案')+'</button><button class="btn" id="nextBtn">下一题 ›</button></div>';
  viewEl.querySelectorAll(".opt").forEach(function(el){el.addEventListener("click",function(){if(answered)return;var k=el.dataset.k;if(!state.choice["random"])state.choice["random"]={};state.choice["random"][idx]=k;saveState();renderQuizRandom(idx);});});
  document.getElementById("prevBtn").addEventListener("click",function(){if(idx>0)renderQuizRandom(idx-1);});
  document.getElementById("nextBtn").addEventListener("click",function(){if(idx<qs.length-1)renderQuizRandom(idx+1);else{if(confirm("已完成 20 题，得分 "+score+"/20。是否重新抽题？")){state.choice["random"]={};saveState();startRandom();}else go({v:"home"});}});
  document.getElementById("ansBtn").addEventListener("click",function(){state._forceReveal=!state._forceReveal; renderQuizRandomForce(idx,state._forceReveal);});
}
function renderQuizRandomForce(idx,reveal){
  var s=state._randomSet,qs=s.questions,q=qs[idx];var ansMap=state.choice["random"]||{};var sel=ansMap[idx]!=null?ansMap[idx]:null;var answered=sel!=null;
  var showAnalysis=reveal||answered||state.settings.showAnswer;
  var stemHtml=esc(q.stem);var optsHtml=["A","B","C","D"].map(function(k){var txt=q.options[k]||"";if(!txt)return"";var cls="opt";if(showAnalysis){if(k===q.answer)cls+=" ok";else if(k===sel)cls+=" bad";else cls+=" dim";}else if(sel===k)cls+=" sel";return '<div class="opt '+cls+'" data-k="'+k+'"><span class="key">'+k+'</span><span>'+esc(txt)+'</span></div>';}).join("");
  var anaHtml=showAnalysis?('<div class="analysis"><b>答案：'+q.answer+'</b>\n'+esc(q.analysis||"")+'</div>'):"";
  var answeredCount=Object.keys(ansMap).length,score=0;qs.forEach(function(x,i){if(ansMap[i]===x.answer)score++;});
  setTopbar("随机练习",true,false);
  viewEl.innerHTML='<div class="q-head"><span>第 '+(idx+1)+' / '+qs.length+' 题</span><span class="badge">已答 '+answeredCount+' · 得分 '+score+'</span></div><div class="progress"><i style="width:'+((idx+1)/qs.length*100)+'%"></i></div><div class="card"><div class="stem">'+stemHtml+'</div><div class="opts">'+optsHtml+'</div>'+anaHtml+'</div><div class="nav-bar"><button class="btn sec" id="prevBtn">‹ 上一题</button><button class="btn sec" id="ansBtn">'+(showAnalysis?'隐藏解析':'显示答案')+'</button><button class="btn" id="nextBtn">下一题 ›</button></div>';
  viewEl.querySelectorAll(".opt").forEach(function(el){el.addEventListener("click",function(){if(answered)return;var k=el.dataset.k;if(!state.choice["random"])state.choice["random"]={};state.choice["random"][idx]=k;saveState();state._forceReveal=false;renderQuizRandom(idx);});});
  document.getElementById("prevBtn").addEventListener("click",function(){if(idx>0){state._forceReveal=false;renderQuizRandom(idx-1);}});
  document.getElementById("nextBtn").addEventListener("click",function(){if(idx<qs.length-1){state._forceReveal=false;renderQuizRandom(idx+1);}else go({v:"home"});});
  document.getElementById("ansBtn").addEventListener("click",function(){state._forceReveal=!state._forceReveal;renderQuizRandomForce(idx,state._forceReveal);});
}

/* ---------- mock exam ---------- */
var EXAM_CATS = [
  {id:"choice",        name:"选择题",    icon:"📝", unit:"题"},
  {id:"basic",         name:"基本操作题", icon:"💻", unit:"题"},
  {id:"simple",        name:"简单应用题", icon:"🧩", unit:"题"},
  {id:"comprehensive", name:"综合运用题", icon:"🚀", unit:"套"}
];
function poolSize(catId){
  var c = catById(catId); if(!c) return 0;
  if(catId==="comprehensive") return c.sets.length;
  return c.sets.reduce(function(a,s){return a+s.questions.length;},0);
}
function shuffle(arr){
  for(var i=arr.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=arr[i];arr[i]=arr[j];arr[j]=t;}
  return arr;
}
function flatQuestions(catId){
  var c=catById(catId); var out=[];
  c.sets.forEach(function(s){s.questions.forEach(function(q){out.push(q);});});
  return out;
}
function typeName(t){ return ({choice:"选择题",basic:"基本操作题",simple:"简单应用题",comprehensive:"综合运用题"})[t]||t; }
function typeShort(t){ return ({choice:"选",basic:"操",simple:"用",comprehensive:"综"})[t]||"?"; }

function renderExamConfig(){
  setTopbar("模拟期末考试", true, false);
  var cfg = state._examCfg || {choice:0, basic:0, simple:0, comprehensive:0};
  var rows = EXAM_CATS.map(function(c){
    var max = poolSize(c.id);
    var val = cfg[c.id]||0;
    return '<div class="card">'+
      '<div class="row" style="align-items:center;justify-content:space-between">'+
        '<div style="display:flex;align-items:center;gap:10px">'+
          '<span style="font-size:24px">'+c.icon+'</span>'+
          '<div><div style="font-weight:600;font-size:15px">'+esc(c.name)+'</div>'+
          '<div class="toggle-hint">题库共 '+max+' '+c.unit+'</div></div>'+
        '</div>'+
        '<div class="stepper" data-cat="'+c.id+'" data-max="'+max+'">'+
          '<button class="stp" data-d="-1">−</button>'+
          '<input type="number" class="stp-input" value="'+val+'" min="0" max="'+max+'">'+
          '<button class="stp" data-d="1">+</button>'+
        '</div>'+
      '</div>'+
    '</div>';
  }).join("");
  var total = EXAM_CATS.reduce(function(a,c){return a+(cfg[c.id]||0);},0);
  viewEl.innerHTML =
    '<div class="banner"><h1>🎯 模拟期末考试</h1><p>从全部题库随机抽题组卷，各题型题量自由选择</p></div>'+
    '<div class="row" style="margin-bottom:10px">'+
      '<button class="btn sec" id="autoBtn" style="flex:1">自动分配（真题比例）</button>'+
      '<button class="btn sec" id="clearBtn" style="flex:1">清空</button>'+
    '</div>'+
    rows+
    '<div class="card" style="text-align:center">'+
      '<div style="font-size:13px;color:var(--muted)">本卷合计</div>'+
      '<div style="font-size:22px;font-weight:700;margin:4px 0"><span id="examTotal">'+total+'</span> 题</div>'+
      '<div class="toggle-hint">选择题自动判分；代码题交卷后对照参考答案自评</div>'+
    '</div>'+
    '<button class="btn" id="startExamBtn" style="width:100%;padding:14px" '+(total<=0?"disabled":"")+'>开始考试</button>';
  function syncTotal(){
    var t=EXAM_CATS.reduce(function(a,c){return a+(cfg[c.id]||0);},0);
    document.getElementById("examTotal").textContent=t;
    document.getElementById("startExamBtn").disabled=(t<=0);
  }
  viewEl.querySelectorAll(".stepper").forEach(function(st){
    var inp=st.querySelector("input");
    var max=parseInt(st.dataset.max);
    st.querySelectorAll(".stp").forEach(function(b){
      b.addEventListener("click",function(){
        var d=parseInt(b.dataset.d); var v=parseInt(inp.value)||0; v=Math.max(0,Math.min(max,v+d));
        inp.value=v; cfg[st.dataset.cat]=v; state._examCfg=cfg; saveState(); syncTotal();
      });
    });
    inp.addEventListener("change",function(){
      var v=parseInt(inp.value)||0; v=Math.max(0,Math.min(max,v));
      inp.value=v; cfg[st.dataset.cat]=v; state._examCfg=cfg; saveState(); syncTotal();
    });
  });
  document.getElementById("autoBtn").addEventListener("click",function(){
    // 真题比例：选择40，操作3，应用2，综合1套（受题库上限约束）
    var def={choice:Math.min(40,poolSize("choice")),basic:Math.min(3,poolSize("basic")),
             simple:Math.min(2,poolSize("simple")),comprehensive:Math.min(1,poolSize("comprehensive"))};
    state._examCfg=def; renderExamConfig();
  });
  document.getElementById("clearBtn").addEventListener("click",function(){
    state._examCfg={choice:0,basic:0,simple:0,comprehensive:0}; renderExamConfig();
  });
  document.getElementById("startExamBtn").addEventListener("click",function(){
    buildExamPaper(cfg);
    go({v:"exam",idx:0});
  });
}

function buildExamPaper(cfg){
  var paper=[];
  EXAM_CATS.forEach(function(c){
    var n=cfg[c.id]||0; if(n<=0) return;
    if(c.id==="comprehensive"){
      var sets=catById("comprehensive").sets.slice();
      shuffle(sets);
      sets.slice(0,n).forEach(function(s){
        paper.push({type:"comprehensive", cat:"comprehensive", item:s.questions[0], setName:s.name});
      });
    } else {
      var qs=flatQuestions(c.id);
      shuffle(qs);
      qs.slice(0,n).forEach(function(q){ paper.push({type:c.id, cat:c.id, item:q}); });
    }
  });
  state._exam={paper:paper, answers:{}, submitted:false, startedAt:Date.now()};
  saveState();
}

function renderExamItemBody(it, idx, review){
  var ex=state._exam;
  if(it.type==="choice"){
    var q=it.item; var sel=ex.answers[idx]; var answered=sel!=null;
    var show=(review||answered);
    var stem=esc(q.stem);
    var opts=["A","B","C","D"].map(function(k){
      var txt=q.options[k]||""; if(!txt) return "";
      var cls="opt";
      if(show){ if(k===q.answer)cls+=" ok"; else if(k===sel)cls+=" bad"; else cls+=" dim"; }
      else if(sel===k) cls+=" sel";
      return '<div class="opt '+cls+'" data-k="'+k+'"><span class="key">'+k+'</span><span>'+esc(txt)+'</span></div>';
    }).join("");
    var ana=show?('<div class="analysis"><b>答案：'+q.answer+'</b>\n'+esc(q.analysis||"")+'</div>'):"";
    return '<div class="card"><div class="stem">'+stem+'</div><div class="opts">'+opts+'</div>'+ana+'</div>';
  }
  if(it.type==="basic"||it.type==="simple"){
    var q=it.item;
    var html='<div class="card"><div class="stem">'+esc(q.stem||"")+'</div>';
    if(q.template) html+='<div class="code-label">代码模板</div>'+fmtCode(q.template);
    if(review){
      html+='<div class="code-label" style="margin-top:14px">参考答案</div>'+fmtCode(q.answer||"");
      if(q.analysis) html+='<div class="code-label">解析</div><div class="analysis">'+esc(q.analysis)+'</div>';
    } else {
      html+='<div class="toggle-hint" style="margin-top:10px">📝 请在草稿/本地作答，交卷后显示参考答案与解析</div>';
    }
    html+='</div>';
    return html;
  }
  if(it.type==="comprehensive"){
    var q=it.item;
    var html='<div class="card"><div class="stem">'+esc(q.intro||"")+'</div></div>';
    q.problems.forEach(function(p){
      html+='<div class="card prob-card"><h4>问题 '+p.no+'</h4>'+
        '<div class="stem" style="font-size:15px">'+esc(p.q||"")+'</div>'+
        (p.template?('<div class="code-label">代码模板</div>'+fmtCode(p.template)):'');
      if(review){
        html+=(p.answer?('<div class="code-label" style="margin-top:10px">参考答案</div>'+fmtCode(p.answer)):'')+
          (p.analysis?('<div class="code-label">解析</div><div class="analysis">'+esc(p.analysis)+'</div>'):'');
      }
      html+='</div>';
    });
    if(!review) html+='<div class="toggle-hint">📝 综合题交卷后显示各问题参考答案</div>';
    return html;
  }
  return "";
}
function bindExamItemEvents(it, idx, review){
  var ex=state._exam;
  if(it.type==="choice" && !review){
    viewEl.querySelectorAll(".opt").forEach(function(el){
      el.addEventListener("click",function(){
        if(ex.answers[idx]!=null) return; // exam: lock once answered
        ex.answers[idx]=el.dataset.k; saveState();
        renderExam(idx);
      });
    });
  }
}

function renderExam(idx){
  var ex=state._exam; if(!ex||!ex.paper||!ex.paper.length){ go({v:"examConfig"}); return; }
  var paper=ex.paper; idx=Math.max(0,Math.min(idx,paper.length-1)); route.idx=idx;
  if(ex.submitted){ renderExamReview(idx); return; }
  setTopbar("模拟考试", true, false);
  var answered=Object.keys(ex.answers).length;
  var it=paper[idx];
  var head='<div class="q-head"><span>第 '+(idx+1)+' / '+paper.length+' 题 · '+typeName(it.type)+'</span><span class="badge">已答 '+answered+'</span></div>';
  var body=renderExamItemBody(it, idx, false);
  viewEl.innerHTML=head+'<div class="progress"><i style="width:'+((idx+1)/paper.length*100)+'%"></i></div>'+body+
    '<div class="nav-bar">'+
      '<button class="btn sec" id="cardBtn">答题卡</button>'+
      (idx>0?'<button class="btn sec" id="prevBtn">‹ 上一题</button>':'')+
      (idx<paper.length-1?'<button class="btn" id="nextBtn">下一题 ›</button>':'<button class="btn" id="submitBtn">交卷</button>')+
    '</div>';
  bindExamItemEvents(it, idx, false);
  var pb=document.getElementById("cardBtn"); if(pb) pb.addEventListener("click",function(){showExamCard(false);});
  var pv=document.getElementById("prevBtn"); if(pv) pv.addEventListener("click",function(){renderExam(idx-1);});
  var nx=document.getElementById("nextBtn"); if(nx) nx.addEventListener("click",function(){renderExam(idx+1);});
  var sb=document.getElementById("submitBtn"); if(sb) sb.addEventListener("click",confirmSubmit);
}

function confirmSubmit(){
  var ex=state._exam; var paper=ex.paper;
  var total=paper.length; var answered=Object.keys(ex.answers).length;
  var choiceCount=paper.filter(function(i){return i.type==="choice";}).length;
  var msg="确定交卷吗？\n已答 "+answered+" / "+total+" 题";
  if(answered<choiceCount) msg+="\n（选择题还有 "+(choiceCount-answered)+" 题未作答）";
  if(!confirm(msg)) return;
  ex.submitted=true; saveState();
  go({v:"examResult"});
}

function renderExamResult(){
  var ex=state._exam; if(!ex||!ex.paper){go({v:"examConfig"});return;}
  setTopbar("考试结果", true, false);
  var paper=ex.paper;
  var choiceItems=paper.filter(function(i){return i.type==="choice";});
  var right=0;
  choiceItems.forEach(function(it){ var gi=paper.indexOf(it); if(ex.answers[gi]===it.item.answer) right++; });
  var cTotal=choiceItems.length;
  var codeCount=paper.length-cTotal;
  var pct = cTotal>0?Math.round(right/cTotal*100):0;
  var compo = EXAM_CATS.map(function(c){
    var n=paper.filter(function(i){return i.type===c.id;}).length;
    return n>0?('<div class="meta-row" style="margin:4px 0"><span>'+c.icon+' '+esc(c.name)+'</span><span>'+n+' '+c.unit+'</span></div>'):"";
  }).join("");
  viewEl.innerHTML=
    '<div class="card result-card">'+
      '<div style="font-size:14px;color:var(--muted)">选择题得分</div>'+
      '<div class="result-score '+(pct>=60?"ok":"bad")+'">'+right+' <span style="font-size:18px;opacity:.7">/ '+cTotal+'</span></div>'+
      '<div style="font-size:13px;color:var(--muted);margin-top:4px">正确率 '+pct+'%</div>'+
    '</div>'+
    '<div class="card"><div style="font-size:15px;font-weight:600;margin-bottom:8px">试卷构成</div>'+compo+
      (codeCount>0?('<div class="toggle-hint" style="margin-top:8px">代码题共 '+codeCount+' 道无法自动判分，请在试卷解析中对照参考答案自评。</div>'):"")+
    '</div>'+
    '<div class="nav-bar">'+
      '<button class="btn sec" id="reviewBtn">查看试卷与答案</button>'+
      '<button class="btn" id="againBtn">再考一次</button>'+
    '</div>'+
    '<button class="btn sec" id="homeBtn" style="width:100%;margin-top:10px">返回首页</button>';
  document.getElementById("reviewBtn").addEventListener("click",function(){go({v:"examReview",idx:0});});
  document.getElementById("againBtn").addEventListener("click",function(){state._exam=null;saveState();go({v:"examConfig"});});
  document.getElementById("homeBtn").addEventListener("click",function(){state._exam=null;saveState();go({v:"home"});});
}

function renderExamReview(idx){
  var ex=state._exam; if(!ex||!ex.paper){go({v:"examConfig"});return;}
  var paper=ex.paper; idx=Math.max(0,Math.min(idx,paper.length-1)); route.idx=idx;
  setTopbar("试卷解析", true, false);
  var it=paper[idx];
  var head='<div class="q-head"><span>第 '+(idx+1)+' / '+paper.length+' 题 · '+typeName(it.type)+'</span></div>';
  var body=renderExamItemBody(it, idx, true);
  viewEl.innerHTML=head+'<div class="progress"><i style="width:'+((idx+1)/paper.length*100)+'%"></i></div>'+body+
    '<div class="nav-bar">'+
      '<button class="btn sec" id="cardBtn">答题卡</button>'+
      (idx>0?'<button class="btn sec" id="prevBtn">‹ 上一题</button>':'')+
      (idx<paper.length-1?'<button class="btn" id="nextBtn">下一题 ›</button>':'<button class="btn" id="homeBtn">完成</button>')+
    '</div>';
  var pb=document.getElementById("cardBtn"); if(pb) pb.addEventListener("click",function(){showExamCard(true);});
  var pv=document.getElementById("prevBtn"); if(pv) pv.addEventListener("click",function(){renderExamReview(idx-1);});
  var nx=document.getElementById("nextBtn"); if(nx) nx.addEventListener("click",function(){renderExamReview(idx+1);});
  var hb=document.getElementById("homeBtn"); if(hb) hb.addEventListener("click",function(){state._exam=null;saveState();go({v:"home"});});
}

function showExamCard(review){
  var ex=state._exam; var paper=ex.paper;
  var sheet=document.getElementById("examCard");
  if(!sheet){ sheet=document.createElement("div"); sheet.id="examCard"; sheet.className="menu-sheet";
    document.body.appendChild(sheet);
    sheet.addEventListener("click",function(e){if(e.target===sheet)sheet.classList.remove("show");}); }
  var cells=paper.map(function(it,i){
    var isCode=it.type!=="choice";
    var cls="grid-cell";
    if(isCode){ cls+=" code"; }
    else if(review){ cls+= (ex.answers[i]===it.item.answer)?" ok":" bad"; }
    else if(ex.answers[i]!=null){ cls+=" sel"; }
    return '<div class="'+cls+'" data-i="'+i+'">'+typeShort(it.type)+(i+1)+'</div>';
  }).join("");
  sheet.innerHTML='<div class="menu-card">'+
    '<div style="font-size:16px;font-weight:600;margin-bottom:10px">答题卡'+(review?'（绿色正确·红色错误）':'')+'</div>'+
    '<div class="card-grid">'+cells+'</div>'+
    (review?'':'<div class="toggle-hint" style="margin-top:8px">蓝色=已作答，浅蓝=代码题（不可机选）</div>')+
  '</div>';
  sheet.classList.add("show");
  sheet.querySelectorAll(".grid-cell").forEach(function(el){
    el.addEventListener("click",function(){
      sheet.classList.remove("show");
      var i=parseInt(el.dataset.i);
      if(review) renderExamReview(i); else renderExam(i);
    });
  });
}

/* ---------- search ---------- */
function renderSearch(){
  setTopbar("搜索选择题", true, false);
  viewEl.innerHTML='<div class="search-box"><input id="kw" placeholder="输入关键词，如：列表、循环、turtle" autofocus></div><div id="res"><div class="empty">输入关键词开始搜索</div></div>';
  var inp=document.getElementById("kw");
  inp.addEventListener("input", doSearch);
}
function doSearch(){
  var kw=document.getElementById("kw").value.trim();
  var res=document.getElementById("res");
  if(!kw){res.innerHTML='<div class="empty">输入关键词开始搜索</div>';return;}
  var c=catById("choice"); var hits=[];
  c.sets.forEach(function(s){s.questions.forEach(function(q){
    var blob=(q.stem+" "+JSON.stringify(q.options)+" "+(q.analysis||"")).toLowerCase();
    if(blob.indexOf(kw.toLowerCase())>=0) hits.push({s:s,q:q});
  });});
  if(!hits.length){res.innerHTML='<div class="empty">未找到相关题目</div>';return;}
  res.innerHTML=hits.slice(0,100).map(function(h){
    return '<div class="list-item" data-set="'+h.s.id+'" data-no="'+h.q.no+'"><div class="t"><span class="tag">第'+h.s.id+'套</span>'+esc(h.q.stem).replace(/\n/g," ").slice(0,50)+'…</div><div class="st">›</div></div>';
  }).join("");
  res.querySelectorAll(".list-item").forEach(function(el){
    el.addEventListener("click",function(){
      var sid=parseInt(el.dataset.set), no=parseInt(el.dataset.no);
      var s=setOf(catById("choice"),sid);
      var idx=s.questions.findIndex(function(x){return x.no===no;});
      go({v:"quiz", cat:"choice", set:sid, q:idx});
    });
  });
}

/* ---------- code list ---------- */
function renderCodeList(catId, setId){
  var c=catById(catId), s=setOf(c,setId);
  if(!s){go({v:"sets",cat:catId});return;}
  setTopbar(c.name+" · "+s.name, true, true);
  var isComp = (catId==="comprehensive");
  if(isComp){
    // single comprehensive question -> directly view it
    renderCodeQ(catId, setId, 1); return;
  }
  var html='<div class="meta-row"><span>共 '+s.questions.length+' 题</span><span>点击查看题目与参考答案</span></div>';
  s.questions.forEach(function(q){
    var rev = state.revealed[catId+"_"+setId+"_"+q.no];
    html+='<div class="list-item" data-qno="'+q.no+'"><div class="t">第 '+q.no+' 题<br><span class="st">'+esc((q.stem||"").replace(/\n/g," ").slice(0,40))+'…</span></div><div class="st">'+(rev?'✓ 已看':'›')+'</div></div>';
  });
  viewEl.innerHTML=html;
  viewEl.querySelectorAll(".list-item").forEach(function(el){
    el.addEventListener("click",function(){ go({v:"codeQ",cat:catId,set:setId,qno:parseInt(el.dataset.qno)}); });
  });
}

/* ---------- code question detail ---------- */
function renderCodeQ(catId, setId, qno){
  var c=catById(catId), s=setOf(c,setId); if(!s){go({v:"sets",cat:catId});return;}
  var isComp=(catId==="comprehensive");
  setTopbar(c.name+" · "+s.name, true, true);
  var keyBase=catId+"_"+setId+"_";
  if(isComp){
    var q=s.questions[0];
    var html='<div class="card"><div class="stem">'+esc(q.intro||"")+'</div></div>';
    q.problems.forEach(function(p){
      var rev=state.revealed[keyBase+p.no];
      html+='<div class="card prob-card"><h4>问题 '+p.no+'</h4>'+
        '<div class="stem" style="font-size:15px">'+esc(p.q||"")+'</div>'+
        (p.template?('<div class="code-label">代码模板</div>'+fmtCode(p.template)):'')+
        '<div class="row" style="margin-top:12px"><button class="btn" data-rev="'+p.no+'">'+(rev?'隐藏参考答案':'显示参考答案')+'</button></div>'+
        '<div id="ans_'+p.no+'" '+(rev?'':'hidden')+'>'+
          (p.answer?('<div class="code-label">参考答案</div>'+fmtCode(p.answer)):'')+
          (p.analysis?('<div class="code-label">解析</div><div class="analysis">'+esc(p.analysis)+'</div>'):'')+
        '</div>'+
      '</div>';
    });
    viewEl.innerHTML=html;
    viewEl.querySelectorAll("button[data-rev]").forEach(function(b){
      b.addEventListener("click",function(){
        var no=b.dataset.rev; var k=keyBase+no;
        state.revealed[k]=!state.revealed[k]; saveState();
        var box=document.getElementById("ans_"+no);
        if(state.revealed[k]){box.hidden=false;b.textContent="隐藏参考答案";}
        else{box.hidden=true;b.textContent="显示参考答案";}
      });
    });
    return;
  }
  var q=s.questions.filter(function(x){return x.no===qno;})[0];
  if(!q){go({v:"codeList",cat:catId,set:setId});return;}
  var rev=state.revealed[keyBase+qno];
  var idx=s.questions.indexOf(q);
  var html='<div class="card">'+
    '<div class="q-head"><span>第 '+q.no+' 题 / 共 '+s.questions.length+' 题</span></div>'+
    '<div class="stem">'+esc(q.stem||"")+'</div>'+
    (q.template?('<div class="code-label">代码模板</div>'+fmtCode(q.template)):'')+
    '<div class="row" style="margin-top:14px"><button class="btn" id="revBtn">'+(rev?'隐藏参考答案':'显示参考答案')+'</button></div>'+
    '<div id="ansBox" '+(rev?'':'hidden')+'>'+
      (q.answer?('<div class="code-label">参考答案</div>'+fmtCode(q.answer)):'')+
      (q.analysis?('<div class="code-label">解析</div><div class="analysis">'+esc(q.analysis)+'</div>'):'')+
    '</div>'+
  '</div>'+
  '<div class="nav-bar">'+
    '<button class="btn sec" id="pBtn">‹ 上一题</button>'+
    '<button class="btn sec" id="lBtn">题目列表</button>'+
    '<button class="btn" id="nBtn">下一题 ›</button>'+
  '</div>';
  viewEl.innerHTML=html;
  document.getElementById("revBtn").addEventListener("click",function(){
    var k=keyBase+qno; state.revealed[k]=!state.revealed[k]; saveState();
    var box=document.getElementById("ansBox"); var b=document.getElementById("revBtn");
    if(state.revealed[k]){box.hidden=false;b.textContent="隐藏参考答案";}else{box.hidden=true;b.textContent="显示参考答案";}
  });
  document.getElementById("pBtn").addEventListener("click",function(){if(idx>0){qno=s.questions[idx-1].no;route.qno=qno;renderCodeQ(catId,setId,qno);}});
  document.getElementById("nBtn").addEventListener("click",function(){if(idx<s.questions.length-1){qno=s.questions[idx+1].no;route.qno=qno;renderCodeQ(catId,setId,qno);}else toast("已是最后一题");});
  document.getElementById("lBtn").addEventListener("click",function(){go({v:"codeList",cat:catId,set:setId});});
}

/* ---------- menu ---------- */
function openMenu(){
  var sheet=document.getElementById("menuSheet");
  if(!sheet){
    sheet=document.createElement("div"); sheet.id="menuSheet"; sheet.className="menu-sheet";
    document.body.appendChild(sheet);
    sheet.addEventListener("click",function(e){if(e.target===sheet)sheet.classList.remove("show");});
  }
  var st=state.settings;
  sheet.innerHTML='<div class="menu-card">'+
    '<div class="mi"><span>深色模式</span><div class="switch '+(st.theme==="dark"?"on":"")+'" data-act="theme"></div></div>'+
    '<div class="mi"><span>背题模式（直接显示答案）</span><div class="switch '+(st.showAnswer?"on":"")+'" data-act="showAnswer"></div></div>'+
    '<div class="mi" data-act="resetChoice"><span>清除选择题作答记录</span><span>›</span></div>'+
    '<div class="mi" data-act="resetAll"><span>清除全部记录</span><span>›</span></div>'+
    '<div class="mi" data-act="about"><span>关于</span><span>›</span></div>'+
  '</div>';
  sheet.classList.add("show");
  sheet.querySelectorAll(".switch").forEach(function(sw){
    sw.addEventListener("click",function(){
      var a=sw.dataset.act;
      if(a==="theme"){st.theme=st.theme==="dark"?"light":"dark";}
      if(a==="showAnswer"){st.showAnswer=!st.showAnswer;}
      saveState(); render(); openMenu();
    });
  });
  sheet.querySelectorAll(".mi[data-act]").forEach(function(m){
    m.addEventListener("click",function(){
      var a=m.dataset.act;
      if(a==="resetChoice"){if(confirm("确定清除所有选择题作答记录？")){state.choice={};saveState();render();toast("已清除");}}
      if(a==="resetAll"){if(confirm("确定清除全部作答与浏览记录？")){localStorage.removeItem(LS_KEY);state=loadState();render();toast("已重置");}}
      if(a==="about"){alert("Python 期末题库\n解析自 PDF 题库，含选择/操作/应用/综合四类。\n数据本地存储，离线可用。");}
      sheet.classList.remove("show");
    });
  });
}

/* ---------- toast ---------- */
var toastTimer;
function toast(msg){
  toastEl.textContent=msg; toastEl.hidden=false;
  clearTimeout(toastTimer); toastTimer=setTimeout(function(){toastEl.hidden=true;},1800);
}

/* ---------- boot ---------- */
document.body.setAttribute("data-theme", state.settings.theme);
if(state.lastVisited && state.lastVisited.v && state.lastVisited.v!=="home"){
  // start at home but keep last visited for resume button
}
render();

// hardware back (Android) - keep on home
window.addEventListener("popstate", function(){});

})();
