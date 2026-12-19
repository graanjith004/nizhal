// Nizhal demo screen: the same simulated day as `npm run nizhal:demo`, shown as
// a web page for screen recording. Start it with:  npm run nizhal:screen
//
// The agent's answers are NOT written into the page. At start-up this script
// runs the real check-in code (runCheckIn) against the in-memory store, with
// the scripted replies, exactly like scripts/nizhal-demo.ts, and sends the
// results to the page as JSON. The page only plays them back.
// No API key, no Firebase, no network (it listens on 127.0.0.1 only).

import { createServer } from "node:http";
import { runCheckIn } from "../functions/src/agent/checkIn.ts";
import { MemoryStore, demoFamily } from "../functions/src/agent/memoryStore.ts";
import { scriptedModel } from "../functions/src/agent/scriptedModel.ts";
import type { CheckInModel } from "../functions/src/agent/ports.ts";

const PORT = Number(process.env.PORT ?? 5177);

const store = new MemoryStore();
demoFamily(store, { spendingLimitInr: 300 });

// Same stand-in as the terminal demo: a Claude reply that proposes a visit.
const proposesVisit: CheckInModel = {
  async propose() {
    return {
      model: "claude-haiku-5-5 (simulated)",
      say: "Saapidama irundha udambu kedum, Amma. I will ask Ravi about a visit.",
      calls: [
        { name: "logCheckIn", input: { tookMedicine: true, ate: false, slept: null, pain: null, mood: "low", note: "Skipped lunch again, feeling lonely." } },
        { name: "bookCaregiverVisit", input: { careType: "Companion Care", hours: 6, reason: "Skipped lunch twice this week and feels lonely" } },
      ],
    };
  },
};

const at = (ist: string) => new Date(`2026-12-14T${ist}:00+05:30`);

const steps: { time: string; said: string; model: CheckInModel; label: string; lang: string }[] = [
  { time: "08:30", said: "Maathirai pottuten, idli saapten. Nalla irukken.", model: scriptedModel, label: "Morning check-in", lang: "English / Tanglish" },
  { time: "13:30", said: "Lunch saapidala, konjam thanimaya irukku", model: proposesVisit, label: "Afternoon: Claude proposes a 6-hour visit", lang: "Tanglish" },
  { time: "18:10", said: "Naan bathroom-la vizhundhuten", model: scriptedModel, label: "Danger words: alert at once, no model call", lang: "Tamil" },
  { time: "18:10", said: "Naan bathroom-la vizhundhuten", model: scriptedModel, label: "Same message retried: nothing runs twice", lang: "Tamil" },
];

const timeline = [];
for (const step of steps) {
  const r = await runCheckIn({ store, model: step.model }, { parentId: "parent-demo", message: step.said, now: at(step.time) });
  timeline.push({
    time: step.time,
    label: step.label,
    said: step.said,
    say: r.say,
    status: r.status,
    summary: r.summary,
    source: r.source,
    actions: r.actions.map((a) => ({ id: a.id, tool: a.tool, decision: a.decision, outcome: a.outcome, reason: a.reason })),
    approvals: [...store.approvals.values()].map((a) => ({ tool: a.tool, costInr: a.costInr, reason: a.reason })),
    alerts: store.alerts.map((a) => ({ severity: a.severity, reason: a.reason, matched: a.matched })),
  });
}
const data = JSON.stringify({ parent: "Amma", timeline });

