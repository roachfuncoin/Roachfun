(() => {
  const tg = window.Telegram?.WebApp;
  tg?.ready();
  tg?.expand();
  tg?.setHeaderColor?.("#10170f");
  tg?.setBackgroundColor?.("#10170f");

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const $ = (id) => document.getElementById(id);
  const overlay = $("overlay");
  let running = false, raf = 0, last = 0, score = 0, coins = 0, best = 0;
  let speed = 6, spawn = 0, coinSpawn = 0, obstacles = [], pickups = [], particles = [];
  const ground = 345;
  const roach = { x: 120, y: ground-48, w: 52, h: 42, vy: 0, onGround: true };
  const initData = tg?.initData || "";

  function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2200)}
  async function api(path, options={}) {
    const res = await fetch(path, { ...options, headers: {
      "Content-Type":"application/json", "X-Telegram-Init-Data":initData, ...(options.headers||{})
    }});
    if(!res.ok) throw new Error((await res.json().catch(()=>({}))).error || "Request failed");
    return res.json();
  }
  async function loadMe(){
    if(!initData){ $("best").textContent="—"; return; }
    try{const d=await api("/api/me");best=d.best_score||0;$("best").textContent=best;$("coinTotal").textContent=d.total_coins||0;}
    catch(e){toast("Open this game from the Telegram bot.");}
  }

  function reset(){
    score=0;coins=0;speed=6;spawn=40;coinSpawn=100;obstacles=[];pickups=[];particles=[];
    roach.y=ground-roach.h;roach.vy=0;roach.onGround=true;
    updateHud();
  }
  function updateHud(){
    $("score").textContent=Math.floor(score);
    $("runCoins").textContent=coins;
    $("best").textContent=best;
  }
  function jump(){
    if(!running){start();return;}
    if(roach.onGround){roach.vy=-14.5;roach.onGround=false;tg?.HapticFeedback?.impactOccurred?.("light");}
  }
  function start(){
    cancelAnimationFrame(raf);reset();running=true;overlay.classList.add("hidden");last=performance.now();raf=requestAnimationFrame(loop);
  }
  function endRun(){
    running=false;cancelAnimationFrame(raf);
    const finalScore=Math.floor(score);
    overlay.innerHTML=`<div class="roach-big">🪳</div><h2>RUN OVER!</h2><p>Score: <b>${finalScore}</b> · Coins: <b>${coins}</b></p><button id="againBtn">RUN AGAIN</button>`;
    overlay.classList.remove("hidden");$("againBtn").addEventListener("click",start);
    if(finalScore>best){best=finalScore;updateHud();}
    if(initData){
      api("/api/score",{method:"POST",body:JSON.stringify({score:finalScore,coins})})
        .then(d=>{$("coinTotal").textContent=d.total_coins;best=d.best_score;updateHud();})
        .catch(e=>toast(e.message));
    } else toast("Demo run complete. Open via Telegram to save scores.");
  }
  function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
  function drawBackground(){
    const g=ctx.createLinearGradient(0,0,0,420);g.addColorStop(0,"#38552a");g.addColorStop(1,"#172817");ctx.fillStyle=g;ctx.fillRect(0,0,900,420);
    // distant hills
    ctx.fillStyle="#2d4725";ctx.beginPath();ctx.moveTo(0,260);ctx.quadraticCurveTo(180,120,360,260);ctx.quadraticCurveTo(560,110,760,250);ctx.lineTo(900,270);ctx.lineTo(900,345);ctx.lineTo(0,345);ctx.fill();
    // tiny stars/fireflies
    for(let i=0;i<22;i++){const x=(i*97-(score*1.5)%900+900)%900;ctx.fillStyle="#c8f78a55";ctx.beginPath();ctx.arc(x,70+(i*47)%180,2,0,Math.PI*2);ctx.fill();}
    rect(0,ground,900,75,"#182416");rect(0,ground,900,4,"#a8e84b");
    for(let x=-(score*5%70);x<900;x+=70){rect(x,ground+23,35,3,"#344a2a");}
  }
  function drawRoach(){
    ctx.save();ctx.translate(roach.x+26,roach.y+22);
    const bob=roach.onGround?Math.sin(score/3)*2:0;ctx.translate(0,bob);
    // legs
    ctx.strokeStyle="#26170d";ctx.lineWidth=4;ctx.lineCap="round";
    for(let i=0;i<3;i++){let x=-12+i*12;ctx.beginPath();ctx.moveTo(x,10);ctx.lineTo(x-10,20+(i%2)*4);ctx.lineTo(x-17,24+(i%2)*4);ctx.stroke();ctx.beginPath();ctx.moveTo(x+3,10);ctx.lineTo(x+12,19+(i%2)*4);ctx.lineTo(x+18,22+(i%2)*4);ctx.stroke();}
    // body and shell
    ctx.fillStyle="#6d3e19";ctx.beginPath();ctx.ellipse(0,0,24,15,-.12,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#a66a2e";ctx.beginPath();ctx.ellipse(-3,-3,19,12,-.2,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#633916";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-3,-13);ctx.lineTo(-1,12);ctx.moveTo(6,-12);ctx.lineTo(7,10);ctx.stroke();
    ctx.fillStyle="#c9873e";ctx.beginPath();ctx.arc(19,-9,10,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(22,-12,3.5,0,Math.PI*2);ctx.fill();ctx.fillStyle="#17130e";ctx.beginPath();ctx.arc(23,-12,1.8,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#d59a4d";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(21,-17);ctx.quadraticCurveTo(28,-31,35,-28);ctx.moveTo(16,-18);ctx.quadraticCurveTo(18,-32,25,-34);ctx.stroke();
    ctx.restore();
  }
  function drawObstacle(o){
    rect(o.x,o.y,o.w,o.h,"#a5b08a");rect(o.x+5,o.y+5,o.w-10,o.h-5,"#65774d");
    rect(o.x+8,o.y+8,6,6,"#d8e5b5");rect(o.x+o.w-14,o.y+8,6,6,"#d8e5b5");
    rect(o.x+5,o.y+o.h-7,o.w-10,7,"#3c4c31");
  }
  function drawCoin(c){
    ctx.fillStyle="#d8ff63";ctx.beginPath();ctx.arc(c.x,c.y,11,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#789f28";ctx.lineWidth=3;ctx.stroke();
    ctx.fillStyle="#486b17";ctx.font="bold 13px Arial";ctx.textAlign="center";ctx.fillText("R",c.x,c.y+5);
  }
  function loop(now){
    if(!running)return;
    const dt=Math.min((now-last)/16.67,2);last=now;
    score+=0.18*dt;speed=Math.min(12,6+score/180);
    roach.vy+=0.72*dt;roach.y+=roach.vy*dt;
    if(roach.y>=ground-roach.h){roach.y=ground-roach.h;roach.vy=0;roach.onGround=true;}
    spawn-=dt;if(spawn<=0){const h=35+Math.random()*27;obstacles.push({x:920,y:ground-h,w:30+Math.random()*15,h});spawn=70+Math.random()*65;}
    coinSpawn-=dt;if(coinSpawn<=0){pickups.push({x:930,y:ground-65-Math.random()*90});coinSpawn=90+Math.random()*80;}
    obstacles.forEach(o=>o.x-=speed*dt);pickups.forEach(c=>c.x-=speed*dt);
    obstacles=obstacles.filter(o=>o.x+o.w>0);pickups=pickups.filter(c=>c.x>-20);
    const rx=roach.x+8, ry=roach.y+7, rw=roach.w-14, rh=roach.h-10;
    for(const o of obstacles){if(rx<o.x+o.w-4&&rx+rw>o.x+4&&ry<o.y+o.h-3&&ry+rh>o.y+4){endRun();return;}}
    pickups=pickups.filter(c=>{
      if(Math.hypot(c.x-(roach.x+25),c.y-(roach.y+20))<34){coins++;particles.push({x:c.x,y:c.y,life:25});return false;}return true;
    });
    particles.forEach(p=>{p.y-=1.2;p.life--});particles=particles.filter(p=>p.life>0);
    drawBackground();pickups.forEach(drawCoin);obstacles.forEach(drawObstacle);drawRoach();
    particles.forEach(p=>{ctx.fillStyle="#e4ff8b";ctx.font="bold 18px Arial";ctx.fillText("+1",p.x,p.y);});
    updateHud();raf=requestAnimationFrame(loop);
  }
  canvas.addEventListener("pointerdown",jump);
  $("jumpBtn").addEventListener("click",jump);
  $("startBtn").addEventListener("click",start);
  document.addEventListener("keydown",e=>{if(e.code==="Space"||e.code==="ArrowUp"){e.preventDefault();jump();}});
  $("leaderBtn").addEventListener("click",async()=>{
    $("leaderPanel").classList.remove("hidden");
    if(!initData){$("leaderList").innerHTML="<li>Leaderboard is available inside Telegram.</li>";return;}
    try{const d=await api("/api/leaderboard");$("leaderList").innerHTML=d.leaderboard.length?d.leaderboard.map(x=>`<li>${escapeHtml(x.name)} <span>${x.best_score}</span></li>`).join(""):"<li>No scores yet. Be the first!</li>";}
    catch(e){toast(e.message);}
  });
  $("closeLeader").addEventListener("click",()=>$("leaderPanel").classList.add("hidden"));
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  loadMe();drawBackground();drawRoach();
})();
