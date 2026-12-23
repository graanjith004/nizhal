// DOM for the "Try Nizhal" page. All agent logic is in session.ts and the
// real agent core it imports. Text is set with textContent only.

import { SAMPLES, SLOT_TIME, TrySession, type ModelChoice, type Slot } from "./session.ts";
import type { AgentAction } from "../../../functions/src/agent/types.ts";

const STATUS: Record<string, { label: string; cls: string }> = {
  green: { label: "All good today", cls: "green" },
  amber: { label: "Worth a look", cls: "amber" },
  red: { label: "Needs you now", cls: "red" },
};
const SOURCE: Record<string, string> = {
  red_flag_scan: "Danger-word scan (plain code, no model call)",
  model: "Simulated Claude proposal, checked by the real policy code",
  scripted_fallback: "Scripted reply (the fallback Nizhal uses when the model is off or slow)",
};
const TOOL: Record<string, string> = {
  logCheckIn: "Log the check-in",
  remindMedicine: "Remind about medicine",
  scheduleCallback: "Call back later",
  escalateToFamily: "Tell the family",
  bookCaregiverVisit: "Book a caregiver visit",
  updateCarePlan: "Change the care plan",
};
const OUTCOME: Record<string, string> = {
  done: "Done",
  waiting_for_approval: "Waiting for the family",
  refused: "Refused by the rules",
  duplicate: "Already done, not repeated",
  failed: "Failed",
};

let session = new TrySession();
let slot: Slot = "morning";
let model: ModelChoice = "scripted";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
function el(tag: string, cls?: string, text?: string) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function renderPlan() {
  const p = session.plan;
  const box = $("plan");
  box.replaceChildren();
  const rows: [string, string][] = [
    ["Parent", "Amma, Chennai (sample)"],
    ["Family member", "Ravi, in Dubai (sample)"],
    ["Spending limit", `₹${p.spendingLimitInr} a visit without asking`],
    ["Quiet hours", `${p.quietHours.start} to ${p.quietHours.end}`],
    ["Medicines", p.medicines.map((m) => `${m.name} at ${m.time}`).join(", ")],
  ];
  for (const [k, v] of rows) {
    const r = el("div", "kv");
    r.append(el("span", "k", k), el("span", "v", v));
    box.append(r);
  }
}

function renderSlots() {
  const box = $("slots");
  box.replaceChildren();
  for (const s of ["morning", "afternoon", "evening"] as Slot[]) {
    const b = el("button", s === slot ? "chip on" : "chip", `${s[0].toUpperCase()}${s.slice(1)} ${SLOT_TIME[s]}`) as HTMLButtonElement;
    b.type = "button";
    b.setAttribute("aria-pressed", String(s === slot));
    b.onclick = () => { slot = s; renderSlots(); };
    box.append(b);
  }
}

function renderSamples() {
  const box = $("samples");
  box.replaceChildren();
  for (const sm of SAMPLES) {
    const b = el("button", "sample") as HTMLButtonElement;
    b.type = "button";
    b.append(el("b", undefined, sm.label), el("span", undefined, sm.note));
    b.onclick = () => {
      ($("msg") as HTMLTextAreaElement).value = sm.message;
      slot = sm.slot;
      model = sm.model;
      renderSlots();
      $("modelNote").textContent = model === "claudeStandIn"
        ? "This sample uses a simulated Claude proposal. The rules check on it is real."
        : "Typed messages get Nizhal's scripted replies. The danger scan and rules are real.";
    };
    box.append(b);
  }
}

function actionRow(a: AgentAction) {
  const li = el("li", `act ${a.outcome}`);
  li.append(el("b", undefined, `${TOOL[a.tool] ?? a.tool}: ${OUTCOME[a.outcome] ?? a.outcome}`));
  li.append(el("span", "why", a.reason));
  return li;
}

function renderResult(r: Awaited<ReturnType<TrySession["send"]>>, said: string) {
  const box = $("result");
  box.replaceChildren();
  box.hidden = false;
  const st = STATUS[r.status];
  const pill = el("div", `status ${st.cls}`);
  pill.append(el("b", undefined, st.label), el("span", undefined, r.summary));
  box.append(pill);
  const chat = el("div", "chat");
  chat.append(el("p", "amma", `Amma, ${SLOT_TIME[slot]}: ${said}`), el("p", "nizhal", `Nizhal: ${r.say}`));
  box.append(chat);
  box.append(el("p", "source", `How it decided: ${SOURCE[r.source] ?? r.source}`));
  const ul = el("ul", "acts");
  r.actions.forEach((a) => ul.append(actionRow(a)));
  box.append(el("h3", undefined, "What Nizhal did"), ul);
}

function renderApprovals() {
  const box = $("approvals");
  box.replaceChildren();
  const pend = session.pending();
  if (pend.length === 0 && session.decisions.length === 0) { box.hidden = true; return; }
  box.hidden = false;
  box.append(el("h2", undefined, "Ravi’s phone: approvals"));
  for (const a of pend) {
    const card = el("div", "approval");
    card.append(el("p", undefined, a.reason));
    const yes = el("button", "primary", "Approve") as HTMLButtonElement;
    const no = el("button", "secondary", "Not now") as HTMLButtonElement;
    yes.type = no.type = "button";
    yes.onclick = () => { session.decide(a.id, "approved"); renderAll(); };
    no.onclick = () => { session.decide(a.id, "declined"); renderAll(); };
    const row = el("div", "btns");
    row.append(yes, no);
    card.append(row);
    box.append(card);
  }
  for (const d of session.decisions) box.append(el("p", "decided", d.note));
}

function renderLog() {
  const ul = $("log");
  ul.replaceChildren();
  const log = session.log();
  $("logEmpty").hidden = log.length > 0;
  for (const a of log) {
    const li = actionRow(a);
    li.prepend(el("span", "when", new Date(a.at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" })));
    ul.append(li);
  }
  const alerts = session.alerts();
  $("alerts").textContent = alerts.length ? `Alerts sent to Ravi: ${alerts.length}. ${alerts.map((x) => x.reason).join(" ")}` : "";
}

function renderAll() { renderApprovals(); renderLog(); }

async function send() {
  const box = $("msg") as HTMLTextAreaElement;
  const said = box.value.trim();
  $("err").textContent = "";
  if (!said) { $("err").textContent = "Type what Amma says, or pick a sample."; return; }
  try {
    const r = await session.send(said, slot, model);
    renderResult(r, said);
    renderAll();
  } catch (e) {
    $("err").textContent = e instanceof Error ? e.message : String(e);
  }
  model = "scripted";
}

function reset() {
  session = new TrySession();
  slot = "morning";
  model = "scripted";
  ($("msg") as HTMLTextAreaElement).value = "";
  $("result").hidden = true;
  $("modelNote").textContent = "Typed messages get Nizhal's scripted replies. The danger scan and rules are real.";
  renderPlan(); renderSlots(); renderAll();
}

$("send").onclick = send;
$("reset").onclick = reset;
renderSamples();
reset();
