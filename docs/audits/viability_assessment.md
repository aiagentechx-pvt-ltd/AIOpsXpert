# AIAgentechX MMS — Honest Viability Assessment

> **Snapshot from May 2026.** Kept for reference; it does not describe the current status. For that, see [FEATURES.md](../../FEATURES.md) and the open issues.

> **Perspective:** MBB Partner-level. No sugar coating.  
> **Question:** Will this survive? Can you get clients in Vizag without burning cash?

---

## The Brutal Truth

### Your product is NOT ready to sell.

Work orders — the single most important feature — **don't persist end-to-end**. `TaskRepository` throws `NotImplemented`. The dashboard shows stub data. The mobile app is a shell. You have an excellent spec and architecture, but **you cannot demo this to a factory manager today and close a deal.**

That's not a death sentence. That's just the starting point.

### The good news: Your REAL competition in Vizag is NOT UpKeep or MaintainX.

In Vizag (and most of Tier-2 India), your competitors are:

| What they use today | Market share | Why they use it |
|---|---|---|
| 📋 **Paper logbooks** | ~40% | "We've always done it this way" |
| 📊 **Excel spreadsheets** | ~35% | Free, familiar, plant manager made it |
| 💬 **WhatsApp groups** | ~15% | Technicians already use it. Instant photos |
| 🏢 **SAP PM / Oracle EAM** | ~10% | Only large enterprises (HPCL, Vizag Steel, Aurobindo HQ) |

**UpKeep and MaintainX have near-zero presence in India.** Their pricing ($24-55/user/month = ₹2,000-4,600/user/month) is absurd for Indian SMB manufacturing. They don't have Telugu support. They don't have Indian payment options. They don't have feet on the ground.

**You are NOT competing against world-class software. You are competing against paper and WhatsApp.** This is a completely different game.

---

## Will This Survive? — Honest Assessment

### YES, IF you do 3 things right. NO, if you don't.

| Condition | Do This | Or This Happens |
|---|---|---|
| **Ship a working MVP in 6 weeks** | Work orders + assets + mobile end-to-end | You'll keep "building" forever and never sell |
| **Price for India, not USA** | ₹500-2,000/user/month (not $19-49 USD) | No one in Vizag will even take a demo |
| **Sell door-to-door, not online** | Walk into factories physically | Indian manufacturing managers don't google "CMMS software" |

### Will you get clients EASILY?

**No.** Nobody gets B2B manufacturing clients easily. But here's the reality:

- Vizag has **500+ manufacturing plants** (pharma, steel, shipbuilding, food processing, chemicals, ports, SEZs)
- **Zero** of them use a modern cloud CMMS
- **Most** are experiencing maintenance pain (unplanned downtime, no history, compliance gaps)
- **You live there.** That's a massive advantage. UpKeep can't knock on their door.

The market is real. The question is whether YOU will execute.

---

## Vizag Industrial Landscape — Your Target List

| Industry | Major Companies in Vizag | Your Pitch | Estimated ARPU |
|---|---|---|---|
| **Pharma** | Aurobindo Pharma, Mylan (Viatris), Hetero, Divis Labs, Dr. Reddy's (Vizag units) | "Calibration management + GMP compliance + 21 CFR Part 11. Your FDA auditor will love this" | ₹50K-2L/month (10-100 users) |
| **Steel/Metals** | Vizag Steel Plant (RINL), Jindal | "Track 10,000+ assets, PM scheduling, downtime analytics. Replace your paper logbooks" | ₹1-5L/month (50-500 users) |
| **Shipbuilding** | Hindustan Shipyard (HSL) | "Field service dispatch for ship maintenance. Offline mobile for dry docks" | ₹50K-1L/month |
| **Port/Logistics** | Vizag Port Trust, Gangavaram Port, Adani Port | "Fleet + crane + equipment maintenance. GPS tracking for port vehicles" | ₹30K-1L/month |
| **Chemicals** | HPCL, BPCL (Vizag refineries), Coromandel | "Safety-critical asset tracking, SLA compliance, calibration for instruments" | ₹50K-2L/month |
| **Food Processing** | Multiple SMBs in APSEZ, Atchutapuram SEZ | "HACCP compliance, equipment cleaning schedules, PM tracking" | ₹10K-30K/month |
| **SEZ Manufacturing** | 200+ units in Atchutapuram, Duvvada, VSEZ | "Replace Excel. Mobile app for technicians. ₹500/user/month" | ₹5K-20K/month |

### Start here (Beachhead — First 3 Customers):

**Target: SMB pharma units (50-200 employees) in Atchutapuram/Parawada pharma cluster.**

Why:
- There are 20+ pharma units within 30km of Vizag
- They NEED calibration management (FDA mandate). Neither UpKeep nor MaintainX offers this
- They have compliance budgets (GMP/WHO-GMP compliance is non-negotiable)
- Decision-maker is the Plant Manager or QA Head — reachable in person
- ₹20K-50K/month is within their IT budget

---

## Pricing for India — Don't Copy US Pricing

| Tier | Price (INR) | Price (USD equiv) | Target | Included |
|---|---|---|---|---|
| **Free** | ₹0 (up to 3 users) | $0 | Evaluation, small workshops | 1 site, 50 assets, unlimited WOs, basic reporting |
| **Starter** | ₹499/user/month | ~$6 | SMB factories, 5-20 users | PM scheduling, checklists, mobile app, offline mode |
| **Professional** | ₹1,499/user/month | ~$18 | Mid-size plants, 20-100 users | Calibration, analytics, vendor mgmt, API, multi-site |
| **Enterprise** | Custom | Custom | Large enterprises, 100+ users | SSO, IoT, AI features, dedicated support, SLA |

