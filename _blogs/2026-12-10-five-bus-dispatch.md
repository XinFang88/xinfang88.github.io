---
title: "Why Does the Same Megawatt Cost More at Another Bus?"
layout: single
author_profile: false
share: true
collection: blogs
permalink: /blogs/pjm-five-bus-economic-dispatch/
date: 2026-12-10
excerpt: "Start with two buses, then solve the PJM five-bus case yourself. See how a full power line can make the next unit of electricity cost more at one location."
---

Imagine two towns connected by a power line. One town has a cheap generator, but the line is already carrying as much power as it can. When the other town needs more electricity, it may have to turn up a more expensive local generator. That's how the next unit of electricity can have a different price at two places on the same grid.

{% assign dispatch_asset_version = site.time | date: '%s' %}
<link rel="stylesheet" href="{{ '/assets/css/five-bus-dispatch.css' | relative_url }}?v={{ dispatch_asset_version }}">
<nav class="dispatch-section-nav" aria-label="Blog sections">
  <a href="#two-bus-example">Two-bus example</a>
  <a href="#pjm-lab">PJM lab</a>
  <a href="#dispatch-experiments">Experiments</a>
  <a href="#dispatch-model">Model &amp; code</a>
</nav>

<section class="dispatch-reading-section" id="two-bus-example" markdown="1">

## Start with two buses

A **bus** is a connection point on the grid, where a generator, a customer load, or a transmission line can connect. A **load** is the power customers are using. We measure power in **megawatts (MW)** and energy in **megawatt-hours (MWh)**: using 1 MW for one hour uses 1 MWh.

Suppose Bus B needs **40 MW** for an hour. A generator at Bus A offers power at **$10/MWh**. Another generator at B offers it at **$35/MWh**. Both generators can supply the full load, but the line connecting them can carry only **30 MW**.

**Economic dispatch (ED)** means deciding how much each generator should produce to meet demand at the lowest cost. The **locational marginal price (LMP)** is the cost of supplying a little more electricity at a particular bus. It's the price of the *next* unit, not an average of all the units already supplied.

{% include two-bus-dispatch.html %}

### Check the starting case

- **Ignore the line limit:** buy all 40 MW from A. The hour costs **$400**.
- **Respect the line limit:** buy 30 MW from A and the remaining 10 MW from B. The hour costs **$650**.

Now ask: **What would one more MWh cost at B?** The line from A is full, so B's own generator must supply it for **$35**. One more MWh used at A costs **$10**, because A's generator can serve it locally.

**Try it:** Keep the load at 40 MW and raise the line limit to 40 MW, then to 41 MW. Watch when G2 stops generating and when the price at B falls. At exactly 40 MW, the line can serve the current load, but it has no room for an increase. At that boundary, the example reports the price for adding demand.

In the plots, the **line limit** is the load where the cost curve bends and Bus B's price jumps. Beyond that point, each extra MW at B comes from the $35/MWh generator instead of the $10/MWh one.

<p><a href="#pjm-lab" data-dispatch-section-link>Continue to the PJM lab &rarr;</a></p>

</section>

<section class="dispatch-reading-section" id="pjm-lab" markdown="1">

## Read the five-bus diagram

