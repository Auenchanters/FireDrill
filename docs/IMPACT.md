# Impact research (FD-058)

Sourced numbers and quotes for the pitch: the video hook (BLUEPRINT section 27, 0:00–0:30), the Devpost
write-up (section 26) and the Marketplace "More details" copy (`docs/LISTING.md`).

**Rule: no invented numbers.** Every figure below is quoted from a named, dated, linked source. If a claim
is not on this page, it does not go in the video, the listing or the Devpost form. We never claim a FireDrill
effect size: we have no measurement of our own, and judges read the difference.

---

## 1. What outages cost — Uptime Institute

**Source:** Douglas Donnellan, Andy Lawrence and Rose Weinschenk, *Annual outage analysis 2026: The causes and
impacts of IT and data center outages*, Uptime Intelligence Keynote Report 201, 11 May 2026.
<https://intelligence.uptimeinstitute.com/resource/annual-outage-analysis-2026>
Press release, 13 May 2026:
<https://uptimeinstitute.com/about-ui/press-releases/uptime-announces-annual-outage-analysis-report-2026>

Findings (from Uptime's 2025 annual survey of operators):

- "More than half (57%)" of respondents say their most recent major outage cost **more than $100,000**.
- "For the second year in a row, one in five say their most recent impactful outage cost more than
  **$1 million**."
- "failures to follow established procedures remain the **leading driver of human error-related outages**."
  The release adds that "Issues such as inconsistent or unclear processes are also common, alongside
  installation and in-service errors."

Earlier edition for the trend line, if a second data point is ever needed: *Annual outage analysis 2025*
(Keynote Report 173, May 2025) put the same ">$100,000" figure at **54%** of respondents.
<https://intelligence.uptimeinstitute.com/resource/annual-outage-analysis-2025>

**How we use it:** the one sourced number in the video hook, and the "why this matters" line in Devpost.
The procedures finding is the stronger half for us: the expensive failure mode is a human not following the
known-good procedure under pressure, which is exactly what a drill rehearses.

**How we do not use it:** this is a data-centre operator survey, not a survey of software teams, and the
costs are per outage as self-reported. Say "operators", not "teams", and never extrapolate to a market size.

---

## 2. Drills are an established on-call practice — Google SRE

**Source:** Andrew Widdowson, "Accelerating SREs to On-Call and Beyond", Chapter 28 of *Site Reliability
Engineering* (O'Reilly / Google, 2016), edited by Shylaja Nukala.
<https://sre.google/sre-book/accelerating-sre-on-call/>
Also Chapter 11, "Being On-Call": <https://sre.google/sre-book/being-on-call/>
And the *SRE Workbook* on-call chapter: <https://sre.google/workbook/on-call/>

What the chapter says:

- Google's named exercise for this is **"Disaster Role Playing"**, also called **"Wheel of Misfortune"** or
  "Walk the Plank": scenarios are presented to the team by a "dungeon master" in the style of a role-playing
  game, and team members take turns playing the on-call engineer.
- On the framing: "The sense of humorous danger such titles lend the exercise makes it less intimidating to
  freshly hired SREs."
- On reading versus doing: "A newbie can learn much about SRE by reading documentation, postmortems, and
  taking trainings", but "the experience derived from hands-on experience breaking and/or fixing real
  production systems is even better."
- The chapter ties going on-call to competence rather than to elapsed time: a student is ready once they can
  reason through most of the stack and improvise through the rest. **It gives no ramp-up duration**, so we
  must not quote one.
- The *SRE Workbook* describes a team that "practiced being on-call through 'Wheel of Misfortune' training
  exercises … where they role-played recent incidents to practice debugging production problems."

**How we use it:** FireDrill is not a novelty. It productises a practice Google documents and runs — replaying
real past incidents as a role-played outage — and puts it where the incidents already live, in Jira, so the
scenario is generated from the team's own postmortems instead of being hand-built by a dungeon master.

---

## 3. Knowledge only pays off when it is findable — DORA

**Source:** DORA (Google Cloud), "Quality documentation" capability page, built on the 2021 and 2022
*Accelerate State of DevOps* research. <https://dora.dev/capabilities/documentation-quality/>

- DORA measured documentation quality with "a set of eight metrics that assess documentation attributes like
  clarity, **findability**, and reliability".
- "The lift is significantly amplified for teams with above-average documentation quality", and "This
  interaction and impact applies to every single technical capability we studied in 2022."
- Lift to **organizational performance** for teams with below- vs above-average documentation quality
  (2022 data, as published on that page):

  | Capability | Below-average docs | Above-average docs |
  |---|---|---|
  | Site Reliability Engineering (SRE) | 79% | 343% |
  | Continuous integration | 34% | 750% |
  | Continuous delivery | 63% | 656% |
  | Trunk-based development | 36% | 1525% |

**How we use it:** the SRE row is ours. The postmortem and the runbook already exist on most teams; what fails
is findability at 2 AM. FireDrill's matcher and live-mode comment put the matching past incident, the trap and
the verified fix in front of the engineer at the moment of the outage, instead of waiting to be searched for.

**How we do not use it:** these are lifts to *organizational performance* in DORA's model, not reductions in
outage time or cost. Quote the pair (79% → 343%) with the "above-average documentation quality" condition
attached, never "FireDrill makes you 4x better".

---

## The one line for the video hook

> More than half of operators — 57% — say their most recent major outage cost more than $100,000, and failing
> to follow the established procedure is the leading driver of human-error outages.
> *(Uptime Institute, Annual Outage Analysis 2026)*

On-screen credit: `Uptime Institute, Annual Outage Analysis 2026`. Keep the credit visible while the number is
on screen; Devpost and the listing link the full URL.