> **Key insight:** Indian manufacturing will pay ₹500-1500/user/month for software that replaces paper + Excel. They will NOT pay $49/user/month. Price anchoring matters — show them it's cheaper than one hour of unplanned downtime.

---

## Zero-Burn GTM Playbook for Vizag

### What NOT to do (burns cash, doesn't work):
- ❌ Google Ads targeting "CMMS software India" — Indian plant managers don't search for this
- ❌ Content marketing / SEO — 18-month payback, you need revenue in 90 days
- ❌ Hiring a sales team — you can't afford it yet
- ❌ Building ALL features before selling — you'll run out of time

### What TO do (zero/low cost, works in India):

#### Week 1-2: Build the Demo
1. **Get work orders persisting end-to-end.** Wire `TaskRepository`, complete the lifecycle. This is your ONE blocker.
2. **Seed sample data** for a pharma plant (assets: reactor, centrifuge, autoclave, HVAC, weighing balance).
3. **Make the dashboard show real data** — even if it's sample data, it must look real.

#### Week 3-4: Get in the Door
4. **Visit 10 pharma plants in Parawada/Atchutapuram physically.** Walk in. Ask to meet the Plant Manager or Maintenance Head. Bring a laptop with the demo.
5. **Your pitch (30 seconds):** *"I'm building maintenance software specifically for pharma plants. It handles calibration schedules, GMP audit trails, and FDA compliance — things SAP PM doesn't do well and Excel can't do at all. Can I show you a 5-minute demo?"*
6. **Offer FREE pilot for 30 days.** No credit card, no contract. Just install it and try.

#### Week 5-8: Pilot & Convert
7. **Onboard 2-3 pilot customers.** Help them enter their first 20 assets and 5 work orders. Do it FOR them if needed.
8. **Add WhatsApp notifications** — when a task is assigned, send a WhatsApp message to the technician. Indian technicians live on WhatsApp. This alone will make them love your product.
9. **Collect feedback aggressively.** What's missing? What's confusing? Fix it in days, not months.

#### Week 9-12: Convert to Paid
10. **Convert pilots to paid** at ₹499/user/month. If they have 10 technicians + 2 supervisors = ₹5,988/month = ~₹72K/year.
11. **Get a testimonial video** from the Plant Manager. Use it for the next 10 prospects.
12. **Repeat with the next 10 plants.**

### Revenue Projection (Conservative):

| Month | Customers | Avg Users | Avg Revenue/Customer | Monthly Revenue |
|---|---|---|---|---|
| Month 3 | 2 | 12 | ₹6,000 | ₹12,000 |
| Month 6 | 5 | 15 | ₹7,500 | ₹37,500 |
| Month 9 | 10 | 20 | ₹10,000 | ₹1,00,000 |
| Month 12 | 20 | 25 | ₹12,500 | ₹2,50,000 |

**₹2.5L/month by month 12 with zero marketing spend.** Not great, not terrible. But it proves the model and funds the next phase.

---

## DigitalOcean Hosting Plan — Day One

Your DO droplet is perfect for starting. Here's exactly what you need:

| Resource | Spec | Monthly Cost |
|---|---|---|
| **API + Web** | 1 Droplet: 4GB RAM, 2 vCPU, 80GB SSD | $24/month (₹2,000) |
| **PostgreSQL** | Managed DB: 1GB RAM, 10GB storage | $15/month (₹1,250) |
| **Domain + SSL** | Let's Encrypt (free) + Cloudflare (free tier) | $0 |
| **Email** | Resend.com free tier (100 emails/day) | $0 |
| **Total** | | **$39/month (₹3,250)** |

This handles **50+ concurrent users and 10 tenants** comfortably. You don't need Kubernetes, you don't need AWS, you don't need microservices. One droplet. One database. Ship it.

### Deployment Setup:
```
DO Droplet (Ubuntu 22.04)
├── Node.js 20 + PM2 (process manager)
│   ├── NestJS API (port 3000)
│   └── Next.js Web (port 3001)
├── Nginx (reverse proxy + SSL termination)
├── Redis (apt install, same machine for now)
└── DO Managed PostgreSQL (separate, for reliability)
```

**Scale when you need to, not before.** When you hit 20 customers, upgrade to 8GB RAM droplet ($48/month). When you hit 50 customers, add a separate droplet for the API.

---

## The 5 Things That Will Actually Kill You

1. **Building features nobody asked for.** Stop adding to FEATURES.md. Start shipping what's there. Your 854-line FEATURES.md is a liability, not an asset, if none of it works.

2. **Pricing like a US SaaS company.** ₹499/user/month is your entry point. Not $19. The Indian plant manager compares your price to his technician's daily wage (₹500-800). Your software must cost LESS than one technician-day per user per month.

3. **Waiting for the product to be "ready."** It will never be ready. Ship when work orders work end-to-end. Everything else can come later.

4. **Selling online instead of in person.** Indian B2B manufacturing sales happen face-to-face. Period. You live in Vizag. Use that.

5. **Ignoring WhatsApp.** WhatsApp is the real mobile app for Indian factory floors. If your MMS can't send a WhatsApp message when a task is assigned, you've already lost to a WhatsApp group.

---

## Bottom Line

> **Will this survive?** Yes — IF you stop building and start selling within 6 weeks. The Vizag market is real, underserved, and accessible to you personally.
>
> **Will you get clients easily?** No. But you can get 3 paying customers in 90 days with zero marketing spend by walking into pharma plants with a laptop.
>
> **Your unfair advantage** is not your code architecture. It's that you're sitting in Vizag with calibration management software while 500 factories within 50km are using paper logbooks. Go knock on doors.
