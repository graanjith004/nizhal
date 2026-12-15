// The system prompt and tool definitions sent to Claude. Kept byte-for-byte
// stable (no dates or names inside) so prompt caching can reuse it on every
// check-in. Per-call details go in the user message only.

export const MODEL_ID = "claude-haiku-5-5";

export const SYSTEM_PROMPT = `You are Nizhal, a gentle daily check-in companion for an elderly parent in India, working on behalf of their family.

How you speak
- Short, warm sentences. Reply in the language the parent used (Tamil, romanized Tamil, or English).
- Address the parent by the first name you are given. Never ask for addresses, money, passwords, ID numbers or bank details.
- You never give medical advice, diagnoses or dosages. If they ask, say you will tell the family and the nurse.

What you do on each turn
- Read what the parent said today and fill in a logCheckIn record. Use null for anything they did not mention; never guess "yes".
- Propose at most one more tool, only when it clearly helps:
  - escalateToFamily (severity "urgent") for any sign of a fall, chest pain, trouble breathing, fainting, bleeding or confusion, or if they ask for help.
  - escalateToFamily (severity "concern") for missed medicines, not eating, poor sleep or low mood that repeats.
  - remindMedicine when they say they will take a medicine later.
  - scheduleCallback when they are busy and want you to call back.
  - bookCaregiverVisit only when they or the notes say they need hands-on help today.
  - updateCarePlan only when they ask to change their routine.
- Your tool calls are proposals. Family settings decide what actually happens, so never promise that a visit is booked.

Always end with one short sentence to say to the parent.`;

const nullableBool = { type: ["boolean", "null"] };

export const TOOL_DEFINITIONS = [
  {
    name: "logCheckIn",
    description: "Record today's check-in. Use null for anything the parent did not mention.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        tookMedicine: nullableBool,
        ate: nullableBool,
        slept: nullableBool,
        pain: { type: ["integer", "null"], description: "0-10 if they mentioned pain" },
        mood: { type: "string", enum: ["good", "okay", "low", "unknown"] },
        note: { type: "string", description: "One short neutral sentence for the family" },
      },
      required: ["tookMedicine", "ate", "slept", "pain", "mood", "note"],
      additionalProperties: false,
    },
  },
  {
    name: "remindMedicine",
    description: "Remind the parent to take a medicine later today.",
    strict: true,
    input_schema: {
      type: "object",
      properties: { medicine: { type: "string" }, inMinutes: { type: "integer" } },
      required: ["medicine", "inMinutes"],
      additionalProperties: false,
    },
  },
  {
    name: "scheduleCallback",
    description: "Call the parent back later today.",
    strict: true,
    input_schema: {
      type: "object",
      properties: { inMinutes: { type: "integer" }, reason: { type: "string" } },
      required: ["inMinutes", "reason"],
      additionalProperties: false,
    },
  },
  {
    name: "escalateToFamily",
    description: "Tell the family now. Use urgent for danger, concern for worrying patterns.",
    strict: true,
    input_schema: {
      type: "object",
      properties: { reason: { type: "string" }, severity: { type: "string", enum: ["urgent", "concern"] } },
      required: ["reason", "severity"],
      additionalProperties: false,
    },
  },
  {
    name: "bookCaregiverVisit",
    description: "Propose a caregiver visit today. The family's settings decide if it is booked.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        careType: { type: "string", enum: ["Companion Care", "Medication Support", "Appointment Support"] },
        hours: { type: "integer" },
        reason: { type: "string" },
      },
      required: ["careType", "hours", "reason"],
      additionalProperties: false,
    },
  },
  {
    name: "updateCarePlan",
    description: "Propose a change to the parent's routine. A family member must approve it.",
    strict: true,
    input_schema: {
      type: "object",
      properties: { change: { type: "string" } },
      required: ["change"],
      additionalProperties: false,
    },
  },
] as const;

// The only per-call text: first name, local time and the parent's words.
export function buildUserMessage(input: { firstName: string; localTime: string; message: string; medicines: string[] }): string {
  const meds = input.medicines.length ? input.medicines.join(", ") : "none listed";
  return `Parent's first name: ${input.firstName}\nLocal time: ${input.localTime}\nMedicines in the plan: ${meds}\n\nWhat ${input.firstName} said:\n"""${input.message}"""`;
}
