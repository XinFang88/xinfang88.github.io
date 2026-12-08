---
title: "How Inertia and Droop Shape Grid Frequency"
layout: single
author_profile: true
share: true
collection: blogs
permalink: /blogs/frequency-response-inertia-droop/
date: 2026-12-07
excerpt: "One 50 MW load step, four frequency responses. Two animations show how inertia changes the initial drop and droop changes where frequency settles."
social_image: /assets/images/blog/frequency-response-four-curves.jpg
---

A 60 Hz grid is in balance. Then demand jumps by **50 MW**. Before generators and other resources can increase their output, that extra power has to come from somewhere. The grid draws on stored kinetic energy, rotating machines slow down, and frequency falls.

How fast does frequency fall? How low does it go? Where does it settle? The two animations use the same load increase to show why those three questions have different answers.

## One load step, four frequency curves

<figure class="blog-figure blog-figure--video">
  <video controls playsinline preload="metadata" width="1920" height="1080"
    poster="{{ '/assets/images/blog/frequency-response-four-curves.jpg' | relative_url }}"
    aria-label="Animation of four frequency curves after the same 50 megawatt load increase"
    aria-describedby="frequency-curves-caption">
    <source src="{{ '/assets/videos/blog/frequency-response-four-curves.mp4' | relative_url }}" type="video/mp4">
  </video>
  <figcaption id="frequency-curves-caption">Four frequency curves on the same axes. Compare the slope at 0 s, the circled low points, and the two final levels. <a href="{{ '/assets/videos/blog/frequency-response-four-curves.mp4' | relative_url }}">Open the full-size frequency animation</a>.</figcaption>
</figure>

The load increases at **0 seconds** in every case. Solid lines show **high inertia** (inertia constant *H* = 6 s); dashed lines show **low inertia** (*H* = 2 s). Blue means **stronger droop response** (2.5% droop, gain 40); orange means **weaker droop response** (5% droop, gain 20). The open circles mark the **nadir**, the lowest frequency each case reaches.

<table class="blog-frequency-table">
  <caption>Results from the four simulated cases</caption>
  <thead>
    <tr><th scope="col">Inertia / droop gain</th><th scope="col">Initial slope (Hz/s)</th><th scope="col">Nadir (Hz)</th><th scope="col">Settled (Hz)</th></tr>
  </thead>
  <tbody>
    <tr><th scope="row">High / high</th><td>&minus;0.25</td><td>59.857</td><td>59.927</td></tr>
    <tr><th scope="row">High / low</th><td>&minus;0.25</td><td>59.788</td><td>59.857</td></tr>
    <tr><th scope="row">Low / high</th><td>&minus;0.75</td><td>59.772</td><td>59.927</td></tr>
    <tr><th scope="row">Low / low</th><td>&minus;0.75</td><td>59.676</td><td>59.857</td></tr>
  </tbody>
</table>

## What inertia changes: the first instant

Compare the **solid and dashed lines of the same color**. For the same sudden power shortfall, the grid with more stored kinetic energy slows down more gradually. Reducing *H* from 6 s to 2 s makes the initial rate of change of frequency, or **RoCoF**, three times as steep: from &minus;0.25 to &minus;0.75 Hz/s. The lower-inertia case also reaches a deeper nadir at either droop setting in this example.

Now look at the end of the animation. The solid and dashed lines of each color meet at the same frequency. Inertia buys time for other resources to respond; it does not supply power indefinitely.

## What droop changes: the low point and the settling frequency

Compare **blue and orange lines with the same line style**. Droop is the rule that tells a resource how much to change its power output for a given frequency deviation. Its gain is the inverse of the droop setting, *1/R*, so **2.5% droop is a stronger response than 5% droop**. In the model, it calls for twice the power change at the same frequency deviation.

The initial slopes match when inertia is the same because frequency has not yet moved at the instant the load changes, and droop power takes time to build. But the stronger response improves the nadir and cuts the settled frequency error from **0.143 Hz to 0.073 Hz**, at either inertia level. This is still primary control: the curves settle below 60 Hz. Bringing the grid back to its scheduled frequency takes secondary control, such as automatic generation control.

Notice the trade-off: low inertia with strong droop settles closer to 60 Hz than high inertia with weak droop, but dips slightly lower along the way (59.772 Hz versus 59.788 Hz). Looking only at the final frequency would miss that.

## Where does the extra power come from?

The second animation separates **frequency** (solid blue), **inertial power** (dashed orange), and **droop power** (dotted green) for each case. Watch how the two power contributions change roles after the step.

<figure class="blog-figure blog-figure--video">
  <video controls playsinline preload="metadata" width="1920" height="1080"
    poster="{{ '/assets/images/blog/frequency-response-four-cases.jpg' | relative_url }}"
    aria-label="Four-panel animation comparing frequency, inertial power, and droop power"
    aria-describedby="frequency-cases-caption">
    <source src="{{ '/assets/videos/blog/frequency-response-four-cases.mp4' | relative_url }}" type="video/mp4">
  </video>
  <figcaption id="frequency-cases-caption">The top row uses high inertia and the bottom row uses low inertia. The left column uses stronger droop gain; the right column uses weaker gain. <a href="{{ '/assets/videos/blog/frequency-response-four-cases.mp4' | relative_url }}">Open the full-size power response animation</a>.</figcaption>
</figure>

- **Immediately after the step:** The inertial contribution rises first. It supplies power while frequency is falling. The orange trace can briefly go negative during the rebound, when accelerating machines take back kinetic energy.
- **Over the next few seconds:** Droop power builds as resources respond to the frequency deviation. The nadir occurs when the net power imbalance first reaches zero and frequency stops falling.
- **After the transient:** Inertial power returns to zero because frequency is no longer changing. Droop power remains, but twice the gain does not mean twice the settled power: the stronger response settles at a smaller frequency error.

**Why doesn't droop reach 50 MW?** The full 50 MW must be balanced, but it does not all have to come from generation. The plotted numbers are consistent with *load damping*: some electrical demand decreases as frequency falls. With stronger droop, **48.8 MW from droop + about 1.2 MW of load relief** balances the step. With weaker droop, the lower settled frequency means more load relief: **47.6 MW from droop + about 2.4 MW of load relief**. With frequency-independent demand and no other sustained response, both droop settings would have to supply the full 50 MW, but they would still settle at different frequencies.

**What to look for in a real event:** Read the initial slope, the nadir, and the settling frequency separately. They tell you how quickly the problem developed, how close the system came to a frequency limit, and how much error remained after primary control. These four simulations hold other settings fixed; on a real grid, response speed, available headroom, deadbands, and how demand changes with frequency also matter.

For more background, see [*Inertia and the Power Grid: A Guide Without the Spin*](https://research-hub.nlr.gov/en/publications/inertia-and-the-power-grid-a-guide-without-the-spin/) and [NERC's *Primary Frequency Control* guideline](https://www.nerc.com/globalassets/who-we-are/standing-committees/rstc/rs/primary_frequency_control_reliability_guideline_v_4.0_clean_v3---dr.pdf#page=8).
