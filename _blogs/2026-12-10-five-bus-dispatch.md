---
title: "Why Does the Same Megawatt Cost More at Another Bus?"
layout: single
author_profile: false
share: true
collection: blogs
permalink: /blogs/pjm-five-bus-economic-dispatch/
date: 2026-12-10
excerpt: "Run economic dispatch on the published PJM five-bus test case. Change bids, loads, and line limits to see why local electricity prices separate."
---

In this five-bus grid, serving one additional megawatt-hour at Bus E costs **$10**. At Bus D it costs **$35**, even though a line directly connects the two buses. The line already carries 240 MW from E to D, so the cheapest generator cannot supply that next megawatt without violating a limit.

The interactive case below uses the **modified PJM five-bus system** from my [2019 IEEE Transactions on Power Systems paper on uncertainty components in LMPs](https://doi.org/10.1109/TPWRS.2018.2881131). It isolates the conventional, deterministic dispatch so we can see what the network alone does to the price.

<link rel="stylesheet" href="{{ '/assets/css/five-bus-dispatch.css' | relative_url }}">
{% include five-bus-dispatch.html %}
<script type="module" src="{{ '/assets/js/five-bus-dispatch/lab.mjs' | relative_url }}"></script>

## Try three comparisons

1. **Relax the line limits.** The base case costs **$10,535.14/h**, compared with **$8,140/h** for economic dispatch without the network. Remove the limits while keeping the same lines in service, and all five prices become **$15/MWh**. The network still carries power; it just no longer forces a different dispatch.
2. **Add 1 MW at Bus D.** Reset to the paper case, change D's load from 450 to 451 MW, and run dispatch. The objective increases by **$35/h**. In this case, the added demand is supplied by the local Sundance generator. Try the same at Bus B: there the change involves a different mix of generators.
3. **Open D&ndash;E or add an A&ndash;C tie.** Compare the line flows before and after, not just the total cost. Power redistributes across the remaining paths. In this particular lossless model, opening D&ndash;E shifts the binding constraint to A&ndash;D. That result is not a recommendation to open a real line; reliability, voltage, and contingency constraints are outside this model.

The paper case has 450 MW of demand at each of B, C, and D, and none at A or E. Wind forecasts of 300 MW each at B and C appear as **W1** and **W2**, fixed at their forecasts by setting Pmin equal to Pmax. **G1 and G2** are at Park City (A), **G3** at Solitude (C), **G4** at Sundance (D), and **G5** at Brighton (E). The editor lets you change the bus, bounds, and bid for each unit. Leave a line's limit blank to omit its flow constraint; unchecking *In service* removes the branch from the electrical network. The proposed A&ndash;C tie is an experiment, not part of the published case.

## The optimization behind the page

**Economic dispatch (ED)** minimizes the hourly bid cost, &sum;<sub>g</sub> c<sub>g</sub>P<sub>g</sub>, subject to total generation meeting total demand and each generator staying between Pmin and Pmax. It treats the grid as one bus. With fixed wind serving 600 MW, the cheapest 750 MW of thermal generation meets the rest of the base load in this benchmark.

**Network-constrained dispatch (DC optimal power flow)** uses the same objective and generator bounds, with three additions:

- **Balance each bus.** Generation minus net outward flow equals that bus's load, in MW.
- **Enforce the flow law.** On line *i* to *j*, F<sub>ij</sub> = (100 / X<sub>ij</sub>)(&theta;<sub>i</sub> &minus; &theta;<sub>j</sub>) MW. Reactance is in per unit on a 100 MVA base, and angles are in radians in the model. One angle in each connected island is fixed to zero.
- **Enforce bidirectional limits.** Where a rating is given, the magnitude of the flow must stay within it. A negative flow in the table goes from the *To* bus toward the *From* bus.

Because the bids, balances, and constraints are linear, the two dispatches are linear programs. The **locational marginal price (LMP)** is the dual value of each bus's balance equation. It tells us how the optimized cost changes for a small increment of load there, as long as the same constraints remain active. At a kink there can be multiple valid dual prices; the solver reports one, and a finite load change can move the system to a different set of active constraints. A bus with no generation and no connection has no price.

```javascript
const { networkLP, edLP } = prepareDispatch(caseData);
const network = highs.solve(networkLP, { solver: 'simplex' });
const copperPlate = highs.solve(edLP, { solver: 'simplex' });
// The RHS of each balance row is that bus's load in MW.
const priceAtD = network.Rows.find(row => row.Name === 'balance_4').Dual;
```

The [optimization source]({{ '/assets/js/five-bus-dispatch/model.mjs' | relative_url }}) builds both models, checks input feasibility, and extracts dispatch, flows, and prices from the solution. **Download LP model** gives you the network model for your current solved case. Both optimizations run on your device with [HiGHS compiled to WebAssembly](https://github.com/lovasoa/highs-js/tree/v1.8.0); the lab does not send your inputs to a server.

**Case notes.** Figure 2 and Table II of the [accepted manuscript](https://www.osti.gov/pages/servlets/purl/1492512#page=6) give the topology, thermal maxima and bids, 400 MW A&ndash;D and 240 MW D&ndash;E limits, and the load and wind forecasts. Branch reactances and the 100 MVA base come from the [Li and Bo benchmark as documented in MATPOWER](https://matpower.org/docs/ref/matpower6.0/case5.html). Thermal minima are set to zero; the fixed wind forecasts have zero modeled bid cost. This exercise omits forecast errors, chance constraints, losses, voltage magnitudes, reactive power, reserves, ramping, and commitment. It computes ordinary LMPs, not the paper's uncertainty-adjusted prices. For the underlying network model, see [MATPOWER's standard DC OPF formulation](https://matpower.app/manual/matpower/StandardDCOPF.html).
