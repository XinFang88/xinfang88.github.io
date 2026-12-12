---
title: "Anatomy of a Grid Frequency Dip: Inertia, Droop, and AGC"
layout: single
author_profile: false
share: true
collection: blogs
permalink: /blogs/frequency-regulation/
date: 2026-12-12
excerpt: "Why does grid frequency fall when demand rises? Start with a simple power balance, then try three kinds of frequency response in an interactive lab."
---

{% assign frequency_asset_version = site.time | date: '%s' %}
<link rel="stylesheet" href="{{ '/assets/css/frequency-regulation.css' | relative_url }}?v={{ frequency_asset_version }}">

<div class="fr-article" markdown="1">

**Frequency** is one of the most important quantities in an alternating-current (AC) power system. It tells us how many times the sinusoidal voltage waveform repeats each second. The nominal frequency is **60 hertz (Hz)** in the United States and **50 Hz** in Europe and China.

When generation and demand are in balance, frequency holds steady. If a generator unexpectedly disconnects or demand suddenly rises, such as when an AI data center ramps up a training workload, frequency falls. If generation exceeds demand, frequency rises.

Think of the grid as **one large synchronous machine**. Its frequency is tied to the speed of its rotor. When the mechanical power driving the rotor exceeds the electrical load and losses, the rotor speeds up. When that input falls short, the rotor gives up some of its stored energy, slows down, and frequency falls.

In this blog, we will discuss how the system frequency responds to the power imbalance between generation and demand. The interactive example uses a **50 megawatt (MW)** load increase to show how **inertia** slows the initial drop, **primary control** helps stop it, and **secondary control** brings frequency back to its target. It also demonstrates how virtual inertia and droop from inverter-based resources (IBRs) affect frequency response.

<nav class="fr-jumps" aria-label="In this article">
  <a href="#control-blocks-used-in-the-simulator">Control diagram</a>
  <a href="#basic-equations-behind-the-curves">Basic equations</a>
  <a href="#frequency-lab">Interactive lab</a>
  <a href="#change-one-setting-at-a-time">Experiments</a>
</nav>

## Three responses to the same power shortage

<ol class="fr-stage-line" role="list">
  <li><span class="fr-stage-number" aria-hidden="true">01</span><strong>Slow the drop</strong><span><strong>Spinning inertia</strong> draws on stored rotor energy. With <strong>virtual inertia</strong>, a suitably controlled IBR can also add power as frequency falls.</span></li>
  <li><span class="fr-stage-number" aria-hidden="true">02</span><strong>Stop the drop</strong><span><strong>Synchronous generator governor droop</strong> and <strong>IBR droop</strong> both add power when frequency falls below target. This is primary frequency response.</span></li>
  <li><span class="fr-stage-number" aria-hidden="true">03</span><strong>Restore 60 Hz</strong><span>Automatic generation control (AGC) raises power targets to remove the remaining frequency error.</span></li>
</ol>

**Stopping the drop is not the same as returning to 60 Hz.** With primary control alone, frequency can settle below the target. The remaining frequency error keeps the extra droop power flowing. Secondary control can restore the target if enough extra power is available.

## Control blocks used in the simulator