The lab starts with the **modified PJM five-bus case** from my [2019 IEEE Transactions on Power Systems paper](https://doi.org/10.1109/TPWRS.2018.2881131). Start with the default solution before changing any numbers:

1. **Find the buses.** A through E are the five connection points. The sine-wave symbols mark thermal generators, the turbine symbols mark wind units, and the arrows on short connections mark loads. B, C, and D each use 450 MW. Wind supplies a fixed 300 MW at B and another 300 MW at C in the starting case.
2. **Follow the arrows.** The diagram shows each generator's output and the amount of power flowing on each line in MW. The line arrows show the direction. Find the **240 MW** flow from E to D, highlighted as *At flow limit*. The **Line flows** table shows **&minus;240 MW** because it lists D to E as the reference direction.
3. **Compare the prices.** The dollar values inside the buses are LMPs, in dollars per MWh. Start with **$10 at E** and **$35 at D**. In **Generator dispatch**, see how much the generator at D produces when the network limits are included.

{% include five-bus-dispatch.html %}

<details markdown="1" id="what-the-inputs-mean">
<summary>What the inputs mean</summary>

- **Generator output and bid.** The minimum and maximum outputs (Pmin and Pmax) tell the model how far each generator can turn down or up. A bid is the modeled cost per MWh. The wind units W1 and W2 start at fixed output because their minimum and maximum are both 300 MW.
- **Line settings.** **From** and **To** tell you which buses the line connects and how to read the sign of its flow. **Reactance (X)** helps determine how power splits between paths. The **flow limit** caps the size of the flow in either direction. Leaving it blank removes the cap; unchecking **In service** disconnects the line.

</details>

<p><a href="#dispatch-experiments" data-dispatch-section-link>Continue to the experiments &rarr;</a></p>

</section>

<section class="dispatch-reading-section" id="dispatch-experiments" markdown="1">

## Change one thing at a time

<p><a href="#dispatch-controls" data-dispatch-section-link>Open the lab controls</a> to try each experiment.</p>

### 1. What if the lines could carry more?

In **Scenario**, select **Relaxed line limits**. The wires stay connected, but the model stops enforcing their flow limits. Predict whether the five prices will move closer together before looking.

**What to look for:** The prices all become **$15/MWh**. The total cost falls from **$10,535.14** to **$8,140** for the hour. Without the limits, the model can meet the same demand with more low-cost generation.

### 2. Can you check the $35 price at D?

Select **Reset** to return to the starting case. Under **Bus loads**, change D from **450 MW** to **451 MW**, then select **Run dispatch**. Keep the other inputs unchanged.

**What to look for:** The cost for the hour rises from **$10,535.14** to **$10,570.14**. Bus D's local generator supplies the extra 1 MW. Since the case lasts one hour, the extra 1 MWh costs **$35**, which is the LMP you saw at D.

### 3. What happens when a line is disconnected?

Select **D&ndash;E line outage**. The dashed line is disconnected, not simply given a larger limit. Look for the line that is now marked *At limit*.

<details markdown="1">
<summary>Check your prediction</summary>

**A&ndash;D reaches its 400 MW limit.** When a line is disconnected, power takes other paths through the grid. A different line can become congested. This is a simplified model, not a recommendation to disconnect a line on a real grid.

</details>

</section>

<section class="dispatch-reading-section" id="dispatch-model" markdown="1">

## Model, code, and sources

**Plain economic dispatch** minimizes hourly bid cost, &sum;<sub>g</sub> c<sub>g</sub>P<sub>g</sub>. Total generation must meet total demand and each generator must stay between its minimum and maximum. It ignores the network.

**DC optimal power flow** adds the network to the same optimization. Generation minus net outward flow must equal the load at *each* bus. On line *i* to *j*, F<sub>ij</sub> = (100 / X<sub>ij</sub>)(&theta;<sub>i</sub> &minus; &theta;<sub>j</sub>) MW, with reactance in per unit on a 100 MVA base and angles in radians. Where a flow limit is given, the magnitude of the flow must stay within it. One bus angle in each connected part of the network is fixed to zero as a reference.

The two dispatches are **linear programs**. The LMP is the **dual value** of a bus's balance equation: it measures how the optimized cost changes for a small change in that bus's load. At the point where a different constraint becomes binding, the rate of change can switch and more than one dual price may be valid. A bus with neither generation nor a connection has no price.

### Run the full PJM case in Python

The <a href="{{ '/assets/code/pjm_five_bus_dispatch.py' | relative_url }}" download>complete Python program</a> includes every load, generator bid and output bound, line reactance, and line limit. It sets up both optimizations from scratch: first the generator outputs for ED, then generator outputs, bus angles, and line flows for DC OPF. It prints the two dispatches, the line flows, and the five bus prices. No separate data file is needed.

```bash
python3 -m pip install numpy scipy
python3 pjm_five_bus_dispatch.py
```

**Check your run:** The starting case should give an ED cost of **$8,140.00/h** and a network cost of **$10,535.14/h**. The LMPs at A through E should be **$15.83, $23.68, $26.70, $35.00, and $10.00/MWh**, respectively. Try changing Bus D from 450 to 451 MW in `LOAD_MW` to check its $35 price. The program uses [SciPy's HiGHS interface](https://docs.scipy.org/doc/scipy/reference/optimize.linprog-highs.html) to read the bus prices from the balance equations.

<details markdown="1">
<summary>Show the complete Python program</summary>

```python
{% include pjm-five-bus-dispatch.py %}
```

</details>

The interactive lab still runs on your device with [HiGHS compiled to WebAssembly](https://github.com/lovasoa/highs-js/tree/v1.8.0). Its [JavaScript optimization source]({{ '/assets/js/five-bus-dispatch/model.mjs' | relative_url }}) builds the same models for your chosen inputs. In the lab, **Download LP model** gives you the network model for the current solved case.

**Case notes.** Figure 2 and Table II of the [accepted manuscript](https://www.osti.gov/pages/servlets/purl/1492512#page=6) give the network, generator bids and maxima, line limits, and load and wind forecasts. The reactances and system base come from the [Li and Bo benchmark as documented in MATPOWER](https://matpower.org/docs/ref/matpower6.0/case5.html). Thermal minima are set to zero and the fixed wind output has zero modeled bid cost. The A&ndash;C tie is an added experiment. The lab uses [lossless DC optimal power flow](https://matpower.app/manual/matpower/StandardDCOPF.html) and computes ordinary LMPs, not the paper's uncertainty-adjusted prices. It does not model voltage magnitudes, reactive power, forecast errors, reserves, or generator start-up and ramping.

</section>

<script type="module" src="{{ '/assets/js/five-bus-dispatch/reading-sections.mjs' | relative_url }}?v={{ dispatch_asset_version }}"></script>
<script type="module" src="{{ '/assets/js/five-bus-dispatch/two-bus-lab.mjs' | relative_url }}?v={{ dispatch_asset_version }}"></script>
<script type="module" src="{{ '/assets/js/five-bus-dispatch/lab.mjs' | relative_url }}?v={{ dispatch_asset_version }}"></script>
