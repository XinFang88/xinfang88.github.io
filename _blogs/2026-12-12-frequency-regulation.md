---
title: "From the First Frequency Dip to 60 Hz Again"
layout: single
author_profile: false
share: true
collection: blogs
permalink: /blogs/frequency-regulation/
date: 2026-12-12
excerpt: "Explore how spinning inertia, inverter controls, governor droop, and automatic generation control respond to the same disturbance in an interactive grid model."
---

{% assign frequency_asset_version = site.time | date: '%s' %}
<link rel="stylesheet" href="{{ '/assets/css/frequency-regulation.css' | relative_url }}?v={{ frequency_asset_version }}">

A grid is running at **60 Hz** when demand jumps by **50 MW**. Frequency starts to fall before any controller can deliver the full 50 MW. What slows that first drop? What stops it? And why does frequency sometimes settle below 60 Hz even after the grid has found a new balance?

[Jump to the interactive lab](#frequency-lab), or follow the three responses from the first instant to recovery.

## Slow the drop, arrest it, restore frequency

1. **Inertial response buys time.** As a synchronous generator slows down, its rotor releases stored kinetic energy. More spinning inertia means a shallower initial rate of change of frequency (**RoCoF**) for the same power imbalance. Inertia does not provide sustained power once frequency stops changing.
2. **Primary response arrests the decline.** A turbine governor increases mechanical power as frequency falls. A suitably configured inverter can likewise raise its electrical output. **Droop** sets the size of that response: a smaller percentage means more power for the same frequency error, until the resource reaches its limit. Primary response can establish a new balance below 60 Hz because the remaining frequency error is what sustains the extra droop power.
3. **Secondary control restores the target.** Automatic generation control (**AGC**) moves power setpoints so the grid can meet the new demand *at* 60 Hz. As frequency recovers, the droop contribution tapers off and the changed setpoint supplies the sustained increase. In an interconnected grid, AGC also accounts for scheduled power exchanges; the example here models just one area.

A battery connected through an **inverter-based resource (IBR)** does not release rotor energy automatically. Its inverter can instead be programmed to act on an estimate of RoCoF. This **synthetic inertia** uses stored energy, takes time to respond, and shares the inverter's available capacity with its droop response. The model below is one way to implement it, not a model of every inverter.

## Frequency-regulation block diagram

<figure class="fr-block" aria-labelledby="fr-diagram-caption">
  <div class="fr-schematic">
    <div class="fr-node fr-node--signal">
      <strong>Frequency measurement</strong>
      <small>Frequency error &Delta;<i>f</i> and filtered RoCoF</small>
    </div>
    <div class="fr-connector"><b aria-hidden="true">&darr;</b> Three parallel control paths</div>
    <div class="fr-branches">
      <div class="fr-stage"><strong>Synchronous governor</strong><small>Frequency error &rarr; droop and turbine lag &rarr; primary power</small></div>
      <div class="fr-stage"><strong>Battery inverter</strong><small>Droop + synthetic inertia &rarr; power limit and inverter lag</small></div>
      <div class="fr-stage"><strong>Secondary control</strong><small>Integrated frequency error &rarr; synchronous setpoint &rarr; turbine lag</small></div>
    </div>
    <div class="fr-connector"><b aria-hidden="true">&darr;</b> Add their power contributions</div>
    <div class="fr-node">
      <strong>Net power imbalance</strong>
      <small>Extra generation &minus; load step + relief from frequency-sensitive load</small>
    </div>
    <div class="fr-connector" aria-hidden="true"><b>&darr;</b></div>
    <div class="fr-node fr-node--plant">
      <strong>Grid swing equation</strong>
      <small>Net imbalance and physical inertia determine how fast frequency changes</small>
    </div>
    <div class="fr-connector"><b aria-hidden="true">&uarr;</b> Grid frequency feeds back to the measurement</div>
  </div>
  <figcaption id="fr-diagram-caption">Physical inertia is part of the grid dynamics. Synthetic inertia is a separate feedback path inside the inverter.</figcaption>
</figure>

<h2 id="frequency-lab">Try a 50 MW load increase</h2>

The example uses a **700 MW synchronous generator** and a **300 MW battery inverter**, with **35 MW of available upward battery response**. All power traces show changes from the starting dispatch, not total output. In the default case, frequency initially falls at about **0.54 Hz/s**, reaches **59.75 Hz** around **1.25 s**, and returns close to **60 Hz** when AGC is enabled. With AGC off, it settles near **59.86 Hz**.

{% include frequency-regulation-lab.html %}

## Three comparisons to try

- **Same disturbance, less spinning inertia.** Select **First 10 s** and lower physical inertia from **4 s to 2 s**. The initial decline doubles from about **0.54 to 1.07 Hz/s**, but the primary-only equilibrium stays the same. Then vary the inverter's virtual inertia. It changes the shape of the first few seconds without changing the instantaneous slope in this filtered model.
- **Smaller droop percentage, stronger primary response.** Turn off AGC and lower both droop settings from **5% to 2%**. Look at the nadir and the equilibrium frequency separately. Next, raise the load step to **100 MW** and check the inverter peak. When it reaches its **35 MW** limit, asking for more does not deliver more power.
- **Same primary control, with and without AGC.** Reset, select the full response, and toggle secondary control. The traces before **12 s** are identical. Later, secondary power replaces the primary contribution as frequency approaches 60 Hz. At the primary-only equilibrium, the droop devices do not have to supply all 50 MW because some demand eases when frequency is lower.

<details>
<summary>Model equations and assumptions</summary>
<p>The lab solves a single-area power balance. Write <i>x</i> = <i>f</i> &minus; 60 in Hz. The swing equation is <strong><i>M</i> d<i>x</i>/d<i>t</i> = <i>P</i><sub>gov</sub> + <i>P</i><sub>IBR</sub> + <i>P</i><sub>sec</sub> &minus; &Delta;<i>P</i><sub>load</sub> &minus; <i>D x</i></strong>. The physical coefficient is <i>M</i> = 2<i>H</i><sub>sg</sub><i>S</i><sub>sg</sub>/60 in MW&middot;s/Hz; <i>D</i> is 18 MW/Hz. The plotted kinetic energy release is <span>&minus;<i>M</i> d<i>x</i>/d<i>t</i></span>, not a separate governor command. It can turn negative as the rotor regains energy.</p>
<p>For each resource, the droop command is <span>&minus;<i>K x</i></span>, with <i>K</i> = <i>S</i>/(60<i>R</i>), where <i>R</i> is a fraction (5% = 0.05) and <i>S</i> is the resource's rating on its active-power base. The battery adds <span>&minus;(2<i>H</i><sub>v</sub><i>S</i><sub>IBR</sub>/60)</span> times the filtered RoCoF to its droop command. The total battery command is clipped at &plusmn;35 MW. The RoCoF filter has a 0.25 s time constant, the inverter a 0.18 s lag, and the synchronous power paths a 2.5 s lag.</p>
<p>Secondary control integrates the negative frequency error with a gain of 15 MW/(Hz&middot;s) after 12 s and acts only on the synchronous setpoint. That short, fixed delay is for illustration; actual balancing and recovery times vary. The primary-only equilibrium is calculated with both droop controls and load damping, including the inverter limit. The nadir is estimated from samples spaced 0.05 s apart.</p>
<p>This teaching model assumes a common grid frequency. It does not model network modes, governor deadbands, synchronous reserve limits, battery state of charge, protection, or inverter current and voltage dynamics. It is not intended for selecting settings for real equipment.</p>
</details>

For background, see the National Laboratory of the Rockies guide [*Inertia and the Power Grid: A Guide Without the Spin*](https://research-hub.nlr.gov/en/publications/inertia-and-the-power-grid-a-guide-without-the-spin/) and NERC's [*Balancing and Frequency Control* reference](https://www.nerc.com/comm/RSTC_Reliability_Guidelines/Reference_Document_NERC_Balancing_and_Frequency_Control.pdf). For a primary-only comparison, see my earlier post on [how inertia and droop shape grid frequency]({{ '/blogs/frequency-response-inertia-droop/' | relative_url }}).

<script type="module" src="{{ '/assets/js/frequency-regulation-lab.mjs' | relative_url }}?v={{ frequency_asset_version }}"></script>
