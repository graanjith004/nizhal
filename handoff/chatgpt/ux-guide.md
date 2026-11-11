# CareConnect UX guide

Warm, dependable, polished, and calm. The UI should feel considered and premium while staying legible for older adults and busy family members. Use one primary action per screen, plain language, steady progress feedback, and clear prices. Avoid medical-cross imagery and never call caregivers “verified” or “background-checked.”

## Simple design system

### Color

| Token | Hex | Use |
|---|---|---|
| Primary | `#126B68` | Main CTA, selected navigation, active progress |
| Customer accent | `#D97757` | Customer booking emphasis and warm highlights |
| Provider accent | `#D6A04A` | Provider availability and earnings highlights |
| Canvas | `#FAF7F1` | Main background |
| Surface | `#FFFFFF` | Cards, sheets, inputs |
| Text | `#203333` | Primary copy |
| Secondary text | `#526463` | Supporting copy and labels |
| Border | `#D9E2DE` | Dividers and field outlines |
| Success | `#237A57` | Completed or confirmed states |
| Warning | `#9A5B00` | Action needed, delays |
| Error | `#B3261E` | Errors and destructive confirmation |

Keep text/background combinations at WCAG AA contrast or better. Color is never the only way to convey a state.

### Type, space, and shape

- Typeface: system sans (Android Roboto), with Tamil-capable system fallback; use medium weight for labels and semibold for headings.
- Type scale (sp): display 30/36, screen title 26/32, section title 20/26, body 17/24, supporting 15/21, label 14/18, helper 13/18. Do not shrink legal or price details below 14 sp.
- Spacing scale (dp): 4, 8, 12, 16, 24, 32, 40. Screen gutters 20; card padding 16–20; separate major sections by 24–32.
- Corner radii: small controls 10, cards 16, sheets 24, pills 999.
- Elevation: mostly flat surfaces with a soft 0 2 12 shadow at 8% black for floating cards; avoid stacked shadows and glossy gradients.
- Icons: consistent 24 dp line icons with rounded joins. Use the doorway/embrace brand mark for identity; avoid medical crosses.

## Screen-by-screen notes

### Customer Home

- Lead with a welcoming “Who needs care today?” prompt and a single strong “Book care” action.
- Show the three care types as large, labeled cards: Companion care, Medication support, Appointment support. Pair each with a one-line explanation and a distinct simple icon.
- Keep the saved home location visible and editable. Show current requests as a compact status card, not an alert wall.
- Empty state: “No care booked yet. Choose a service to get started.”
- Error: “We couldn’t load care options. Check your connection and try again.”
- Buttons: “Book care”, “Change address”, “View request”.

### Book

- Use a short stepper: Care → Schedule → Location → Notes. Preserve choices when navigating back.
- Make care type and duration unit explicit. Show hours/days/weeks/months with examples where useful; never assume a duration from route parameters.
- Provide a map pin plus readable address, landmark, and area fields. Explain that the pin helps the caregiver find the home.
- Empty state: “Start by choosing the kind of support you need.”
- Error: “We couldn’t find that location. Move the pin or enter the address.”
- Buttons: “Continue”, “Use this location”, “Add a note”.

### Confirm (price breakdown)

- Summarize care type, duration, date/time, address, and notes in editable rows.
- Show a clear estimate card: service rate × duration, any disclosed fees, total estimate, and when payment happens. State plainly that payment is made directly to the caregiver in cash or UPI; the app does not collect payment.
- Label estimates as estimates and explain any rate conditions before the final action.
- Empty state: not applicable; if details are missing, show “Add the missing booking details to continue.”
- Error: “Your booking details changed. Review them and try again.”
- Buttons: “Confirm request”, “Edit booking”.

### Request status timeline

- Use one vertical timeline with clear labels: Accepted → On the way → Arrived → In progress → Completed. Mark the current step with icon, text, and a short explanation.
- Show caregiver name, estimated arrival when available, map/address context, and a prominent call button only after acceptance.
- If an update is delayed, distinguish “Waiting for an update” from a failed booking. Offer a retry/refresh action.
- Empty state: “Your request is being matched. We’ll show the next update here.”
- Error: “Status didn’t refresh. Try again in a moment.”
- Buttons: “Call caregiver”, “Refresh status”, “Get help”.

