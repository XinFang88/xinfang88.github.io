---
title: "From the First Frequency Dip to 60 Hz Again"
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

Suppose a small grid is supplying **100 megawatts (MW)** of power. Then demand jumps to **105 MW**, but the generators have not had time to increase their output. Where do the missing **5 MW** come from?

For a brief moment, the grid draws on energy stored in spinning generator rotors. As they give up energy, they slow down, and grid frequency falls.

**Frequency** tells us how often the alternating voltage repeats. At **60 hertz (Hz)**, it repeats 60 times per second. A falling frequency is a sign that the grid needs more power. But **a steady frequency and a frequency of 60 Hz are not the same thing**: the grid can find a new balance and still be below its target.

[Jump to the interactive lab](#frequency-lab)

## Control blocks used in the simulator

Start at the lower right with **frequency deviation** (&Delta;<i>f</i>), the difference between the measured frequency and 60 Hz. Follow the dashed line back to the controllers. The generator uses droop and secondary control; the battery adds its droop and virtual inertia commands, then limits its power. The **&Sigma; power balance** block adds the delivered power and subtracts the extra demand.

<figure class="fr-control-figure">
  <img src="{{ '/assets/images/blog/frequency-control-blocks.svg' | relative_url }}" width="360" height="764"
    alt="Control block diagram: frequency feeds the generator governor, AGC, and the battery's droop and virtual inertia. Their delivered power minus the load increase drives the grid's frequency response.">
  <figcaption>Physical inertia is in the grid block (<i>M</i>), while virtual inertia is in the battery controller (<i>M</i><sub>v</sub>). <i>D</i> represents load relief, and <i>s</i> in the equations is the Laplace variable. Automatic generation control (AGC) starts at 12 s when enabled. <a href="{{ '/assets/images/blog/frequency-control-blocks.svg' | relative_url }}">Open full-size diagram</a>.</figcaption>
</figure>

<section class="fr-basics" markdown="1">

## Basic equations behind the curves

Use **&Delta;<i>f</i> = <i>f</i> &minus; <i>f</i><sub>0</sub>**, where <i>f</i><sub>0</sub> is 60 Hz. For example, a frequency of 59.9 Hz means &Delta;<i>f</i> = &minus;0.1 Hz. All the power terms below are changes from the starting point.

### 1. Inertia: power imbalance sets the slope

<div class="fr-equation">
  <div><span>d(&Delta;<i>f</i>)/d<i>t</i> = <i>P</i><sub>net</sub> / <i>M</i>,</span> <span><i>M</i> = 2<i>H</i><sub>sg</sub><i>S</i><sub>sg</sub> / <i>f</i><sub>0</sub></span></div>
  <div><span><i>P</i><sub>net</sub> = <i>P</i><sub>gov</sub> + <i>P</i><sub>IBR</sub> + <i>P</i><sub>sec</sub></span> <span>&minus; &Delta;<i>P</i><sub>load</sub> &minus; <i>D</i>&Delta;<i>f</i></span></div>
</div>

<i>P</i><sub>net</sub> is the power left after adding the governor, inverter, and secondary responses and accounting for demand. The term &minus;<i>D</i>&Delta;<i>f</i> is load relief: it is positive when frequency falls and demand eases. <i>H</i><sub>sg</sub> is the generator's inertia constant in seconds, and <i>S</i><sub>sg</sub> is its rating on the model's active-power base.

**Try the numbers.** With <i>H</i><sub>sg</sub> = 4 s and <i>S</i><sub>sg</sub> = 700 MW, <i>M</i> = 2 &times; 4 &times; 700 / 60 = **93.3 MW&middot;s/Hz**. At the first instant after a 50 MW load increase, the shortage is still 50 MW. The initial slope is &minus;50 / 93.3 &asymp; **&minus;0.54 Hz/s**, matching the lab's initial drop rate.

### 2. Primary control: droop turns low frequency into a power request

<div class="fr-equation">
  <div><span>Droop request = &minus;<i>K</i>&Delta;<i>f</i>,</span> <span><i>K</i> = <i>S</i> / (<i>f</i><sub>0</sub><i>R</i>)</span></div>
  <div>Battery virtual inertia request = &minus;<i>M</i><sub>v</sub> &times; filtered RoCoF</div>
</div>

Here <i>S</i> is the resource rating and <i>R</i> is its droop setting as a fraction (5% = 0.05). A smaller <i>R</i> gives a larger gain <i>K</i>. The battery adds the two requests before applying its power limit. Its virtual inertia gain <i>M</i><sub>v</sub> sets how strongly it responds to the measured rate of change of frequency.

### 3. Secondary control: the power request grows while frequency is low

<div class="fr-equation">
  <div>d<i>P</i><sub>AGC, cmd</sub>/d<i>t</i> = &minus;<i>K</i><sub>i</sub>&Delta;<i>f</i></div>
</div>

<i>P</i><sub>AGC, cmd</sub> is the extra power AGC requests. When &Delta;<i>f</i> is negative, the request grows. At 60 Hz the rate becomes zero, but the request can stay above zero and keep covering the added load. That is why AGC can restore 60 Hz even after the droop contribution fades.

</section>

## Three responses to the same power shortage

### 1. Inertia slows the initial drop

A **synchronous generator** has a spinning rotor whose speed follows grid frequency. The stored energy in that rotor acts like a flywheel: it gives up some energy as it slows. For the same shortage, more spinning inertia means frequency starts falling more slowly. This buys time, but does not fill the power shortage indefinitely.

### 2. Primary control helps stop the drop

The generator's **governor** is a controller that tells the turbine to supply more power when frequency is low. Its **droop** setting determines how strongly it responds. For the same drop in frequency, **2% droop asks for more power than 5%**. Primary control can stop the decline, but if the extra power depends on frequency being low, the new balance will be below 60 Hz.

### 3. Secondary control brings frequency back to 60 Hz

**Automatic generation control (AGC)** is a form of secondary control. In this example, it gradually raises the generator's normal power target. That lets the generator keep supplying the extra power even as frequency returns to 60 Hz and the extra power from droop fades.

### Where does the battery fit?

An **inverter** is the electronic interface that connects the battery to the AC grid. That makes the battery an **inverter-based resource (IBR)**. It can be programmed to respond in two ways: **virtual inertia** asks for extra battery power when frequency is falling *fast*, and **droop** asks for extra power when frequency is *below target*. The battery power is real, but unlike the generator's spinning inertia, this response depends on measurements, controls, and available battery power.

## Frequency-regulation block diagram

<figure class="fr-block" aria-labelledby="fr-diagram-caption">
  <div class="fr-schematic">
    <div class="fr-node fr-node--signal">
      <strong>Frequency measurement</strong>
      <small>How far is frequency from 60 Hz, and how fast is it changing?</small>
    </div>
    <div class="fr-connector"><b aria-hidden="true">&darr;</b> Three paths respond to the measurements</div>
    <div class="fr-branches">
      <div class="fr-stage"><strong>Generator governor</strong><small>Low frequency &rarr; more turbine power</small></div>
      <div class="fr-stage"><strong>Battery inverter</strong><small>Low or falling frequency &rarr; more battery power, up to its limit</small></div>
      <div class="fr-stage"><strong>Secondary control</strong><small>Frequency stays low &rarr; raise the generator's power target</small></div>
    </div>
    <div class="fr-connector"><b aria-hidden="true">&darr;</b> Add their power contributions</div>
    <div class="fr-node">
      <strong>Power balance</strong>
      <small>Compare the power supplied with the power demanded</small>
    </div>
    <div class="fr-connector" aria-hidden="true"><b>&darr;</b></div>
    <div class="fr-node fr-node--plant">
      <strong>Grid frequency changes</strong>
      <small>A shortage pulls frequency down. Spinning inertia slows that change.</small>
    </div>
    <div class="fr-connector"><b aria-hidden="true">&uarr;</b> Measure the new frequency and repeat</div>
  </div>
  <figcaption id="fr-diagram-caption">The spinning generator responds physically as it slows down. The three control paths adjust power in response to what they measure.</figcaption>
</figure>

<h2 id="frequency-lab">Try a 50 MW load increase</h2>

This model has a **700 MW synchronous generator** and a **300 MW battery inverter**. The model limits the battery's contribution to **35 MW of extra power**.

**Start with one switch.** Leave the sliders at their starting values and look at the **Frequency** plot. The solid blue line shows the current settings. The dashed comparison uses the same settings with AGC off, so the two lines overlap until AGC starts at 12 seconds.

1. Find the circle at the lowest point, about **59.75 Hz**. Engineers call this the **nadir**. With AGC on, the line eventually climbs back near **60 Hz**.
2. Uncheck **Secondary control (AGC)**. The low point is the same, but now the line ends near **59.86 Hz**. The system has stopped falling without getting all the way back to 60 Hz.
3. Turn AGC back on. On the **Change in power** plot, watch **Secondary response** take over while the extra power from **Generator droop** falls. Those lines show *extra* power relative to the starting point, not the resources' total output.

**Why can the grid balance below 60 Hz?** With AGC off and the default settings, the generator and battery supply about **47.4 MW** of extra power. Some equipment also draws about **2.6 MW less** at the lower frequency. Together they cover the **50 MW** increase. That drop in demand is called **load relief**.

{% include frequency-regulation-lab.html %}

Under **Compare frequency curves**, select **Virtual inertia on vs. off** and **First 10 s** to see what the battery changes during the dip. Select **Spinning inertia only** to see what happens when the governor, battery, and AGC do not add power. The model still includes load relief in that comparison. The readouts and power plot always show the current settings, not the comparison cases.

## Change one setting at a time

- **How fast does frequency fall?** Select **First 10 s** and lower **Physical inertia** from **4 s to 2 s**. The initial drop nearly doubles, from about **0.54 to 1.07 Hz per second**. Engineers call that initial slope the **rate of change of frequency (RoCoF)**.
- **How much can the battery help?** Select **Reset**, then change **Virtual inertia** from **3 s to 0 s**. The battery still provides droop, but it no longer gives an extra boost based on how fast frequency falls. The low point is deeper, even though the initial drop rate is the same in this model.
- **Where does frequency settle?** Select **Reset**, turn off AGC, and change **Inverter droop** from **5% to 2%**. Compare **Settling frequency without AGC**. With stronger droop, the battery needs a smaller frequency drop to help cover the shortage. If the battery reaches its 35 MW limit, it cannot deliver more just because the controller asks for it.

<details>
<summary>Model equations and assumptions</summary>
<p>The lab solves a single-area power balance. Write <i>x</i> = <i>f</i> &minus; 60 in Hz. The swing equation is <strong><i>M</i> d<i>x</i>/d<i>t</i> = <i>P</i><sub>gov</sub> + <i>P</i><sub>IBR</sub> + <i>P</i><sub>sec</sub> &minus; &Delta;<i>P</i><sub>load</sub> &minus; <i>D x</i></strong>. The physical coefficient is <i>M</i> = 2<i>H</i><sub>sg</sub><i>S</i><sub>sg</sub>/60 in MW&middot;s/Hz; <i>D</i> is 18 MW/Hz. The plotted kinetic energy release is <span>&minus;<i>M</i> d<i>x</i>/d<i>t</i></span>, not a separate governor command. It can turn negative as the rotor regains energy.</p>
<p>For each resource, the droop command is <span>&minus;<i>K x</i></span>, with <i>K</i> = <i>S</i>/(60<i>R</i>), where <i>R</i> is a fraction (5% = 0.05) and <i>S</i> is the resource's rating on its active-power base. The battery adds <span>&minus;(2<i>H</i><sub>v</sub><i>S</i><sub>IBR</sub>/60)</span> times the filtered RoCoF to its droop command. The total battery command is clipped at &plusmn;35 MW. The RoCoF filter has a 0.25 s time constant, the inverter a 0.18 s lag, and the synchronous power paths a 2.5 s lag.</p>
<p>Secondary control integrates the negative frequency error with a gain of 15 MW/(Hz&middot;s) after 12 s and acts only on the synchronous setpoint. That short, fixed delay is for illustration; actual balancing and recovery times vary. The primary-only equilibrium is calculated with both droop controls and load damping, including the inverter limit. The nadir is estimated from samples spaced 0.05 s apart.</p>
<p>This teaching model assumes a common grid frequency. It does not model network modes, governor deadbands, synchronous reserve limits, battery state of charge, protection, or inverter current and voltage dynamics. It is not intended for selecting settings for real equipment.</p>
</details>

For background, see the National Laboratory of the Rockies guide [*Inertia and the Power Grid: A Guide Without the Spin*](https://research-hub.nlr.gov/en/publications/inertia-and-the-power-grid-a-guide-without-the-spin/) and NERC's [*Balancing and Frequency Control* reference](https://www.nerc.com/comm/RSTC_Reliability_Guidelines/Reference_Document_NERC_Balancing_and_Frequency_Control.pdf). For a primary-only comparison, see my earlier post on [how inertia and droop shape grid frequency]({{ '/blogs/frequency-response-inertia-droop/' | relative_url }}).

<script type="module" src="{{ '/assets/js/frequency-regulation-lab.mjs' | relative_url }}?v={{ frequency_asset_version }}"></script>
