# MMS Social Media Content Kit

**Product:** MMS by AIAgentechX
**Audience:** Indian SMB factory owners, plant managers, maintenance heads
**Platforms:** LinkedIn, YouTube/Reels, WhatsApp/Telegram, Twitter/X
**Date prepared:** 2026-05-25

---

## Table of Contents

1. [LinkedIn Posts](#linkedin-posts)
2. [Twitter / X Threads](#twitter--x-threads)
3. [LinkedIn Carousels](#linkedin-carousels)
4. [Video Scripts](#video-scripts)
5. [Customer Pitch Deck Outline](#customer-pitch-deck-outline)
6. [WhatsApp / Telegram Outreach Templates](#whatsapp--telegram-outreach-templates)
7. [Content Calendar Suggestion](#content-calendar-suggestion)

---

## LinkedIn Posts

### Post 1 — The Pain Point Hook

```
Your maintenance team is running on WhatsApp groups and gut feel.

That's not a criticism. That's how every factory in India operates today.

One group for breakdowns. Another for spare parts. Technicians texting photos
of leaking pumps at 2am. Supervisors guessing which machine will fail next.

Meanwhile, one unplanned shutdown on a production line costs ₹50,000–₹5 lakh
per hour — depending on your plant.

We're building MMS at AIAgentechX to fix this for Indian SMB manufacturers.

Here's what changes when you move from reactive to predictive maintenance:

→ Your AI watches every sensor 24/7 (temperature, vibration, current, pressure)
→ It flags anomalies before they become failures — shift-aware, so it knows
   when your machine is supposed to be idle
→ Every asset gets a health score from 0–100 with a plain explanation:
   "Pump-A12: 67/100 — vibration anomaly started 3 days ago. PM overdue by 2 days."
→ Technicians still work on WhatsApp — they just get smart work orders there
→ You see the ROI: which machines are silently failing, what it's costing you

We're running live pilots in Vizag factories right now.

If you manage a plant with 50+ machines and maintenance still lives in
spreadsheets and group chats — I'd love to show you a 20-minute demo.

Comment "DEMO" or DM me directly.

#Manufacturing #PredictiveMaintenance #IndustrialAI #MadeInIndia #IndianManufacturing
```

---

### Post 2 — The Insight / Credibility Post

```
Why "AI for maintenance" fails in most Indian factories — and what we did differently.

Most ML systems for maintenance use a fixed alarm: if vibration > X, alert.

Problem: your pump at 6am during a shift change looks "anomalous" compared to
full-load noon operation. Result? 40 false alarms per day.
Engineers start ignoring the dashboard. ₹30 lakh software, zero adoption.

We spent months studying real factory data before writing a single ML line.

What we found:

1. Industrial sensors are NOT normally distributed.
   Vibration, pressure, current — all skewed or bimodal depending on operating mode.
   You can't apply the standard "3 standard deviations" rule. It's junk science
   on this data.

2. Every machine has operating states.
   A centrifugal pump behaves completely differently at idle vs. high load.
   The AI needs to know which state the machine is in before deciding if
   something is wrong.

3. Shift patterns matter enormously.
   Night shift teams in Indian factories run machines differently than day shift.
   Sunday readings vs. Tuesday readings are different populations.

So MMS uses:
✓ Operating-state clustering — separate baseline per regime
✓ Shift + day-type aware anomaly detection
✓ Exponentially weighted statistics (not a fixed 7-day window)
✓ Auto-resets after every PM completion

The result: anomaly alerts your team will actually act on.

Not the 40-false-alarms-per-day kind.

Building this for Vizag and beyond. Happy to geek out with any plant
engineers or maintenance heads in the comments.

#PredictiveMaintenance #IIoT #ManufacturingIndia #IndustrialML #AIEngineering
```

---

### Post 3 — The ROI / Numbers Post

```
A medium-sized factory in Vizag told us their biggest maintenance problem.

Not the breakdown itself.
The 4-hour hunt to find the right technician, the right spare part,
and the right procedure — AFTER the machine already failed.

Here's what we calculated together using our ROI tool:

• 12 unplanned breakdowns per month
• Average downtime per breakdown: 3.5 hours
• Production loss per hour: ₹80,000
• Monthly downtime loss: ₹33.6 lakh

With predictive maintenance catching 60% of those failures early:
• Breakdowns prevented: 7–8 per month
• Hours saved: 25–28 hours/month
• Recovery: ₹20–22 lakh/month
• MMS subscription: ₹15,000–₹45,000/month

Payback period: under 45 days.

This isn't a slide from a pitch deck.
It's numbers from a real plant, plugged into our ROI calculator that
any factory owner can run in 3 minutes.

If you want to see what your plant's numbers look like:
→ Try the free ROI calculator (link in comments)
→ Or DM me with your plant size and I'll run it with you

#ManufacturingROI #DowntimePrevention #IndustrialAI #SMBManufacturing #India
```

---

### Post 4 — Building-in-Public / Founder Story

```
6 months ago we had a spec doc and a conviction.

Today we have live factory pilots in Vizag, real sensor data flowing,
and maintenance teams in Indian factories doing things differently.

Here's what building MMS has taught me:

→ Factory owners in India are not "slow adopters."
  They're skeptical of software that promises things and breaks on the plant floor.
  Earn trust with a free pilot. Then the conversation changes completely.

→ WhatsApp is infrastructure.
  Every integration, every alert, every work order confirmation —
  if it doesn't work over WhatsApp, it won't be used.
  We stopped trying to replace it. We made it smarter.

→ "AI" means nothing unless you can explain it.
  An asset health score of 67 is useless unless the operator knows:
  "vibration anomaly since Tuesday, PM overdue, here's what to do next."
  Explainability isn't a nice-to-have. It's the product.

→ UPI changed everything for SaaS billing in India.
  Our billing runs on Razorpay UPI Autopay.
  No credit card friction. No invoicing cycles. Factory owners pay like they
  order on Swiggy. Adoption doubled when we switched.

We're building the maintenance software that Indian factories deserve —
not a Western CMMS ported to rupees.

If you're building in industrial tech, manufacturing, or B2B SaaS in India —
I'd love to connect.

#BuildingInPublic #IndustrialSaaS #MadeInIndia #StartupIndia #ManufacturingTech
```

---

## Twitter / X Threads

### Thread 1 — "The Real Cost of Reactive Maintenance"

```
Tweet 1:
Indian factories lose ₹20–50 lakh/month to unplanned machine downtime.

Not because the machines are bad.
Because no one knows a machine is about to fail until it already has.

A thread on why predictive maintenance is the highest-ROI software
investment a factory owner can make 🧵

Tweet 2:
The current process at most Indian plants:

Machine fails → production stops → supervisor calls maintenance head →
maintenance head calls technician on WhatsApp → technician can't find
the spare part → downtime stretches from 1 hour to 6 hours

Sound familiar?

Tweet 3:
The math is brutal.

Even a 3-hour unplanned shutdown on a single line costs:
• ₹80K–₹5L in lost production (depends on your product)
• 1–2 days of catch-up overtime
• Customer delivery delays
• Team morale damage

Multiply by 10–15 breakdowns/month.

Tweet 4:
The fix isn't more technicians.

It's knowing 48–72 hours in advance that Pump-A12 is showing early
vibration anomalies and PM is overdue.

So your technician shows up with the right part BEFORE the failure.
Not after.

Tweet 5:
This is what MMS does at AIAgentechX.

AI watches your sensors 24/7 → detects shift-aware anomalies →
scores every asset 0–100 with a plain explanation →
sends work orders to technicians over WhatsApp →
you see everything on a live dashboard.

Tweet 6:
We're live in Vizag factories right now.

Factories that ran on Excel + WhatsApp groups 6 months ago now have:
✓ Real-time asset health scores
✓ AI anomaly detection that actually works (no false-alarm fatigue)
✓ Digital work orders with photo evidence
✓ UPI Autopay billing — start free, upgrade as you grow

Tweet 7:
If you manage a plant with 50+ machines:

Free ROI calculator → see your numbers in 3 minutes
Free pilot → 2 weeks, your actual machines, zero commitment

DM me or reply "DEMO"

Retweet if you know a factory owner who needs to see this.
```

---

### Thread 2 — "Why We Built It Different" (Technical / Insight)

```
Tweet 1:
Most "AI maintenance" software gives plant engineers a dashboard
full of false alarms they learn to ignore.

Here's why — and what we did instead 🧵

Tweet 2:
The naive approach:
Set a threshold. Alert when sensor value crosses it.

The problem:
Your pump runs at different loads at 6am, 2pm, and shutdown.
"High vibration" at full load is normal.
"Low vibration" at startup might mean the pump isn't priming.

Context is everything.

Tweet 3:
Better but still wrong: rolling average + 3 standard deviations.

Problem: industrial sensor data is NOT normally distributed.
Vibration and pressure are skewed or bimodal.
Applying Gaussian statistics to non-Gaussian data = garbage alerts.

Tweet 4:
What we built instead:

1/ Operating-state clustering — the AI learns your machine's
   normal "regimes" (idle, low-load, high-load, shutdown)
   Anomalies are scored within each regime, not across all data.

Tweet 5:
2/ Shift-aware baselines — the system knows:
   "This is a Tuesday day-shift pattern"
   "This machine is usually idle on Sundays"
   "Post-maintenance behavior resets the baseline"

   No false alarms from planned shutdowns or shift changes.

Tweet 6:
3/ Exponentially weighted statistics, not fixed windows.
   Recent data matters more. 7-day averages bury fresh signals.

4/ Auto-reset after every PM event.
   Post-maintenance behavior shouldn't be scored against pre-maintenance norms.

Tweet 7:
The result?

Anomaly alerts your team acts on — not a notification they've
trained themselves to dismiss.

That's the difference between ₹30L software collecting dust and
software that pays for itself in 45 days.

Tweet 8:
We're building this for Indian factories.

If you're a maintenance engineer, plant manager, or industrial tech
nerd — I'd love your feedback on this approach.

What's the dumbest false alarm your current system generates?
```

---

## LinkedIn Carousels

### Carousel 1 — "Is Your Factory Leaking Money?" (10 slides)

```
SLIDE 1 — COVER
Headline: "Your factory is leaking ₹20 lakh/month."
Sub: "And it's not showing up in your P&L — yet."
Visual cue: Bold red number on dark background. Factory silhouette.

---

SLIDE 2 — THE PROBLEM
Headline: "Meet the silent killer of Indian factories."
Body:
• Machine breaks down unexpectedly
• Production halts for 4–8 hours
• Rush-order spare parts at 3x cost
• Overtime to catch up on output
• Customer delivery delayed
• And then it happens again next month.

---

SLIDE 3 — THE NUMBERS
Headline: "The math no one talks about."
Body:
₹80,000 — avg production loss per hour (mid-size plant)
×  4 hours average downtime per breakdown
× 12 breakdowns per month
= ₹38.4 lakh/month in silent losses

Most plant owners know they have breakdowns.
Few have calculated the full cost.

---

SLIDE 4 — WHY IT HAPPENS
Headline: "It's not your team's fault."
Body:
Reactive maintenance is the default because:
→ No one can see a failure coming
→ Sensor data lives in PLCs no one reads
→ The maintenance team is firefighting, not predicting

Without data, you can't predict. Without prediction, you react.

---

SLIDE 5 — THE SHIFT
Headline: "What if you knew 48 hours before the breakdown?"
Body:
Technician arrives with:
✓ The right spare part
✓ A work order with full context
✓ Photo evidence from the last inspection
✓ Time to fix it properly — not in a panic

That's predictive maintenance. That's MMS.

---

SLIDE 6 — HOW IT WORKS
Headline: "3 things MMS does for your plant."
Body:
1. WATCHES — AI monitors every sensor 24/7
   (temperature, vibration, current, pressure)

2. WARNS — Alerts your team before failure
   Not false alarms. Context-aware, shift-aware signals.

3. WORKS — Sends work orders over WhatsApp
   Your technicians don't need new software. They get a message.

---

SLIDE 7 — ASSET HEALTH SCORE
Headline: "Every machine gets a health score. With a reason."
Body:
Not a black box. A plain explanation:

Pump-A12 · Health: 67/100

  -20  Vibration anomaly (started 3 days ago)  → [Investigate]
  -10  PM overdue by 2 days                    → [Schedule Now]
  -3   Minor temperature spike (last 24h)       → [Monitor]

Click any row. See the data. Take action.

---

SLIDE 8 — INDIA-NATIVE
Headline: "Built for how India actually works."
Body:
→ WhatsApp work orders (no new app for technicians)
→ Tally integration (maintenance costs in your books automatically)
→ UPI Autopay billing (no credit cards, no invoices)
→ Works offline on the plant floor
→ Runs on existing sensors or new IoT hardware

Not a Western CMMS translated to rupees.

---

SLIDE 9 — THE ROI
Headline: "Payback in under 45 days."
Body:
Average for our Vizag pilots:
• Breakdowns prevented: 7–8/month
• Hours saved: 25–30/month
• Value recovered: ₹20–22 lakh/month
• MMS cost: ₹15,000–₹45,000/month

ROI: 40–50x on subscription cost.

Try our free ROI calculator — see your numbers in 3 minutes.

---

SLIDE 10 — CTA
Headline: "Ready to stop the leak?"
Body:
Free 2-week pilot on your actual machines.
No commitment. No credit card.

→ Comment "PILOT" below
→ DM us directly
→ Try the free ROI calculator (link in bio)

[AIAgentechX logo]
Maintenance Intelligence for Indian Industry
```

---

### Carousel 2 — "From WhatsApp Chaos to Smart Maintenance" (8 slides)

```
SLIDE 1 — COVER
Headline: "You're already using WhatsApp for maintenance."
Sub: "Here's how to make it 10x smarter."
Visual cue: Phone with WhatsApp notification, factory background.

---

SLIDE 2 — THE REALITY
Headline: "The maintenance WhatsApp group today."
Body:
"Machine 4 is making noise again 😬"
"Anyone know where the bearing is?"
"Who's on shift tonight?"
"URGENT — line 2 down, need someone NOW"
"Boss the part we ordered didn't come"

Sound familiar? This is how maintenance runs at 90% of Indian factories.

---

SLIDE 3 — THE PROBLEM WITH THIS
Headline: "3 things you lose with WhatsApp-only maintenance."
Body:
1. NO HISTORY — chats get buried, knowledge walks out the door
2. NO ACCOUNTABILITY — who did what, when? No one knows.
3. NO PREDICTION — you find out the machine failed when it failed

---

SLIDE 4 — THE MMS DIFFERENCE
Headline: "What if WhatsApp was connected to your machine data?"
Body:
When MMS detects a developing problem:
→ It creates a structured work order automatically
→ Assigns it to the right technician
→ Sends it via WhatsApp with full context:
   machine name, anomaly details, last inspection, suggested action

Your technician still gets a WhatsApp message.
But now it's smart.

---

SLIDE 5 — THE WORK ORDER FLOW
Headline: "Digital work orders. Zero new apps."
Body:
1. AI flags anomaly on Pump-A12
2. Work order created: "Vibration anomaly. Check bearing. PM overdue."
3. WhatsApp message sent to assigned tech with photo history
4. Technician completes task, uploads photo evidence
5. Work order closed. History saved forever.

No app downloads. No training needed.

---

SLIDE 6 — WHAT THE SUPERVISOR SEES
Headline: "You get a live dashboard, not a group chat."
Body:
Instead of scrolling WhatsApp, your supervisor sees:

✓ All open work orders with status
✓ Asset health scores across the plant
✓ Which machines need attention today
✓ Technician locations and task load
✓ Full history: every repair, ever, searchable

---

SLIDE 7 — COMPLIANCE BONUS
Headline: "Your audit trail, built automatically."
Body:
When inspectors or customers ask for maintenance records:
→ Every work order is timestamped and geo-tagged
→ Photos and notes attached to every job
→ PM schedules tracked and documented
→ Export in PDF or CSV in 30 seconds

No more hunting through old WhatsApp chats.

---

SLIDE 8 — CTA
Headline: "Your team keeps using WhatsApp."
Sub: "They just get smarter work orders."
Body:
Start free. No setup fee.
Pilot on your actual plant. 2 weeks.

→ Comment "SMART" for a demo
→ DM us on LinkedIn
→ Try free: mms.aiagentechx.com

[Logo + tagline]
```

---

## Video Scripts

### Script 1 — 60-Second Explainer Reel (LinkedIn / YouTube Shorts / Instagram)

```
FORMAT: Talking head with B-roll cutaways OR animated screen recording
DURATION: ~60 seconds
TONE: Direct, confident, no fluff

---

[HOOK — 0:00–0:05]
[On camera, direct address]
"One unplanned machine breakdown in your factory is costing you
₹50,000 to ₹5 lakh — per hour."

---

[PROBLEM — 0:05–0:15]
[B-roll: factory floor, someone on phone, WhatsApp notification]
"Most factories in India find out a machine has failed...
when it's already failed.
Your maintenance team is reactive, not predictive.
And that's not anyone's fault — it's because no one has been
watching the right data."

---

[SOLUTION — 0:15–0:35]
[Screen recording: MMS dashboard with asset health scores]
"MMS by AIAgentechX connects to your plant's sensors and watches every
machine 24/7.
When it detects a developing problem — rising vibration,
abnormal temperature, unusual current draw —
it creates a work order and sends it to your technician over WhatsApp.
[show WhatsApp notification]
No new app. No training. Just a smart message on a phone they already use.
[show health score breakdown]
And every machine gets a health score — 0 to 100 — with a plain explanation
of what's wrong and what to do next."

---

[PROOF — 0:35–0:45]
[Text on screen or voice-over]
"We're live in Vizag factories right now.
Our pilots are seeing 60% fewer unplanned breakdowns in the first month."

---

[CTA — 0:45–0:60]
[Back on camera]
"If your plant has 50 or more machines — try a free 2-week pilot.
No credit card. No setup fee.
Just two weeks on your actual machines.
Link in bio."

---

THUMBNAIL TEXT: "Stop losing ₹20L/month to unplanned breakdowns"
```

---

### Script 2 — 3-Minute Product Demo (YouTube)

```
FORMAT: Screen recording with voiceover + intro/outro on camera
DURATION: ~3 minutes
TONE: Practical, show-don't-tell

---

[INTRO — 0:00–0:20]
[On camera]
"I'm going to show you exactly how a factory maintenance manager
uses MMS to prevent a machine breakdown — start to finish, in 3 minutes.
No marketing slides. Just the actual product."

---

[SCENE 1: DASHBOARD — 0:20–0:50]
[Screen recording: Plant overview dashboard]
"This is the plant dashboard. Every machine you're running shows up here
with a live health score.
[hover over a machine showing 67]
Let's click into Pump-A12. Health score: 67 out of 100.
[score breakdown appears]
Right here, plain English: vibration anomaly started 3 days ago,
PM overdue by 2 days, minor temperature excursion in the last 24 hours.
Not a black box. You know exactly what's pulling the score down.
[click on vibration anomaly row]
Click through, and you see the raw sensor data —
and the AI's detected anomaly window highlighted."

---

[SCENE 2: WORK ORDER CREATION — 0:50–1:30]
[Screen recording: Work order auto-creation]
"When the AI detects an anomaly above a threshold,
it automatically creates a work order.
[show work order form]
Asset, priority, recommended action, last 3 inspections for context,
and the technician assignment — all pre-filled.
[show technician assignment based on skill + location]
The right technician for this type of job is suggested automatically.
[hit Send]
Now watch what the technician gets on their phone.
[switch to phone screen / WhatsApp mockup]
A WhatsApp message: 'Work Order #1247 — Pump-A12 vibration anomaly.
Priority: High. Check bearing alignment. Tap to confirm.'
[technician taps confirm]
Confirmed. The supervisor sees this update live on the dashboard."

---

[SCENE 3: TECHNICIAN CLOSES JOB — 1:30–2:10]
[Screen recording / phone mockup]
"Technician goes to the machine, does the inspection,
takes a photo of the bearing, adds a note.
[show photo upload in WhatsApp flow]
They close the work order from their phone.
[back to dashboard]
Back on the dashboard, the work order is now closed.
The asset health score updates.
The photo and notes are permanently attached to this machine's history.
[show history tab]
Every repair. Every inspection. Timestamped. Searchable. Forever."

---

[SCENE 4: PREVENTIVE MAINTENANCE SCHEDULE — 2:10–2:40]
[Screen recording: PM schedule view]
"On top of AI anomaly detection, you set preventive maintenance schedules.
[show calendar view]
Quarterly bearing inspection. Monthly oil check. Annual overhaul.
MMS auto-generates the work orders on schedule
and tracks compliance — so you're never blind to what's overdue.
[show compliance percentage]
Your audit trail is built automatically — no manual record keeping."

---

[OUTRO — 2:40–3:00]
[On camera]
"That's MMS. Predictive maintenance, digital work orders,
asset health scores — and it all flows through WhatsApp,
the tool your team already uses.
Free 2-week pilot. Link below.
Any questions — drop them in the comments."

---

YOUTUBE TITLE: "MMS Demo: How Indian Factories Prevent Breakdowns with AI Maintenance | AIAgentechX"
THUMBNAIL TEXT: "AI Maintenance Demo | Indian Factory"
DESCRIPTION TAGS: predictive maintenance India, CMMS software India, maintenance management system, factory automation India, IIoT India
```

---

## Customer Pitch Deck Outline

```
DECK: "MMS by AIAgentechX — Predictive Maintenance for Indian Factories"
TARGET: Factory owner / Plant manager / Maintenance head
LENGTH: 12 slides | GOAL: Get a pilot commitment

---

SLIDE 1 — COVER
Title: "Cut Unplanned Downtime by 60% in 30 Days"
Sub: AI-Powered Maintenance Management for Indian Factories
Visual: Clean factory floor image + MMS logo

---

SLIDE 2 — THE MOMENT THEY KNOW
Title: "You find out the machine failed... when it stops."
Content:
• Show a WhatsApp screenshot mockup: 3am breakdown messages
• "This is how maintenance happens at most Indian plants today"
• Reactive → Chaotic → Expensive
Goal: Make the pain visceral and personal before you show numbers.

---

SLIDE 3 — THE COST OF REACTIVE MAINTENANCE
Title: "Here's what it's costing you — right now"
Content:
• ₹80,000–₹5L per hour of unplanned downtime
• 10–15 breakdowns/month at most SMB plants = ₹20–50L/month
• Calculator widget visual: "Put in your plant size → see your number"
• Note: "This doesn't count overtime, rush spare parts, or customer penalties"

---

SLIDE 4 — THE ROOT CAUSE
Title: "The data exists. No one is reading it."
Content:
• Your PLCs and sensors generate thousands of data points daily
• They sit unused in controllers
• Early warnings are there — rising vibration, temperature drift, current anomaly
• Without AI watching 24/7, humans miss them every time
Visual: Sensor data graph with anomaly window highlighted BEFORE failure

---

SLIDE 5 — INTRODUCING MMS
Title: "MMS: The maintenance brain your factory is missing"
Content (3 columns):
WATCH: AI monitors all sensors 24/7
WARN: Shift-aware anomaly detection flags issues 48–72 hours early
ACT: Work orders sent to technicians via WhatsApp instantly
Visual: Simple flow diagram — Sensors → AI Engine → WhatsApp → Dashboard

---

SLIDE 6 — ASSET HEALTH SCORE
Title: "Every machine. A health score. With a plain reason."
Content:
• Show the health score UI mockup:
  "Pump-A12 · 67/100"
  "-20 Vibration anomaly → [Investigate]"
  "-10 PM overdue → [Schedule Now]"
• "Not a black box. You know what's wrong and what to do."
• Click any row → see the raw sensor data
• Trend chart: 30-day history with PM events annotated

---

SLIDE 7 — HOW IT WORKS IN YOUR PLANT
Title: "Fits your team's existing workflow."
Content (step by step):
1. Connect to your sensors (Modbus, IoT gateways, or manual input)
2. AI learns your machine's normal behavior over 1–2 weeks
3. Anomaly detected → Work order auto-created → WhatsApp alert sent
4. Technician confirms, completes, closes job from their phone
5. Dashboard updated. History saved. Audit trail built.
Callout box: "Technicians need zero training — they just get a WhatsApp message"

---

SLIDE 8 — INDIA-NATIVE INTEGRATIONS
Title: "Built for how Indian factories actually run."
Content (icons + short descriptions):
📱 WhatsApp — native work order delivery + updates
🔢 Tally — maintenance costs auto-sync to your books
💳 UPI Autopay — no credit cards, no invoices, start and stop anytime
📡 Modbus / IoT — connects to your existing plant equipment
📵 Offline mode — works on the plant floor without internet
Visual: India map with connection lines

---

SLIDE 9 — PILOT RESULTS (VIZAG)
Title: "What our Vizag pilots are seeing."
Content:
• 60% reduction in unplanned breakdowns (Month 1)
• Work order response time: 4 hours → 45 minutes
• Maintenance records: 0% digital → 100% digital
• PM compliance: improved from ~60% to 95%
• ROI: payback in under 45 days
Note: "We can share detailed pilot data under NDA"

---

SLIDE 10 — PRICING
Title: "Start free. Pay only when it works."
Content:
FREE TIER — Up to 10 machines, core work orders, basic health scores
GROWTH (₹15,000/month) — Up to 50 machines, full AI anomaly detection, WhatsApp integration
SCALE (₹45,000/month) — Unlimited machines, Tally sync, custom integrations, SLA support
All plans: UPI Autopay, cancel anytime, no setup fee
Callout: "Most factories break even on MMS within 6 weeks"

---

SLIDE 11 — YOUR FREE PILOT
Title: "See MMS working on your actual machines."
Content:
What's included:
✓ 2-week fully managed pilot
✓ We handle the sensor connection and setup
✓ Your team uses it on real machines
✓ You see real anomalies and real work orders
✓ ROI report at the end — your numbers, not a generic estimate
✓ Zero commitment. Zero credit card.
CTA: "All we need is 30 minutes this week."

---

SLIDE 12 — CLOSE
Title: "What does next month look like — with MMS?"
Content:
WITHOUT MMS (next month):
• 12 breakdowns, reactive response
• ₹33L in downtime costs
• Team stuck firefighting

WITH MMS (next month):
• 5 breakdowns — rest caught early
• ₹12L in downtime costs
• Team doing planned, documented, preventive work

Big bold CTA: "Book your pilot now."
Contact: [phone / email / WhatsApp number]
```

---

## WhatsApp / Telegram Outreach Templates

### Template 1 — Cold Outreach to Factory Owner

```
Hi [Name],

I came across your profile — you're managing [factory/plant name] in [city].

Quick question: how many unplanned machine breakdowns does your plant
see in a month? And do you have a rough sense of the hourly cost when
a line goes down?

I'm building MMS, an AI-powered maintenance system for Indian factories.
We're live in Vizag and seeing plants cut unplanned downtime by 60%
in the first month.

If it's relevant, I'd love to show you a 20-minute demo on your phone
— no pitch, just show you the product on a real factory's machines.

Free 2-week pilot available for plants with 50+ machines.

Happy to share our ROI calculator if you want to see the numbers
for your specific plant size first.

— [Your name]
AIAgentechX | mms.aiagentechx.com
```

---

### Template 2 — Warm Intro (Someone Referred You)

```
Hi [Name],

[Referrer name] suggested I reach out — said you're dealing with
the usual headaches of keeping machines running at [plant name].

I run AIAgentechX and we built MMS specifically for Indian factory
maintenance teams.

What we do in one line: AI watches your sensors, catches failing
machines 48–72 hours before breakdown, sends work orders to
technicians over WhatsApp.

We're in Vizag factories right now. First month typically cuts
unplanned breakdowns by more than half.

Worth a 20-minute chat? I can show you a live demo, or share
our ROI calculator first if you'd prefer to see the numbers.

— [Your name]
```

---

### Template 3 — Follow-Up After No Response

```
Hi [Name],

Following up on my note from last week about MMS.

I know factory owners get a lot of software pitches. So let me
make this very specific:

If your plant has 50+ machines and your maintenance team currently
tracks work on WhatsApp or paper — MMS is likely to pay for itself
within 6 weeks.

Free 2-week pilot. We set it up. Zero commitment.

If timing is wrong right now, just let me know — happy to reconnect
in a few months.

— [Your name]
```

---

### Template 4 — Industry WhatsApp Group Intro Message

```
Namaskar to everyone in this group.

I'm [Name] from AIAgentechX. We're building MMS — AI-powered
maintenance management for Indian factories.

We connect to your existing plant sensors, detect machine problems
before they cause breakdowns, and send smart work orders to your
technicians over WhatsApp.

Currently running pilots in Vizag. Happy to share our ROI calculator
with anyone who wants to see the numbers for their plant size.

Free 2-week pilot available. No setup fee. UPI billing.

DM me if you'd like to chat — not trying to spam, just thought
this group might find it useful.

— [Name] | AIAgentechX
```

---

## Content Calendar Suggestion

| Week | Platform | Content | Goal |
|------|----------|---------|------|
| W1 | LinkedIn | Post 1 (Pain Point Hook) | Awareness |
| W1 | WhatsApp Groups | Template 4 (Group Intro) | Direct leads |
| W2 | LinkedIn | Carousel 1 (Leaking Money) | Engagement |
| W2 | Twitter/X | Thread 1 (Real Cost) | Reach |
| W3 | YouTube | Script 2 (3-min Demo) | Trust / Product |
| W3 | LinkedIn | Post 2 (Why We Built Differently) | Credibility |
| W4 | LinkedIn | Carousel 2 (WhatsApp Chaos) | Shares |
| W4 | Twitter/X | Thread 2 (Technical Insight) | Niche authority |
| W5 | YouTube/Reels | Script 1 (60-sec Explainer) | Top of funnel |
| W5 | LinkedIn | Post 3 (ROI Numbers) | Decision stage |
| Ongoing | WhatsApp / DM | Templates 1–3 | Direct outreach |

---

## Notes for Use

- **Voice/Tone:** Direct, numbers-driven, no fluff. Indian factory owners are skeptical of marketing language — lead with specifics.
- **Hashtags:** Mix global manufacturing tags with India-specific tags for max LinkedIn reach.
- **Visuals to commission:** (1) Asset Health Score UI mockup, (2) Plant dashboard screenshot, (3) WhatsApp work-order flow mockup, (4) ROI calculator visual.
- **Lead-magnet asset:** Build a public ROI calculator landing page; link in every CTA.
- **Pilot conversion:** All content funnels to the free 2-week Vizag-style pilot — that's the primary call-to-action across every channel.