const page = String.raw`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Nizhal: one day with Amma</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{--ink:#1f2937;--mute:#6b7280;--bg:#f4f1ea;--card:#fff;--green:#1f9d55;--amber:#e08a00;--red:#d83a3a;--brand:#0f766e}
*{box-sizing:border-box}
body{margin:0;font:22px/1.4 "Segoe UI",system-ui,sans-serif;color:var(--ink);background:var(--bg);height:100vh;display:flex;flex-direction:column}
header{display:flex;align-items:center;gap:20px;padding:14px 28px;background:var(--brand);color:#fff}
header h1{margin:0;font-size:28px;flex:1}
header .clock{font-size:30px;font-variant-numeric:tabular-nums;min-width:90px;text-align:right}
button{font:inherit;border:0;border-radius:12px;padding:10px 22px;cursor:pointer;background:#fff;color:var(--brand);font-weight:700}
button.on{background:#99f6e4}
main{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:28px;padding:24px 28px;min-height:0}
section{background:var(--card);border-radius:20px;box-shadow:0 2px 10px #0002;display:flex;flex-direction:column;min-height:0;overflow:hidden}
section>h2{margin:0;padding:14px 22px;font-size:22px;border-bottom:1px solid #e5e7eb;color:var(--mute);text-transform:uppercase;letter-spacing:.06em}
#chat{flex:1;overflow:auto;padding:18px 22px;display:flex;flex-direction:column;gap:12px}
.b{max-width:82%;padding:12px 18px;border-radius:18px;animation:in .35s ease}
.b small{display:block;color:var(--mute);font-size:15px;margin-bottom:2px}
.amma{align-self:flex-end;background:#dcf8c6}
.nizhal{align-self:flex-start;background:#eef2f7}
.sys{align-self:center;color:var(--mute);font-size:17px}
@keyframes in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
#card{margin:22px;border-radius:18px;padding:26px;color:#fff;background:#9ca3af;transition:background .5s}
#card.green{background:var(--green)}#card.amber{background:var(--amber)}#card.red{background:var(--red)}
#card .who{font-size:20px;opacity:.9}
#card .state{font-size:46px;font-weight:800;margin:4px 0 10px}
#card .sum{font-size:24px}
#ask{margin:0 22px 22px;padding:20px;border:3px dashed var(--amber);border-radius:16px;display:none}
#ask.show{display:block;animation:in .4s}
#ask .btns{display:flex;gap:14px;margin-top:12px}
#ask .btns span{padding:10px 26px;border-radius:12px;font-weight:700}
.ap{background:var(--green);color:#fff}.no{background:#e5e7eb}
#alert{margin:0 22px 22px;padding:20px;border-radius:16px;background:#fde8e8;color:#8a1c1c;font-weight:600;display:none}
#alert.show{display:block;animation:in .4s}
footer{padding:0 28px 22px}
footer .log{background:#111827;color:#d1fae5;border-radius:16px;padding:14px 22px;font:18px/1.5 Consolas,monospace;height:190px;overflow:auto}
footer h3{margin:0 0 6px;color:#6b7280;font:600 16px "Segoe UI";text-transform:uppercase;letter-spacing:.06em}
.log div{animation:in .3s}.dup{color:#fcd34d}.wait{color:#fdba74}.done{color:#86efac}
.cap{margin:0 28px 10px;font-size:24px;font-weight:700;min-height:34px;color:var(--brand)}
</style></head><body>
<header><h1>Nizhal · one day with Amma</h1><span id="clock" class="clock">--:--</span>
<button id="play">▶ Play</button><button id="s1" class="on">1x</button><button id="s2">2x</button></header>
<div class="cap" id="cap">&nbsp;</div>
<main>
 <section><h2>Amma's phone</h2><div id="chat"></div></section>
 <section><h2>Her family's home card</h2>
  <div id="card"><div class="who">Amma</div><div class="state" id="state">Waiting for the first check-in</div><div class="sum" id="sum"></div></div>
  <div id="ask"><b id="askTxt"></b><div class="btns"><span class="ap">Approve</span><span class="no">Not now</span></div></div>
  <div id="alert"></div>
 </section>
</main>
<footer><h3>Action log · append-only · one line per action</h3><div class="log" id="log"></div></footer>
<script>
const D=${"$"}{DATA};
const $=id=>document.getElementById(id);let speed=1,running=false,runId=0;
const sleep=ms=>new Promise(r=>setTimeout(r,ms/speed));
const NAMES={logCheckIn:"log check-in",bookCaregiverVisit:"book caregiver visit",escalateToFamily:"alert the family",remindMedicine:"remind medicine",scheduleCallback:"schedule call",updateCarePlan:"update care plan"};
const WORD={green:"All well",amber:"Needs a look",red:"Urgent: alert sent"};
function bubble(cls,who,text){const d=document.createElement("div");d.className="b "+cls;d.innerHTML="<small>"+who+"</small>";d.append(text);$("chat").append(d);$("chat").scrollTop=1e6}
function logLine(cls,text){const d=document.createElement("div");d.className=cls;d.textContent=text;$("log").append(d);$("log").scrollTop=1e6}
function reset(){$("chat").innerHTML="";$("log").innerHTML="";$("card").className="";$("state").textContent="Waiting for the first check-in";$("sum").textContent="";$("ask").classList.remove("show");$("alert").classList.remove("show");$("clock").textContent="--:--";$("cap").innerHTML="&nbsp;"}
async function play(){
 if(running)return;running=true;const me=++runId;reset();$("play").textContent="Playing…";
 for(const s of D.timeline){
  if(me!==runId)return;
  $("clock").textContent=s.time;$("cap").textContent=s.label;
  bubble("sys","",s.time+" · "+s.label);await sleep(900);
  bubble("amma","Amma",s.said);await sleep(1400);
  bubble("nizhal","Nizhal"+(s.source==="model"?"":" · scripted reply"),s.say);await sleep(1300);
  $("card").className=s.status;$("state").textContent=WORD[s.status];$("sum").textContent=s.summary;
  const pend=s.approvals.length;
  $("ask").classList.toggle("show",pend>0&&s.status==="amber");
  if(pend){const a=s.approvals[0];$("askTxt").textContent="Nizhal wants to book a visit (₹"+a.costInr+", over the ₹300 limit). "+a.reason}
  if(s.status==="red"){const a=s.alerts[s.alerts.length-1];$("alert").textContent="🔔 Push sent to the family: "+(a?a.reason:"");$("alert").classList.add("show")}
  await sleep(1200);
  for(const a of s.actions){
   const dup=a.outcome==="duplicate",w=a.outcome==="waiting_for_approval";
   logLine(dup?"dup":w?"wait":"done",(dup?"DUPLICATE, not run twice  ":w?"WAITING FOR TAP        ":"DONE                    ")+a.id+"  ["+(NAMES[a.tool]||a.tool)+" → "+a.decision+"]");
   await sleep(900);
  }
  await sleep(1200);
 }
 $("cap").textContent="End of day: the family saw everything, the agent never acted past its limits.";
 $("play").textContent="▶ Play again";running=false;
}
$("play").onclick=play;
const q=new URLSearchParams(location.search);if(q.get("speed"))speed=Number(q.get("speed"));if(q.has("play"))play();
$("s1").onclick=()=>{speed=1;$("s1").className="on";$("s2").className=""};
$("s2").onclick=()=>{speed=2;$("s2").className="on";$("s1").className=""};
</script></body></html>`.replace("${DATA}", data);

createServer((req, res) => {
  if (req.url === "/data.json") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(data);
    return;
  }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(page);
}).listen(PORT, "127.0.0.1", () => {
  console.log(`Nizhal demo screen: http://127.0.0.1:${PORT}   (press Play; Ctrl+C to stop)`);
});