A synchronous generator releases stored energy as its rotor slows. An IBR changes its power through inverter controls. A battery is just one example: a suitably controlled wind turbine can also [briefly draw on stored rotor energy](https://docs.nlr.gov/docs/fy20osti/73856.pdf#page=36) to boost its output. IBRs can provide virtual inertia, droop, or secondary regulation, depending on their controls and available power and energy.

The lab uses a **battery inverter** as its IBR example. Its **virtual inertia** responds to *how fast* frequency falls, while **droop** responds to *how far* it falls. These requests, along with secondary regulation, share the battery's power limit.

<figure class="fr-control-figure" id="frequency-regulation-block-diagram">
  <img src="{{ '/assets/images/blog/frequency-control-blocks.svg' | relative_url }}?v={{ frequency_asset_version }}" width="360" height="798"
    alt="Control block diagram. A shared PI controller responds to grid frequency and sends adjustable shares to the generator and battery. Each resource combines its secondary request with its primary response.">
  <figcaption>
    <strong class="fr-guide-title">Trace the feedback loop</strong>
    <ol class="fr-guide-steps">
      <li><strong>Measure frequency.</strong> At the lower right, &Delta;<i>f</i> is the measured frequency minus 60 Hz. Follow the dashed line back to the controllers.</li>
      <li><strong>Request power.</strong> The proportional-integral (PI) controller uses both the current error and the error accumulated over time. Follow its purple branches to see how generator and battery requests are allocated. In this lab, AGC starts at 12 s when enabled.</li>
      <li><strong>Update frequency.</strong> The &Sigma; block adds the delivered power and subtracts the load increase. The grid block uses physical inertia (<i>M</i>) and load damping (<i>D</i>) to determine the new frequency.</li>
    </ol>
    <div class="fr-guide-note">In the diagram, <i>s</i> is the Laplace variable. The time-domain equations below describe the same blocks.</div>
    <a href="{{ '/assets/images/blog/frequency-control-blocks.svg' | relative_url }}?v={{ frequency_asset_version }}">Open full-size diagram</a>
  </figcaption>
</figure>

<section class="fr-basics" markdown="1">

## Basic equations behind the curves

Use **&Delta;<i>f</i> = <i>f</i> &minus; <i>f</i><sub>0</sub>**, where <i>f</i><sub>0</sub> = 60 Hz. At 59.90 Hz, &Delta;<i>f</i> = &minus;0.10 Hz. That same sign carries through the equations: a negative frequency error normally produces a positive power request. All power terms below are changes from the starting point.

### 1. Inertia: power imbalance sets the slope

<div class="fr-equation">
  <div><span>d(&Delta;<i>f</i>)/d<i>t</i> = <i>P</i><sub>net</sub> / <i>M</i>,</span> <span><i>M</i> = 2<i>H</i><sub>sg</sub><i>S</i><sub>sg</sub> / <i>f</i><sub>0</sub></span></div>
  <div><span><i>P</i><sub>net</sub> = <i>P</i><sub>sg</sub> + <i>P</i><sub>IBR</sub></span> <span>&minus; &Delta;<i>P</i><sub>load</sub> &minus; <i>D</i>&Delta;<i>f</i></span></div>
</div>

<i>P</i><sub>sg</sub> and <i>P</i><sub>IBR</sub> are the total changes in generator and inverter power, including their own secondary contributions. The term &minus;<i>D</i>&Delta;<i>f</i> is load relief: it is positive when frequency falls and demand eases. <i>H</i><sub>sg</sub> is the generator's inertia constant in seconds, and <i>S</i><sub>sg</sub> is its rating on the model's active-power base.

**Try the numbers.** With <i>H</i><sub>sg</sub> = 4 s and <i>S</i><sub>sg</sub> = 700 MW, <i>M</i> = 2 &times; 4 &times; 700 / 60 = **93.3 MW&middot;s/Hz**. At the first instant after a 50 MW load increase, the shortage is still 50 MW. The initial slope is &minus;50 / 93.3 &asymp; **&minus;0.54 Hz/s**, matching the lab's initial drop rate.

**Battery virtual inertia.** The battery's virtual inertia gain <i>M</i><sub>v</sub> sets how strongly it responds to the measured rate of change of frequency (RoCoF).

<div class="fr-equation">
  <div>Battery virtual inertia request = &minus;<i>M</i><sub>v</sub> &times; filtered RoCoF</div>
</div>

If frequency stops changing, the virtual inertia request fades to zero, even if frequency is still low. Droop can still respond in that situation.

### 2. Primary control: droop turns low frequency into a power request

<div class="fr-equation">
  <div><span>Droop request = &minus;<i>K</i>&Delta;<i>f</i>,</span> <span><i>K</i> = <i>S</i> / (<i>f</i><sub>0</sub><i>R</i>)</span></div>
</div>

Here <i>S</i> is the resource's power rating, and <i>R</i> is its droop setting as a fraction (5% = 0.05). A smaller <i>R</i> gives a larger gain <i>K</i>. For the lab's **300 MW battery** at **5% droop**, <i>K</i> = 100 MW/Hz. At 59.90 Hz it requests **10 MW** from droop: &minus;100 &times; (&minus;0.10).

### 3. Secondary control: one PI request, two shares

<div class="fr-equation">
  <div>ACE = 10<i>B</i>&Delta;<i>f</i></div>
  <div><i>u</i> = &minus;<i>K</i><sub>p</sub> ACE &minus; <i>K</i><sub>i</sub> &int; ACE d<i>t</i></div>
  <div><span><i>u</i><sub>sg</sub> = &beta;<sub>sg</sub><i>u</i>,</span> <span><i>u</i><sub>IBR</sub> = &beta;<sub>IBR</sub><i>u</i>,</span> <span>&beta;<sub>sg</sub> + &beta;<sub>IBR</sub> = 1</span></div>
</div>

The **area control error (ACE)** measures the frequency error in power units. <i>B</i> sets the scaling. The **proportional** term responds to the error now; the **integral** term adds up the error over time. When frequency recovers to 60 Hz, the proportional term goes to zero, but the integral can still request the extra power the grid needs.

The shares &beta;<sub>sg</sub> and &beta;<sub>IBR</sub> split the **command**, not necessarily the power delivered. A **20 MW** command at the default 70/30 split requests **14 MW** from the generator and **6 MW** from the battery. The battery may deliver less: the sum of its droop, virtual inertia, and secondary requests is subject to the same 35 MW limit.

### The published research model

The lab follows the red **secondary frequency regulation (SFR)** loop in Figure 3: a proportional-integral (PI) controller shares the power request between the synchronous generator and the inverter. The lab keeps simpler generator and inverter dynamics to make the effect of that split easier to see.

<figure class="fr-research-figure" id="published-figure-3">
  <a href="{{ '/assets/images/blog/deng-et-al-2026-epsr-figure-3.png' | relative_url }}" aria-label="Open published Figure 3 at full size">
    <img src="{{ '/assets/images/blog/deng-et-al-2026-epsr-figure-3.png' | relative_url }}" width="1452" height="657" loading="lazy"
      alt="Published Figure 3. The red secondary regulation loop feeds both the generator governor and the inverter power response. Their outputs and the load disturbance feed the swing equation.">
  </a>
  <figcaption>
    <strong>Source: Figure 3, p. 4.</strong> Y. Deng, X. Fang, S. Dong, N. Gao, and J. Tan (2026).
    <a href="https://doi.org/10.1016/j.epsr.2026.113025">Analytical small-signal stability analysis of low-inertia power system frequency response considering secondary frequency regulation</a>.
    <cite>Electric Power Systems Research</cite>, 258, 113025.
    &copy; 2026 The Authors. Published by Elsevier B.V. Figure reproduced unchanged under
    <a href="https://creativecommons.org/licenses/by-nc-nd/4.0/">CC BY-NC-ND 4.0</a>.
    <a href="{{ '/assets/images/blog/deng-et-al-2026-epsr-figure-3.png' | relative_url }}">Open full-size Figure 3</a>.
  </figcaption>
</figure>

</section>

<h2 id="frequency-lab">Try a 50 MW load increase</h2>

The lab pairs a **700 MW synchronous generator** with a **300 MW battery inverter**. The battery can add up to **35 MW** above its starting output in this example.

**Start with one switch.** Select **Reset** to load the defaults. Before changing anything, predict whether AGC will change the lowest frequency, the final frequency, or both. Compare the solid and dashed lines in **Full response**, then toggle **Secondary control (AGC)** to see what changes in the power plot.

{% include frequency-regulation-lab.html %}

### Read the two plots

**Frequency: read the slope, the dip, and the end.** With the default settings, frequency initially falls at **0.536 Hz/s**. Both curves reach the same lowest point, or **nadir**, near **59.75 Hz**, because AGC has not started yet. After 12 seconds the curves separate: with AGC, frequency returns toward **60 Hz**; without it, frequency settles near **59.86 Hz**.

**Change in power.** Select **First 10 s** to see **Battery virtual inertia** rise during the initial drop. It can briefly go negative as frequency rebounds. **Battery droop** responds to how far frequency has fallen, so it can still supply power after the curve flattens below 60 Hz. In **Full response**, compare **Generator secondary** and **Battery secondary** as AGC takes over. The plot shows changes in power from the starting point.

<aside class="fr-balance-note" aria-label="Default case without AGC">
  <strong>Why does 59.86 Hz count as a balance?</strong>
  <div class="fr-balance-values">
    <span><b>47.4 MW</b> extra generation</span>
    <span aria-hidden="true">+</span>
    <span><b>2.6 MW</b> less demand</span>
    <span aria-hidden="true">=</span>
    <span><b>50 MW</b> load increase</span>
  </div>
  <div>At the lower frequency, some equipment draws less power. That <strong>load relief</strong> covers the part that droop does not.</div>
</aside>

## Change one setting at a time

Reset before each experiment so that your comparisons start from the same case.

1. **Physical inertia and the initial slope.** Select **First 10 s** and lower **Physical inertia** from **4 s to 2 s**. What happens to **Initial drop rate**?
2. **Virtual inertia and the nadir.** Select **First 10 s** and check **Virtual inertia on vs. off**. Compare where the two curves dip, then look at **Battery virtual inertia** in the power plot.
3. **Droop and the final frequency.** Turn off AGC and lower **Inverter droop** from **5% to 2%**. Does **Settling frequency without AGC** move closer to 60 Hz?
4. **Participation and the power limit.** Leave AGC on and raise **IBR participation** from **0.30 to 1.00**. Check the peak battery response and the frequency at 160 s. Then lower the load increase from **50 MW to 20 MW** and compare again.

<details>
<summary>Check your predictions</summary>
<ol>
  <li><strong>Physical inertia:</strong> Halving it doubles the initial drop rate, from about 0.54 to 1.07 Hz/s.</li>
  <li><strong>Virtual inertia:</strong> The initial slope is the same in both cases, but without virtual inertia the nadir is about 59.71 Hz instead of 59.75 Hz. The battery control needs time to respond.</li>
  <li><strong>Droop:</strong> A lower percentage means a stronger response to the same frequency error. The primary-only settling frequency rises from about 59.86 to 59.90 Hz.</li>
  <li><strong>Participation:</strong> With the full secondary request assigned to the battery, it hits 35 MW after the 50 MW load step. Frequency is still about 59.94 Hz at 160 s. With a 20 MW step, the battery has room to respond and frequency returns close to 60 Hz.</li>
</ol>
</details>

For a contrast, select **Spinning inertia only**. The generator's stored energy still slows the first drop and the model still includes load relief, but the governor, battery, and AGC do not add power.

<details>
<summary>Model parameters and assumptions</summary>
<p>The lab solves a single-area power balance. Write <i>x</i> = <i>f</i> &minus; 60 in Hz. The physical coefficient is <i>M</i> = 2<i>H</i><sub>sg</sub><i>S</i><sub>sg</sub>/60 in MW&middot;s/Hz; <i>D</i> is 18 MW/Hz. The plotted kinetic energy release is <span>&minus;<i>M</i> d<i>x</i>/d<i>t</i></span>, not a separate governor command. It can turn negative as the rotor regains energy.</p>
<p>For each resource, the droop command is <span>&minus;<i>K x</i></span>, with <i>K</i> = <i>S</i>/(60<i>R</i>), where <i>R</i> is a fraction (5% = 0.05) and <i>S</i> is the resource's rating on its active-power base. The battery adds <span>&minus;(2<i>H</i><sub>v</sub><i>S</i><sub>IBR</sub>/60)</span> times the filtered RoCoF to its droop command. The total battery command is clipped at &plusmn;35 MW. The RoCoF filter has a 0.25 s time constant, the inverter a 0.18 s lag, and the synchronous power paths a 2.5 s lag.</p>
<p>The single-area ACE uses a bias <i>B</i> of 5 MW per 0.1 Hz. The default proportional gain is 0.50, the integral gain is 0.30 s<sup>&minus;1</sup>, and the generator and IBR shares are 70% and 30%. The fixed 12 s activation delay is for illustration. The lab retains a single generator power lag and one battery with filtered virtual inertia rather than the paper's full governor, turbine, grid-forming, and grid-following dynamics. When the combined battery primary request reaches the limit, the plot scales its droop and virtual inertia contributions proportionally. The battery's secondary contribution is the difference between its total limited response and its limited primary response, so the three battery traces add up to its total change in power. There is no automatic reassignment of unmet commands or integrator anti-windup. The primary-only equilibrium includes the inverter limit; the nadir is estimated from samples spaced 0.05 s apart.</p>
<p>This teaching model assumes a common grid frequency. It does not model network modes, governor deadbands, synchronous reserve limits, battery state of charge, protection, or inverter current and voltage dynamics. It is not intended for selecting settings for real equipment.</p>
</details>

For background, see the National Laboratory of the Rockies guide [*Inertia and the Power Grid: A Guide Without the Spin*](https://research-hub.nlr.gov/en/publications/inertia-and-the-power-grid-a-guide-without-the-spin/) and NERC's [*Balancing and Frequency Control* reference](https://www.nerc.com/comm/RSTC_Reliability_Guidelines/Reference_Document_NERC_Balancing_and_Frequency_Control.pdf). For a primary-only comparison, see my earlier post on [how inertia and droop shape grid frequency]({{ '/blogs/frequency-response-inertia-droop/' | relative_url }}).

</div>

<script type="module" src="{{ '/assets/js/frequency-regulation-lab.mjs' | relative_url }}?v={{ frequency_asset_version }}"></script>