### Rate

- Ask one question at a time: star rating first, optional comment second. Make the comment optional and show a character hint.
- Explain that feedback helps improve future care. Avoid guilt or pressure.
- Empty state: “Your feedback helps us make care better.”
- Error: “We couldn’t send your rating. Check your connection and try again.”
- Buttons: “Submit rating”, “Skip comment”.

### Provider Home (online toggle + job cards)

- Make online/offline a large, labeled switch with confirmation of the current state; never rely on color alone.
- Show a plain explanation of what going online does and how to pause availability.
- Job cards put distance, care type, duration, schedule, and estimated earnings before accept. Do not hide eligibility or timing details below the fold.
- Empty state: “No matching requests nearby yet. Stay online or check again later.”
- Error: “We couldn’t refresh requests. Your availability is unchanged; try again.”
- Buttons: “Go online”, “Go offline”, “View job”, “Accept request”.

### Job detail

- Repeat care type, duration, start time, distance, approximate route, and estimated earnings before acceptance.
- Show location details only according to the existing access policy. Keep customer contact actions available at the appropriate accepted stage.
- Put the next required step first and explain status changes in everyday language.
- Empty state: “This request is no longer available.”
- Error: “This request was just taken or changed. Refresh to see available work.”
- Buttons: “Accept request”, “Start route”, “I’ve arrived”, “Start care”, “Complete job”.

### Earnings

- Lead with this period’s total and the job count, then list completed jobs with date, duration, and amount.
- Explain that amounts are estimates/recorded earnings and payment is direct from the customer by cash or UPI; do not imply in-app collection or settlement.
- Empty state: “Completed jobs and earnings will appear here.”
- Error: “Earnings didn’t load. Try again.”
- Buttons: “Choose period”, “View job”.

### Settings

- Group account, care types, service area, availability, help, and sign-out into clear labeled sections.
- State approval progress factually and explain any next action or missing document without promising a timeline. Never call a caregiver “verified” or “background-checked.”
- Keep SOS easy to find, visually distinct, and paired with a clear explanation of what happens when tapped.
- Empty state: “Add your service area so we can match nearby requests.”
- Error: “We couldn’t save this change. Your previous setting is still in place.”
- Buttons: “Edit profile”, “Manage care types”, “Contact support”, “Sign out”, “Send SOS”.

## Ten priority strings in English and Tamil

Tamil is a concise first draft; have a fluent Chennai Tamil speaker review tone and dialect before release.

| English | தமிழ் |
|---|---|
| Book care | பராமரிப்பை முன்பதிவு செய்யுங்கள் |
| Choose care type | பராமரிப்பு வகையைத் தேர்ந்தெடுக்கவும் |
| Companion care | துணை பராமரிப்பு |
| Medication support | மருந்து தொடர்பான உதவி |
| Appointment support | மருத்துவச் சந்திப்புக்கான உதவி |
| Confirm request | கோரிக்கையை உறுதிப்படுத்துங்கள் |
| Your request is accepted | உங்கள் கோரிக்கை ஏற்கப்பட்டது |
| Call caregiver | பராமரிப்பாளரை அழைக்கவும் |
| Go online | ஆன்லைனில் செல்லவும் |
| Send SOS | அவசர உதவி கோருங்கள் |

## Accessibility for older users and families

- Default body text: 17 sp; never use less than 14 sp for essential information. Respect Android font scaling and test at 1.3× and 1.5×.
- Interactive targets: at least 48 × 48 dp with generous separation; make the SOS target visually obvious and hard to trigger accidentally.
- Maintain WCAG AA contrast for text and controls. Add icons and text labels to status colors.
- Use short sentences, concrete verbs, and one primary action per screen. Avoid unexplained abbreviations, all-caps copy, and time-sensitive flashing cues.
- Give forms persistent labels, clear error placement, and no color-only validation. Preserve entered data after recoverable errors.
- Support screen readers with meaningful labels, focus order, announced status changes, and descriptive map/address alternatives.
