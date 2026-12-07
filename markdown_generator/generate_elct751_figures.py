#!/usr/bin/env python3
"""Regenerate the public ELCT 751 figures from the lesson and example values."""

from argparse import ArgumentParser
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, FancyBboxPatch
import numpy as np


GARNET, TEAL, BLUE = "#73000a", "#00736a", "#2d5578"
INK, MUTED, LINE = "#222429", "#535a60", "#d7dee2"
PAPER, PALE_BLUE, PALE_RED = "#f7f8f9", "#eff5f8", "#f8eded"
OUT = Path(__file__).resolve().parents[1] / "assets" / "images" / "elct751"
GENERATION_DATA = OUT.parents[1] / "data" / "elct751" / "us-generation-1949-2024.csv"


def canvas():
    return plt.subplots(figsize=(8.8, 4.8), layout="constrained")


def plot(xlabel, ylabel):
    fig, ax = canvas()
    ax.set(xlabel=xlabel, ylabel=ylabel)
    ax.grid(color=LINE, linewidth=0.85)
    ax.set_axisbelow(True)
    for spine in ("top", "right"):
        ax.spines[spine].set_visible(False)
    return fig, ax


def diagram(xlim=(0, 10), ylim=(0, 5)):
    fig, ax = canvas()
    ax.set(xlim=xlim, ylim=ylim)
    ax.set_axis_off()
    return fig, ax


def arrow(ax, start, end, color=GARNET, style="-|>", **kwargs):
    ax.annotate("", end, start, arrowprops={
        "arrowstyle": style, "color": color, "lw": 2.5,
        "mutation_scale": 16, "shrinkA": 0, "shrinkB": 0, **kwargs,
    })


def label(ax, x, y, text, **kwargs):
    return ax.text(x, y, text, ha="center", va="center", **kwargs)


def box(ax, x, y, width, height, text, fill=PAPER, *, fontsize=None):
    patch = ax.add_patch(FancyBboxPatch(
        (x, y), width, height, boxstyle="round,pad=0.03,rounding_size=0.08",
        facecolor=fill, edgecolor=LINE, linewidth=1.4,
    ))
    caption = label(ax, x + width / 2, y + height / 2, text, weight="semibold", fontsize=fontsize)
    caption._elct_box = patch


def pumped_storage():
    fig, ax = diagram()
    box(ax, 3.45, 4.04, 3.1, 0.65, "Upper reservoir", PALE_BLUE)
    box(ax, 3.45, 0.24, 3.1, 0.65, "Lower reservoir", PALE_BLUE)
    box(ax, 3.75, 2.12, 2.5, 0.74, "Pump / turbine")
    arrow(ax, (2.16, 1.04), (2.16, 3.9), TEAL)
    arrow(ax, (7.84, 3.9), (7.84, 1.04), GARNET)
    label(ax, 1.18, 2.52, "Pumping", color=TEAL, weight="semibold")
    label(ax, 8.91, 2.52, "Generating", color=GARNET, weight="semibold")
    label(ax, 5, 1.68, "Grid power in or out")
    for y in (4.34, 0.56):
        ax.plot([2.16, 3.45], [y, y], color=LINE, lw=2)
        ax.plot([6.55, 7.84], [y, y], color=LINE, lw=2)
    return fig


def phasor_axes(xlim, ylim):
    fig, ax = diagram(xlim, ylim)
    ax.set_aspect("equal", adjustable="box")
    ax.axhline(0, color=LINE, linewidth=1.4)
    ax.axvline(0, color=LINE, linewidth=1.4)
    return fig, ax


def parallel_branch_current():
    fig, ax = phasor_axes((-13, 24), (-33, 7))
    ir, il = 10, -100 / 3.77
    arrow(ax, (0, 0), (ir, 0), TEAL)
    arrow(ax, (0, 0), (0, il), BLUE)
    arrow(ax, (0, 0), (ir, il), GARNET)
    ax.plot([0, ir, ir], [il, il, 0], "--", color=LINE, lw=1.5)
    label(ax, ir, 3.1, "Resistor: 10 A", color=TEAL)
    label(ax, -6.3, -23, "Inductor:\n26.53 A", color=BLUE)
    label(ax, 16.6, -28.5, "Total: 28.35 A", color=GARNET)
    return fig


def transformer_ratio():
    fig, ax = diagram()
    box(ax, 0.36, 1.53, 2.6, 1.36, "High side\n472 V", PALE_RED)
    box(ax, 3.75, 1.53, 2.5, 1.36, "Ideal transformer\n4:1 turns ratio")
    box(ax, 7.04, 1.53, 2.6, 1.36, "Load side\n118 V", PALE_BLUE)
    arrow(ax, (2.96, 2.21), (3.75, 2.21))
    arrow(ax, (6.25, 2.21), (7.04, 2.21))
    label(ax, 5, 3.68, "Refer impedance from the load side", weight="semibold")
    label(ax, 5, 0.72, r"$Z_{\mathrm{high}} = 4^2 Z_{\mathrm{load}} = 14.85\angle 36.87^\circ\ \Omega$")
    return fig


def fault_current():
    fig, ax = plot("Time after fault (cycles)", "Instantaneous current (kA)")
    cycles = np.linspace(0, 3, 601)
    peak = np.sqrt(2) * 20 / np.hypot(0.8, 8)
    ac = -peak * np.cos(2 * np.pi * cycles)
    offset = peak * np.exp(-2 * np.pi * cycles * 0.8 / 8)
    ax.plot(cycles, ac + offset, color=GARNET, lw=2.8, label="Current with offset")
    ax.plot(cycles, ac, color=TEAL, lw=2, ls="--", label="AC component")
    ax.plot(cycles, offset, color=BLUE, lw=2, ls=":", label="Decaying offset")
    ax.set(xlim=(0, 3), xticks=[0, 0.5, 1, 1.5, 2, 2.5, 3], ylim=(-4.3, 7.6))
    ax.legend(loc="upper right", frameon=True, fontsize=13)
    return fig


def ac_source(ax, x, y, radius=.31):
    ax.add_patch(Circle((x, y), radius, facecolor="white", edgecolor=MUTED, linewidth=1.7, zorder=3))
    span = np.linspace(-.63, .63)
    ax.plot(x + radius * span, y + .26 * radius * np.sin(span * 4.7),
            color=MUTED, lw=1.7, zorder=4)


def rl_fault_circuit():
    fig, ax = diagram()
    top, bottom, left, right = 3.42, .92, 1.45, 8.62
    for a, b in [(left, 2.75), (4.00, 4.82), (6.10, right)]:
        ax.plot([a, b], [top, top], color=MUTED, lw=2)
    ax.plot([left, left, right, right], [top, bottom, bottom, 1.68], color=MUTED, lw=2)
    ax.plot([right, right], [top, 2.49], color=MUTED, lw=2)
    ac_source(ax, left, 2.16, .34)
    box(ax, 2.75, 3.03, 1.25, .78, r"$R = 0.8\ \Omega$", PALE_BLUE)
    box(ax, 4.82, 3.03, 1.28, .78, r"$X = 8\ \Omega$", PALE_BLUE)
    label(ax, .85, 2.70, "+")
    label(ax, .85, 1.61, "−")
    label(ax, 2.70, 2.16, "20 kV RMS")
    arrow(ax, (6.28, 3.89), (7.77, 3.89), GARNET)
    label(ax, 7.04, 4.27, r"$i(t)$", color=GARNET)
    ax.plot([right, right - .40], [1.68, 2.40], color=GARNET, lw=2)
    ax.scatter([right, right], [1.68, 2.49], s=42, facecolor="white", edgecolor=GARNET, zorder=4)
    label(ax, 6.99, 1.98, "Fault switch\ncloses at t = 0", color=GARNET)
    label(ax, 5, .45, "Single-phase equivalent", color=MUTED)
    return fig


def generator_fault_decay():
    fig, ax = plot("Time after fault (ms)", "Current (kA)")
    t = np.linspace(0, .25, 501)
    current_scale = 1.05 * 500 / (np.sqrt(3) * 20)
    ac = current_scale * ((1 / .15 - 1 / .24) * np.exp(-t / .035)
                          + (1 / .24 - 1 / 1.1) * np.exp(-t / 2) + 1 / 1.1)
    dc = np.sqrt(2) * current_scale / .15 * np.exp(-t / .20)
    total = np.hypot(ac, dc)
    for values, color, style, name in [
        (total, GARNET, "-", "Asymmetrical RMS estimate"),
        (dc, BLUE, "--", "Maximum DC offset"),
        (ac, TEAL, "-.", "Symmetrical AC RMS"),
    ]:
        ax.plot(1000 * t, values, color=color, ls=style, lw=2.5, label=name)
        ax.scatter([50], [np.interp(.05, t, values)], color=color, s=35, zorder=4)
    ax.axvline(50, color=MUTED, lw=1.4, ls=":")
    ax.annotate("50 ms: 132 kA estimate", (50, np.interp(.05, t, total)), (72, 151), color=GARNET,
                arrowprops={"arrowstyle": "->", "color": GARNET}, fontsize=13)
    ax.set(xlim=(0, 250), ylim=(25, 190), xticks=[0, 50, 100, 150, 200, 250])
    ax.legend(loc="upper right", fontsize=12)
    return fig


def generator_motor_fault_circuit():
    fig, ax = diagram()
    top, bottom, left, right = 3.32, .66, .60, 9.40
    for a, b in [(left, 1.05), (2.15, 2.93), (7.07, 7.85), (8.95, right)]:
        ax.plot([a, b], [top, top], color=MUTED, lw=2)
    ax.plot([left, left, right, right], [top, bottom, bottom, top], color=MUTED, lw=2)
    ac_source(ax, left, 1.95, .29)
    ac_source(ax, right, 1.95, .29)
    label(ax, 1.53, 1.95, "Generator", color=BLUE)
    label(ax, 8.63, 1.95, "Motor", color=BLUE)
    box(ax, 1.05, 2.98, 1.10, .68, r"$j0.15$", PALE_BLUE)
    box(ax, 7.85, 2.98, 1.10, .68, r"$j0.20$", PALE_BLUE)
    box(ax, 2.93, 2.88, 4.14, .88, "T1 + line + T2\n" + r"$j0.10 + j0.105 + j0.10$", PAPER)
    for bus, x in [(1, 2.56), (2, 7.44)]:
        ax.scatter([x], [top], s=62, color=INK, zorder=4)
        label(ax, x, 3.87, f"Bus {bus}", weight="semibold")
    ax.plot([2.56, 2.56, 3.13], [top, 1.94, 1.94], color=GARNET, lw=2)
    ax.plot([3.13, 3.13], [1.94, bottom], color=GARNET, lw=2)
    ax.scatter([3.13], [bottom], s=39, color=GARNET, zorder=4)
    label(ax, 4.21, 1.42, "Bolted fault\n at bus 1", color=GARNET)
    label(ax, 5, .31, "Reference return", color=MUTED)
    label(ax, 5, 4.47, "Series reactances in per unit", weight="semibold")
    return fig


def zbus_fault_voltages():
    fig, ax = plot("", "Voltage magnitude (p.u.)")
    zg, zm, line, pre = .15, .20, .305, 1.05
    v2_when_1 = pre * line / (line + zm)
    v1_when_2 = pre * line / (line + zg)
    cases = np.arange(3)
    for offset, values, color, name in [
        (-.19, [pre, 0, v1_when_2], BLUE, "Bus 1"),
        (.19, [pre, v2_when_1, 0], GARNET, "Bus 2"),
    ]:
        bars = ax.bar(cases + offset, values, width=.36, color=color, label=name)
        ax.bar_label(bars, labels=[f"{v:.3f}" if 0 < v < 1 else f"{v:g}" for v in values], padding=4)
    ax.set(xticks=cases, xticklabels=["Prefault", "Fault at bus 1", "Fault at bus 2"],
           ylim=(0, 1.36), yticks=[0, .25, .5, .75, 1, 1.25])
    ax.xaxis.grid(False)
    ax.legend(loc="upper center", ncols=2, fontsize=13)
    return fig


def breaker_fault_current_screen():
    fig, ax = plot("", "Symmetrical RMS current (kA)")
    x, fractions = np.arange(2), np.array([.8, .7])
    for offset, rating, color in [(-.24, 40, BLUE), (.24, 50, TEAL)]:
        bars = ax.bar(x + offset, rating * fractions, width=.37, color=color, label=f"{rating} kA screen")
        ax.bar_label(bars, fmt="%.0f", color=color, padding=4)
    study = [35, 32]
    ax.scatter(x, study, s=83, marker="D", color=GARNET, label="Study current", zorder=4)
    for station, value in zip(x, study):
        ax.text(station, value + 2.6, str(value), ha="center", color=GARNET)
    ax.set(xlim=(-.61, 1.61), ylim=(0, 52), xticks=x, xticklabels=["Three-phase fault", "Line-to-ground fault"])
    ax.xaxis.grid(False)
    ax.legend(loc="upper center", ncols=3, fontsize=11)
    return fig


def balanced_voltages():
    fig, ax = phasor_axes((-1.36, 1.48), (-1.29, 1.31))
    for phase, angle, color, xy in [
        ("A", 0, GARNET, (1.17, 0.18)),
        ("B", -120, TEAL, (-0.80, -0.96)),
        ("C", 120, BLUE, (-0.80, 0.96)),
    ]:
        vector = np.exp(1j * np.deg2rad(angle))
        arrow(ax, (0, 0), (vector.real, vector.imag), color)
        label(ax, *xy, f"{phase}: {angle:+d}" + r"$^\circ$", color=color)
    label(ax, 0.72, -1.05, "Magnitude: 277 V")
    return fig


def ground_fault_voltages():
    fig, ax = phasor_axes((-1.65, 1.57), (-1.29, 1.28))
    sequence_i = 1.05 / (1j * (0.25 + 0.13893 + 0.14562))
    v0 = -1j * 0.25 * sequence_i
    v1 = 1.05 - 1j * 0.13893 * sequence_i
    v2 = -1j * 0.14562 * sequence_i
    a = np.exp(2j * np.pi / 3)
    vb, vc = v0 + a**2 * v1 + a * v2, v0 + a * v1 + a**2 * v2
    for vector, phase, xy in [(vb, "B", (-1.17, -0.98)), (vc, "C", (-1.17, 0.98))]:
        arrow(ax, (0, 0), (vector.real, vector.imag), TEAL)
        label(ax, *xy, f"{phase}: {abs(vector):.3f} p.u.", color=TEAL)
    ax.scatter([0], [0], s=55, color=GARNET, zorder=5)
    label(ax, 0.60, 0.18, "A: 0 p.u.", color=GARNET)
    return fig


def swing_angle():
    fig, axes = plt.subplots(1, 2, figsize=(8.8, 4.8), layout="constrained")
    cycles = np.linspace(0, 3)
    alpha = 2 * np.pi * 60 * 1.0 / (2 * 2.0)
    angle = 10 + np.rad2deg(0.5 * alpha * (cycles / 60) ** 2)
    speed = alpha * cycles / 60
    for ax, values, color, title, ylabel, limits, note in [
        (axes[0], angle, GARNET, "Electrical angle", "Angle (degrees)", (9.2, 18.5), "16.75°"),
        (axes[1], speed, BLUE, "Electrical speed deviation", "Speed (rad/s)", (-.4, 5.7), "4.71 rad/s"),
    ]:
        ax.grid(color=LINE, linewidth=.85)
        ax.set_axisbelow(True)
        for spine in ("top", "right"):
            ax.spines[spine].set_visible(False)
        ax.plot(cycles, values, color=color, lw=2.8)
        ax.scatter([3], [values[-1]], color=color, zorder=4)
        ax.set(title=title, xlabel="Elapsed cycles at 60 Hz", ylabel=ylabel,
               xlim=(-.05, 3.2), ylim=limits, xticks=[0, 1, 2, 3])
        ax.tick_params(labelsize=12)
        ax.annotate(note, (3, values[-1]), (1.40, limits[1] - .10 * np.ptp(limits)),
                    color=color, fontsize=13, arrowprops={"arrowstyle": "->", "color": color})
    return fig


def protection_timing():
    fig, ax = plot("Elapsed time from fault inception (s)", "")
    primary, backup = 0.20, 0.55
    ax.axvspan(primary, backup, color=PALE_BLUE, zorder=0)
    ax.set(xlim=(0, 0.73), ylim=(0.55, 2.45), yticks=[], xticks=[0, 0.20, 0.40, 0.55, 0.70])
    ax.spines["left"].set_visible(False)
    ax.vlines([primary, backup], 0.88, 1.94, colors=[GARNET, TEAL], lw=2.5)
    label(ax, primary, 2.12, "Primary clears", color=GARNET)
    label(ax, backup, 2.12, "Backup operates\nif fault persists", color=TEAL)
    arrow(ax, (primary, 1.33), (backup, 1.33), BLUE, "<->")
    label(ax, (primary + backup) / 2, 1.58, f"Margin: {backup - primary:.2f} s", color=BLUE)
    return fig


def feeder_capacitor():
    fig, ax = diagram((-0.7, 10.75), (0, 5))
    y, start, end = 2.95, 0, 9.6
    bank = start + 2 * (end - start) / 3
    ax.plot([start, end], [y, y], color=GARNET, lw=3)
    ax.scatter([start, end], [y, y], color=GARNET, s=60)
    for x in np.linspace(0.9, 9.0, 7):
        arrow(ax, (x, y), (x, 4.0), MUTED)
    label(ax, 4.8, 4.48, "Uniformly distributed reactive demand")
    ax.plot([bank, bank], [y, 2.13], color=TEAL, lw=2.8)
    ax.plot([bank - 0.19, bank + 0.19], [2.13, 2.13], color=TEAL, lw=2.8)
    ax.plot([bank - 0.19, bank + 0.19], [1.93, 1.93], color=TEAL, lw=2.8)
    label(ax, bank + 1.55, 2.03, "Bank size: 2Q/3", color=TEAL)
    label(ax, start + 0.73, 2.50, "Substation")
    arrow(ax, (start, 0.91), (bank, 0.91), BLUE, "<->")
    label(ax, bank / 2, 0.56, "Two-thirds of feeder length", color=BLUE)
    return fig


def two_bus_flow():
    fig, ax = plot("Sending minus receiving angle (degrees)", "Real-power flow (p.u.)")
    angle = np.linspace(-40, 40)
    radians = np.deg2rad(angle)
    ax.plot(angle, 4 * np.sin(radians), color=GARNET, lw=3, label="Lossless AC flow")
    ax.plot(angle, 4 * radians, color=TEAL, lw=2.2, ls="--", label="Linear approximation")
    ax.scatter([10], [4 * np.sin(np.deg2rad(10))], s=65, color=GARNET, zorder=4)
    ax.legend(loc="upper left", fontsize=13)
    return fig


def estimated_voltage():
    fig, ax = plot("Bus voltage (p.u.)", "")
    sensors, sigma = np.array([1.02, 0.98]), np.array([0.01, 0.02])
    estimate = np.average(sensors, weights=sigma ** -2)
    ax.axvline(estimate, ls="--", lw=2, color=GARNET)
    ax.errorbar(sensors, [2, 1], xerr=sigma, fmt="o", color=TEAL,
                capsize=6, markersize=8, lw=2.4)
    ax.set(yticks=[1, 2], yticklabels=["Sensor 2", "Sensor 1"], xlim=(0.95, 1.055), ylim=(0.55, 2.55))
    ax.text(estimate + 0.002, 2.32, f"Estimate: {estimate:.3f}", color=GARNET)
    return fig


def study_models():
    fig, ax = diagram()
    for y, name, result, fill in [
        (3.66, "Load flow", "Bus voltages and branch loading", PALE_BLUE),
        (2.20, "Short circuit", "Fault current and voltage at buses", PALE_RED),
        (0.74, "Stability", "Frequency or rotor angle vs. time", PAPER),
    ]:
        box(ax, 0.3, y, 2.8, 0.65, name, fill)
        arrow(ax, (3.3, y + 0.325), (4.08, y + 0.325), MUTED)
        ax.text(4.36, y + 0.325, result, va="center", fontsize=17)
    return fig


def hvdc_link():
    fig, ax = diagram()
    label(ax, 0.88, 2.40, "Sending AC\nsystem")
    label(ax, 9.12, 2.40, "Receiving AC\nsystem")
    box(ax, 2.0, 2.44, 1.8, 1.37, "AC to DC\nconverter", PALE_BLUE)
    box(ax, 6.2, 2.44, 1.8, 1.37, "DC to AC\nconverter", PALE_BLUE)
    for start, end in [(0.88, 1.96), (3.80, 6.08), (8.04, 9.12)]:
        arrow(ax, (start, 3.13), (end, 3.13), GARNET)
    label(ax, 5, 3.67, "DC line", color=GARNET)
    label(ax, 5, 1.34, "Power transfers without a direct AC phase connection.")
    return fig


def rms_waveform():
    fig, ax = plot("Time (cycles)", "Instantaneous voltage (V)")
    t = np.linspace(0, 1, 400)
    peak = 100 * np.sqrt(2)
    ax.plot(t, peak * np.cos(2 * np.pi * t), color=GARNET, lw=3, label="Sinusoid")
    ax.axhline(100, color=TEAL, ls="--", lw=2, label="RMS magnitude")
    ax.set(xlim=(0, 1), ylim=(-160, 172), xticks=[0, .25, .5, .75, 1])
    ax.annotate("Peak: 141.4 V", (0, peak), (0.12, 146), color=GARNET,
                arrowprops={"arrowstyle": "->", "color": GARNET})
    ax.legend(loc="lower left", fontsize=14)
    return fig


def three_phase_waveforms():
    fig, ax = plot("Time (cycles)", "Instantaneous voltage (normalized)")
    t = np.linspace(0, 1, 600)
    for phase, shift, color, style in [
        ("A", 0, GARNET, "-"), ("B", -120, TEAL, "--"), ("C", 120, BLUE, "-."),
    ]:
        ax.plot(t, np.cos(2 * np.pi * t + np.deg2rad(shift)),
                label=phase, color=color, lw=2.7, ls=style)
    ax.set(xlim=(0, 1), ylim=(-1.15, 1.39), xticks=[0, 1/3, 2/3, 1],
           xticklabels=["0", "1/3", "2/3", "1"])
    ax.legend(loc="upper center", ncols=3, fontsize=14)
    return fig


def rms_phasor_projection():
    fig, ax = phasor_axes((-24, 121), (-24, 72))
    real, imag = 100 * np.cos(np.pi / 6), 100 * np.sin(np.pi / 6)
    ax.plot([0, real, real], [imag, imag, 0], "--", color=MUTED, lw=1.5)
    arrow(ax, (0, 0), (real, imag))
    theta = np.linspace(0, np.pi / 6)
    ax.plot(24 * np.cos(theta), 24 * np.sin(theta), color=TEAL, lw=1.8)
    label(ax, 36, 8, r"$30^\circ$", color=TEAL)
    label(ax, 51, 62, "100 V RMS", color=GARNET, weight="semibold")
    label(ax, real, -7, "86.6 V")
    ax.text(-3.5, imag, "50.0 V", ha="right", va="center")
    label(ax, 114, 5.5, "Real")
    label(ax, 0, 68, "Imaginary")
    return fig


def delivered_power_quadrant():
    fig, ax = plot("Real power delivered (W)", "Reactive power delivered (var)")
    p, q = 1000 * np.cos(2 * np.pi / 3), 1000 * np.sin(2 * np.pi / 3)
    ax.axhline(0, color=MUTED, lw=1.4)
    ax.axvline(0, color=MUTED, lw=1.4)
    ax.plot([p, p, 0], [0, q, q], "--", color=BLUE, lw=1.5)
    arrow(ax, (0, 0), (p, q))
    ax.text(p - 33, q + 55, "−500 W, +866 var", color=GARNET, weight="semibold")
    ax.text(40, 560, "Positive Q is supplied", color=BLUE)
    ax.text(-600, -148, "Negative P is absorbed", color=BLUE)
    ax.set(xlim=(-840, 610), ylim=(-245, 1050), xticks=[-750, -500, -250, 0, 250, 500],
           yticks=[0, 250, 500, 750, 1000])
    return fig


def balanced_power_sum():
    fig, ax = plot("Time (voltage cycles)", "Instantaneous power (kW)")
    time = np.linspace(0, 1, 601)
    v, i, pf = 120, 10, .8
    phi = np.arccos(pf)
    phases = [
        v * i / 1000 * (pf + np.cos(4 * np.pi * time + 2 * angle - phi))
        for angle in (0, -2 * np.pi / 3, 2 * np.pi / 3)
    ]
    for phase, power, color, style in zip("ABC", phases, [BLUE, TEAL, GARNET], ["-", "--", "-."]):
        ax.plot(time, power, color=color, lw=2.2, ls=style, label=f"Phase {phase}")
    ax.plot(time, np.sum(phases, axis=0), color=INK, lw=2.8, label="Total: 2.88 kW")
    ax.axhline(0, color=MUTED, lw=1.2)
    ax.set(xlim=(0, 1), ylim=(-.45, 3.83), xticks=[0, .25, .5, .75, 1],
           yticks=[0, 1, 2, 3])
    ax.legend(loc="upper center", ncols=2, fontsize=13)
    return fig


def delta_line_equivalent():
    fig, ax = diagram()
    left, right = 1.45, 8.52
    ax.plot([left, left, right, right], [1.32, .77, .77, 1.32], color=MUTED, lw=2)
    ax.plot([left, left, 4.01], [2.73, 3.43, 3.43], color=MUTED, lw=2)
    ax.plot([6.27, right, right], [3.43, 3.43, 2.73], color=MUTED, lw=2)
    box(ax, .20, 1.32, 2.50, 1.41, "Phase-A source\n" + r"$277.1\angle -30^\circ$ V", PALE_RED)
    box(ax, 4.01, 3.07, 2.26, .72, r"$Z_{\mathrm{line}} = 1\angle 85^\circ\ \Omega$", PAPER)
    box(ax, 7.17, 1.32, 2.70, 1.41, "Equivalent wye\n" + r"$Z_Y = 10\angle 40^\circ\ \Omega$", PALE_BLUE)
    arrow(ax, (1.8, 3.43), (3.64, 3.43), GARNET)
    label(ax, 2.68, 3.88, r"Line current $I_A$", color=GARNET)
    ax.scatter([right], [3.43], s=55, color=BLUE, zorder=5)
    label(ax, right, 3.88, "Load terminal A", color=BLUE)
    label(ax, 5, .39, "Neutral reference (balanced circuit)", color=MUTED)
    return fig


def correction_power_triangles():
    fig, ax = plot("Real power (kW)", "Reactive power (kvar)")
    p = 100
    before, after = (p * np.tan(np.arccos(pf)) for pf in (.8, .95))
    arrow(ax, (0, 0), (p, before), GARNET)
    arrow(ax, (0, 0), (p, after), TEAL)
    ax.vlines(p, 0, after, color=TEAL, lw=1.6, ls=":")
    ax.vlines(p, after, before, color=BLUE, lw=1.8, ls="--")
    ax.text(28, 58, "Before: 125 kVA", color=GARNET)
    ax.text(35, 4.5, "After: 105.26 kVA", color=TEAL)
    ax.text(p + 3.5, before, "75 kvar", color=GARNET, va="center")
    ax.text(p + 3.5, after, "32.87 kvar", color=TEAL, va="center")
    ax.set(xlim=(0, 127), ylim=(0, 88), xticks=[0, 25, 50, 75, 100],
           yticks=[0, 25, 50, 75])
    return fig


def transformer_bases():
    fig, ax = diagram()
    box(ax, 0.38, 2.46, 3.0, 1.30, "345 kV base\n595.125 ohms", PALE_RED)
    box(ax, 6.62, 2.46, 3.0, 1.30, "34.5 kV base\n5.95125 ohms", PALE_BLUE)
    arrow(ax, (3.57, 3.10), (6.43, 3.10), MUTED)
    label(ax, 5, 3.61, "10:1", color=MUTED)
    label(ax, 5, 1.53, "Common power base: 200 MVA", weight="bold")
    label(ax, 5, 0.73, "Leakage reactance: 0.08 p.u. on either coherent base")
    return fig


def transformer_polarity():
    fig, ax = diagram()
    bottom, top = 1.45, 3.55
    for x, turns, facing, color in [(4.15, 5, 1, GARNET), (5.85, 3, -1, BLUE)]:
        pitch = (top - bottom) / turns
        theta = np.linspace(0, np.pi, 41)
        for index in range(turns):
            y = bottom + (index + .5) * pitch
            ax.plot(x + facing * .42 * np.sin(theta), y - pitch / 2 * np.cos(theta),
                    color=color, lw=2.5)
    for x in (4.93, 5.07):
        ax.plot([x, x], [bottom - .06, top + .06], color=MUTED, lw=2)
    for end, winding, dot, voltage, turns, color in [
        (1.75, 4.15, 3.90, "E_H", "N_H", GARNET),
        (8.25, 5.85, 6.10, "E_L", "N_L", BLUE),
    ]:
        for y, sign in [(top, "+"), (bottom, "−")]:
            ax.plot([end, winding], [y, y], lw=2, color=color)
            ax.scatter([end], [y], s=54, facecolor="white", edgecolor=color, linewidth=1.6, zorder=4)
            label(ax, end, y + .31, sign, color=color, weight="bold")
        ax.scatter([dot], [top + .23], s=85, color=color, zorder=4)
        label(ax, end, 2.5, f"${voltage}$", color=color)
        label(ax, winding, .98, f"${turns}$ turns", color=color)
    arrow(ax, (2.33, 4.21), (3.79, 4.21), GARNET)
    arrow(ax, (6.21, 4.21), (7.67, 4.21), BLUE)
    label(ax, 3.06, 4.59, r"$I_H$ enters dot", color=GARNET)
    label(ax, 6.94, 4.59, r"$I_L$ leaves dot", color=BLUE)
    label(ax, 5, .40, "Common magnetic core", color=MUTED)
    return fig


def transformer_practical_model():
    fig, ax = diagram()
    top, bottom = 3.28, .95
    for left, right in [(1.05, 4.46), (5.59, 6.06), (7.21, 8.68)]:
        ax.plot([left, right], [top, top], color=MUTED, lw=2)
    ax.plot([1.05, 8.68, 8.68], [bottom, bottom, 1.71], color=MUTED, lw=2)
    ax.plot([8.68, 8.68], [2.54, top], color=MUTED, lw=2)
    for x, symbol in [(2.03, r"$R_c$"), (3.34, r"$jX_m$")]:
        ax.plot([x, x], [top, 2.54], color=MUTED, lw=2)
        ax.plot([x, x], [1.71, bottom], color=MUTED, lw=2)
        box(ax, x - .5, 1.71, 1.0, .83, symbol, PALE_BLUE)
        ax.scatter([x, x], [top, bottom], s=33, color=MUTED, zorder=4)
    box(ax, 4.46, 2.93, 1.13, .70, r"$R_{\mathrm{eq}}$", PALE_RED)
    box(ax, 6.06, 2.93, 1.15, .70, r"$jX_{\mathrm{eq}}$", PALE_RED)
    box(ax, 7.69, 1.71, 1.98, .83, "Referred load")
    ax.scatter([1.05, 1.05], [top, bottom], s=65, facecolor="white", edgecolor=MUTED, zorder=4)
    label(ax, .65, 2.19, "Input", color=MUTED)
    label(ax, 2.69, 4.05, "Shunt excitation", color=BLUE, weight="semibold")
    label(ax, 5.83, 4.05, "Series impedance", color=GARNET, weight="semibold")
    label(ax, 5, .37, "All elements referred to the high side", color=MUTED)
    return fig


def transformer_per_unit_sides():
    fig, ax = diagram()
    for x, name, numerator, denominator, fill in [
        (.54, "120 V side", "0.0525", "0.72", PALE_BLUE),
        (6.48, "480 V side", "0.840", "11.52", PALE_RED),
    ]:
        box(ax, x, 1.62, 2.98, 2.32,
            name + "\n" + rf"$\frac{{{numerator}\ \Omega}}{{{denominator}\ \Omega}}$",
            fill, fontsize=17)
    arrow(ax, (3.78, 2.76), (6.22, 2.76), MUTED)
    label(ax, 5.0, 3.20, "Both scale by 16", color=MUTED, fontsize=13)
    label(ax, 5.0, 4.48, "Common base: 20 kVA", weight="semibold")
    label(ax, 5.0, .77, r"Both sides: $0.0729\angle 78.13^\circ$ p.u.", weight="semibold")
    return fig


def transformer_zone_current():
    fig, ax = plot("", "Actual RMS current (A)")
    voltages = np.array([240., 480., 120.])
    total_z = .9 / .48 + 1j * (.1 + 2 / 7.68 + .1 * 30 / 20 * (460 / 480)**2 + .2 / .48)
    current_pu = abs((220 / 240) / total_z)
    currents = current_pu * 30_000 / voltages
    bars = ax.bar(np.arange(3), currents, color=[BLUE, TEAL, GARNET], width=.57)
    ax.bar_label(bars, labels=[f"{value:.1f} A" for value in currents], padding=4)
    ax.set(xticks=np.arange(3), xticklabels=[f"Zone {n}\n{v:.0f} V base" for n, v in enumerate(voltages, 1)],
           ylim=(0, 143), yticks=[0, 25, 50, 75, 100, 125])
    label(ax, .58, 134, f"All three zones: {current_pu:.4f} p.u.", weight="semibold")
    ax.xaxis.grid(False)
    return fig


def transformer_connection_phasors():
    fig, ax = phasor_axes((-.10, 1.42), (-.66, .39))
    wye = 1 + .1j * (1000 / 1200) * np.exp(-1j * np.arccos(.9))
    delta = wye * np.exp(-1j * np.pi / 6)
    arrow(ax, (0, 0), (1, 0), MUTED, linestyle="--")
    arrow(ax, (0, 0), (wye.real, wye.imag), BLUE)
    arrow(ax, (0, 0), (delta.real, delta.imag), GARNET)
    theta = np.linspace(np.angle(delta), np.angle(wye))
    ax.plot(.40 * np.cos(theta), .40 * np.sin(theta), color=TEAL, lw=1.6)
    label(ax, .52, -.125, r"$30^\circ$", color=TEAL)
    label(ax, .83, .255, "Low-side wye\n" + r"$1.039\angle 4.14^\circ$ p.u.", color=BLUE)
    label(ax, .94, -.554, "Low-side delta equivalent\n" + r"$1.039\angle -25.86^\circ$ p.u.", color=GARNET)
    label(ax, .98, -.080, r"HV reference: $1\angle 0^\circ$", color=MUTED, fontsize=12)
    return fig


def transformer_leakage_tradeoff():
    fig, axes = plt.subplots(1, 2, figsize=(8.8, 4.8), layout="constrained")
    x = np.linspace(.04, .16, 161)
    voltage = abs(1 - 1j * x * (.8 - .6j))
    rated_voltage = abs(1 - .08j * (.8 - .6j))
    for ax, y, value, color, title, y_label, y_limits, annotation in [
        (axes[0], voltage, rated_voltage, BLUE, "Rated current", "Receiving voltage (p.u.)", (.895, .991), (.095, .972)),
        (axes[1], 1 / x, 12.5, GARNET, "Bolted fault", "Fault current (p.u.)", (4.8, 27.2), (.096, 20.3)),
    ]:
        ax.grid(color=LINE, linewidth=.85)
        ax.set_axisbelow(True)
        for spine in ("top", "right"):
            ax.spines[spine].set_visible(False)
        ax.plot(x, y, color=color, lw=2.7)
        ax.axvline(.08, color=MUTED, lw=1.3, ls="--")
        ax.scatter([.08], [value], s=38, color=color, zorder=5)
        ax.annotate(f"{value:.3g} p.u.", (.08, value), annotation, color=color,
                    arrowprops={"arrowstyle": "->", "color": color}, fontsize=12)
        ax.set(title=title, xlabel="Leakage X (p.u.)", ylabel=y_label, ylim=y_limits,
               xticks=[.04, .08, .12, .16])
        ax.tick_params(labelsize=12)
    return fig


def wye_voltage_difference():
    fig, ax = phasor_axes((-0.93, 1.95), (-1.07, 1.29))
    van, vbn = 1 + 0j, np.exp(-2j * np.pi / 3)
    vab = van - vbn
    arrow(ax, (0, 0), (van.real, van.imag), TEAL)
    arrow(ax, (0, 0), (vbn.real, vbn.imag), BLUE)
    arrow(ax, (0, 0), (vab.real, vab.imag), GARNET)
    ax.plot([van.real, vab.real], [van.imag, vab.imag], "--", color=LINE, lw=1.6)
    label(ax, 0.69, -0.17, r"$V_{AN}:\ 1\angle 0^\circ$", color=TEAL)
    label(ax, -0.05, -0.94, r"$V_{BN}:\ 1\angle -120^\circ$", color=BLUE)
    label(ax, 0.99, 1.05, r"$V_{AB}:\ \sqrt{3}\angle 30^\circ$", color=GARNET)
    return fig


def wire(ax, points, color=MUTED):
    xs, ys = zip(*points)
    ax.plot(xs, ys, color=color, lw=2.2, solid_capstyle="round", zorder=1)


def fault_thevenin():
    fig, ax = diagram()
    wire(ax, [(1.4, 3.64), (8.6, 3.64), (8.6, 1.43), (1.4, 1.43), (1.4, 3.64)])
    box(ax, 3.02, 3.20, 3.96, 0.88, "Generator path: j0.150 p.u.", PALE_RED)
    box(ax, 3.02, 0.99, 3.96, 0.88, "Motor path: j0.505 p.u.", PALE_BLUE)
    ax.scatter([1.4, 8.6], [2.53, 2.53], color=GARNET, s=65, zorder=4)
    label(ax, 0.65, 2.53, "Ref.")
    label(ax, 9.23, 2.53, "Fault\nbus")
    label(ax, 5, 2.52, r"$Z_{th} = j0.11565$ p.u.", weight="bold")
    return fig


def zbus_response():
    fig, ax = diagram()
    box(ax, 0.37, 1.83, 2.54, 1.35, "Fault at bus k\nCurrent change", PALE_RED)
    box(ax, 3.62, 1.83, 2.76, 1.35, "Column k of\nZbus", PAPER)
    box(ax, 7.08, 1.83, 2.54, 1.35, "Voltage changes\nat all buses", PALE_BLUE)
    arrow(ax, (2.91, 2.505), (3.57, 2.505), MUTED)
    arrow(ax, (6.38, 2.505), (7.02, 2.505), MUTED)
    label(ax, 5, 0.83, r"$\Delta V_i = Z_{ik}\Delta I_k,\qquad \Delta I_k=-I_f$")
    return fig


def sequence_patterns():
    fig, axes = plt.subplots(1, 3, figsize=(8.8, 4.8), layout="constrained")
    for ax, title, angles in zip(
        axes, ("Positive", "Negative", "Zero"),
        ((0, -120, 120), (0, 120, -120), (0, 0, 0)),
    ):
        ax.set(xlim=(-1.18, 1.38), ylim=(-1.19, 1.19), aspect="equal")
        ax.set_axis_off()
        ax.axhline(0, color=LINE, lw=1)
        ax.axvline(0, color=LINE, lw=1)
        ax.set_title(title, color=INK, fontweight="bold")
        if title == "Zero":
            arrow(ax, (0, 0), (1, 0), GARNET)
            label(ax, 0.58, 0.25, "A, B, C")
            continue
        for phase, degrees, color in zip("ABC", angles, (GARNET, TEAL, BLUE)):
            theta = np.deg2rad(degrees)
            x, y = np.cos(theta), np.sin(theta)
            arrow(ax, (0, 0), (x, y), color)
            label(ax, 1.22 * x, 1.11 * y + (0.18 if degrees == 0 else 0), phase, color=color)
    return fig


def zero_sequence_return():
    fig, ax = diagram()
    label(ax, 2.55, 4.17, "Grounded wye", weight="bold")
    label(ax, 7.48, 4.17, "Delta terminals", weight="bold")
    wire(ax, [(0.65, 2.81), (4.52, 2.81)])
    box(ax, 1.05, 2.43, 1.26, 0.76, r"$Z_Y$")
    box(ax, 2.70, 2.43, 1.24, 0.76, r"$3Z_n$", PALE_BLUE)
    wire(ax, [(4.52, 2.81), (4.52, 2.39)])
    for y, half in [(2.39, 0.25), (2.23, 0.17), (2.07, 0.09)]:
        wire(ax, [(4.52 - half, y), (4.52 + half, y)])
    wire(ax, [(5.71, 2.81), (7.16, 2.81)])
    wire(ax, [(7.79, 2.81), (9.25, 2.81)])
    ax.scatter([7.16, 7.79], [2.81, 2.81], facecolor="white", edgecolor=GARNET, s=65, zorder=5)
    label(ax, 2.55, 1.23, "Neutral provides a return")
    label(ax, 7.48, 1.23, "Open to external zero sequence")
    return fig


def reverse_phase_order():
    fig, ax = phasor_axes((-1.28, 1.63), (-1.26, 1.24))
    for phase, angle, color, xy in [
        ("A", 0, GARNET, (1.13, .19)),
        ("B", 120, TEAL, (-.71, 1.01)),
        ("C", -120, BLUE, (-.72, -1.03)),
    ]:
        v = np.exp(1j * np.deg2rad(angle))
        arrow(ax, (0, 0), (v.real, v.imag), color)
        label(ax, *xy, f"{phase}: {angle:+d}°" if angle else "A: 0°", color=color)
    label(ax, .97, .87, "Magnitude: 10 A", color=MUTED)
    label(ax, .87, -.84, "Peak order: A, C, B", color=INK)
    return fig


def open_phase_cancellation():
    fig, ax = phasor_axes((-2.2, 7.95), (-1.08, 7.08))
    tip = np.array([.5, np.sqrt(3) / 2]) * (10 / 3)
    offset = np.array([-.68, .39])
    arrow(ax, (0, 0), tip, BLUE)
    arrow(ax, tip, 2 * tip, TEAL)
    arrow(ax, 2 * tip + offset, offset, GARNET)
    for origin in (np.zeros(2), 2 * tip):
        link = np.array([origin, origin + offset])
        ax.plot(*link.T, color=MUTED, ls=":", lw=1.4)
    ax.scatter([0, tip[0], 2 * tip[0]], [0, tip[1], 2 * tip[1]], s=26, color=INK, zorder=5)
    label(ax, 3.08, 1.28, r"$I_0$: 3.333 A", color=BLUE)
    label(ax, 4.78, 3.87, r"$a I_2$: 3.333 A", color=TEAL)
    label(ax, -1.10, 3.97, "$a^2 I_1$:\n6.667 A", color=GARNET)
    label(ax, 3.35, 6.55, "Sum returns to the origin", weight="semibold")
    label(ax, 3.57, -.70, "Return arrow offset for clarity", color=MUTED, fontsize=13)
    return fig


def unbalanced_line_sequence_circuits():
    fig, ax = diagram()
    for key, name, y, result, color in [
        ("0", "Zero", 4.29, "Open loop\n$I_0 = 0$", GARNET),
        ("1", "Positive", 2.70, "Closed loop", TEAL),
        ("2", "Negative", 1.11, "Closed loop", BLUE),
    ]:
        left, right, bottom = 2.75, 7.95, y - .89
        wire(ax, [(left, y), (right, y)])
        wire(ax, [(right, bottom), (left, bottom), (left, y)])
        if key == "0":
            wire(ax, [(right, y), (right, y - .25)])
            wire(ax, [(right, y - .66), (right, bottom)])
            ax.scatter([right, right], [y - .25, y - .66], s=37, facecolor="white", edgecolor=color, zorder=5)
        else:
            wire(ax, [(right, y), (right, bottom)])
        ac_source(ax, left, y - .45, .20)
        box(ax, 3.36, y - .29, 1.43, .58, r"$Z_{\mathrm{line}," + key + "}$", PALE_BLUE)
        box(ax, 5.55, y - .29, 1.47, .58, r"$Z_\Delta/3$", PAPER)
        label(ax, 1.25, y - .23, name, color=color, weight="semibold")
        label(ax, 1.25, y - .59, f"$V_{key}$", color=color)
        label(ax, 9.02, y - .47, result, color=color)
    return fig


def unbalanced_line_current_phasors():
    fig, ax = phasor_axes((-1.49, 1.68), (-1.10, 1.22))
    a = np.exp(2j * np.pi / 3)
    vb, vc = 260 / a, 295 * np.exp(1j * np.deg2rad(115))
    z = np.exp(1j * np.deg2rad(85)) + 10 * np.exp(1j * np.deg2rad(40))
    i1 = (277 + a * vb + a**2 * vc) / (3 * z)
    i2 = (277 + a**2 * vb + a * vc) / (3 * z)
    for phase, current, color, xy in [
        ("A", i1 + i2, GARNET, (1.01, -.83)),
        ("B", a**2 * i1 + a * i2, TEAL, (-.97, -.54)),
        ("C", a * i1 + a**2 * i2, BLUE, (.76, 1.00)),
    ]:
        vector = current / 27
        arrow(ax, (0, 0), (vector.real, vector.imag), color)
        label(ax, *xy, f"{phase}: {abs(current):.2f} A\n{np.rad2deg(np.angle(current)):+.2f}°", color=color)
    label(ax, 1.01, .18, "Vector sum: 0 A", color=MUTED)
    return fig


def wye_delta_load_sequence_circuits():
    fig, ax = diagram()
    for title, x, color in [("Positive and negative", .54, BLUE), ("Zero sequence", 5.44, GARNET)]:
        left_branch, right_branch, top, bottom = x + 1.05, x + 3.45, 3.37, 1.00
        label(ax, x + 2.12, 4.42, title, color=color, weight="semibold")
        for y in (top, bottom):
            wire(ax, [(x, y), (right_branch, y)])
            ax.scatter([x], [y], s=43, facecolor="white", edgecolor=INK, zorder=5)
        wire(ax, [(left_branch, top), (left_branch, bottom)])
        if x < 1:
            wire(ax, [(right_branch, top), (right_branch, bottom)])
            box(ax, left_branch - .75, 1.83, 1.50, .70, r"$3 + j4\ \Omega$", PALE_BLUE)
            box(ax, right_branch - .74, 1.83, 1.48, .70, r"$-j10\ \Omega$", PAPER)
            label(ax, x + 2.17, .39, "Wye and delta in parallel", color=MUTED)
        else:
            wire(ax, [(right_branch, top), (right_branch, 2.42)])
            wire(ax, [(right_branch, 1.81), (right_branch, bottom)])
            ax.scatter([right_branch, right_branch], [2.42, 1.81], s=45,
                       facecolor="white", edgecolor=GARNET, zorder=5)
            box(ax, left_branch - .75, 2.26, 1.50, .64, r"$3 + j4\ \Omega$", PALE_BLUE)
            box(ax, left_branch - .75, 1.37, 1.50, .64, r"$3 Z_n = j6\ \Omega$", PALE_RED, fontsize=12)
            label(ax, x + 2.85, 2.09, "Open", color=GARNET)
            label(ax, x + 2.17, .39, "Grounded wye only", color=MUTED)
    return fig


def delta_wye_transformer_sequences():
    fig, ax = diagram()
    label(ax, 2.54, 4.53, "480 V delta", weight="semibold")
    label(ax, 8.29, 4.53, "208 V grounded wye", weight="semibold")
    for name, y, turn, color in [
        ("Positive", 3.62, "−30°", TEAL),
        ("Negative", 2.40, "+30°", BLUE),
    ]:
        label(ax, 1.11, y, name, color=color, weight="semibold")
        wire(ax, [(2.29, y), (8.0, y)])
        ax.scatter([2.29, 8.0], [y, y], s=45, facecolor="white", edgecolor=color, zorder=5)
        box(ax, 3.17, y - .34, 1.51, .68, r"$j0.10$ p.u.", PAPER)
        box(ax, 5.26, y - .34, 1.76, .68, turn + " shift", PALE_BLUE)
        arrow(ax, (8.27, y), (9.48, y), color)
    y = 1.14
    label(ax, 1.11, y, "Zero", color=GARNET, weight="semibold")
    wire(ax, [(2.29, y), (3.50, y)], GARNET)
    wire(ax, [(8.0, y), (5.80, y), (5.80, .45)])
    ax.scatter([2.29, 3.50, 8.0], [y, y, y], s=45, facecolor="white", edgecolor=GARNET, zorder=5)
    for dy, dx in [(0, .23), (.13, .16), (.26, .085)]:
        wire(ax, [(5.80 - dx, .45 - dy), (5.80 + dx, .45 - dy)])
    box(ax, 6.16, y - .32, 1.49, .64, r"$jX_{0,T}$", PALE_RED)
    label(ax, 3.08, .57, "Delta side open", color=GARNET)
    label(ax, 8.15, .57, "Local return only", color=MUTED)
    return fig


def ground_fault_series():
    fig, ax = diagram()
    y = 2.61
    wire(ax, [(0.45, y), (9.55, y)])
    box(ax, 0.43, 2.10, 1.65, 1.02, "Prefault\n1.05 p.u.", PALE_RED)
    for x, seq, value in [(2.33, 1, ".13893"), (4.72, 2, ".14562"), (7.11, 0, ".250")]:
        box(ax, x, 2.1, 2.02, 1.02, rf"$Z_{seq}=j0{value}$", PALE_BLUE)
    arrow(ax, (1.2, 3.76), (8.8, 3.76), GARNET)
    label(ax, 5.0, 4.20, "Same current in each sequence", color=GARNET)
    label(ax, 5.0, 1.16, "Bolted ground fault at bus 2; impedances in p.u.")
    return fig


def fault_sequence_connections():
    fig, ax = diagram()
    label(ax, 2.32, 4.42, "Line to line", weight="bold")
    label(ax, 7.48, 4.42, "Double line to ground", weight="bold")
    wire(ax, [(0.25, 2.66), (4.48, 2.66)])
    box(ax, 0.67, 2.25, 1.37, 0.82, r"$Z_1$", PALE_RED)
    box(ax, 2.60, 2.25, 1.37, 0.82, r"$Z_2$", PALE_BLUE)
    label(ax, 2.30, 1.10, r"$Z_0$ not in the circuit")
    wire(ax, [(5.04, 2.66), (7.28, 2.66)])
    wire(ax, [(7.28, 2.66), (7.28, 3.47), (9.57, 3.47), (9.57, 1.84), (7.28, 1.84), (7.28, 2.66)])
    wire(ax, [(9.57, 2.66), (9.94, 2.66)])
    box(ax, 5.39, 2.25, 1.34, 0.82, r"$Z_1$", PALE_RED)
    box(ax, 7.76, 3.06, 1.36, 0.82, r"$Z_2$", PALE_BLUE)
    box(ax, 7.76, 1.43, 1.36, 0.82, r"$Z_0$", PAPER)
    ax.scatter([7.28, 9.57], [2.66, 2.66], color=MUTED, s=32)
    label(ax, 7.50, 0.75, "Negative and zero in parallel")
    return fig


def equal_area_criterion():
    fig, ax = plot("Power angle (degrees)", "Power (p.u.)")
    mechanical, pre_limit, post_limit = 0.8, 1.6, 1.2
    start = np.arcsin(mechanical / pre_limit)
    unstable = np.pi - np.arcsin(mechanical / post_limit)
    critical = np.arccos(np.cos(unstable) + mechanical / post_limit * (unstable - start))
    theta = np.linspace(0, np.pi, 400)
    degrees = np.rad2deg
    ax.plot(degrees(theta), pre_limit * np.sin(theta), color=MUTED, ls=":", lw=1.8, label="Prefault")
    ax.plot(degrees(theta), post_limit * np.sin(theta), color=TEAL, lw=2.6, label="Postfault")
    ax.axhline(mechanical, color=GARNET, lw=2, ls="--", label="Mechanical")
    ax.hlines(0, degrees(start), degrees(critical), color=GARNET, linewidth=2.4)
    accelerating = np.linspace(start, critical)
    decelerating = np.linspace(critical, unstable)
    ax.fill_between(degrees(accelerating), 0, mechanical, color=GARNET, alpha=.22)
    ax.fill_between(degrees(decelerating), mechanical, post_limit * np.sin(decelerating), color=TEAL, alpha=.26)
    ax.axvline(degrees(critical), color=MUTED, ls="--", lw=1.2)
    label(ax, degrees(critical) + 4.5, .09, r"$\delta_c$", color=MUTED)
    for x, y, name in [(47, .28, r"$A_1$"), (96, .96, r"$A_2$")]:
        label(ax, x, y, name, weight="bold")
    ax.set(xlim=(0, 180), ylim=(-.06, 1.84), xticks=[0, 30, 60, 90, 120, 150, 180])
    ax.legend(loc="upper right", ncols=3, fontsize=11.5)
    return fig


def common_base_inertia():
    fig, ax = diagram()
    box(ax, 0.3, 3.12, 4.07, 1.0, "Machine 1\n2.0 s on 500 MVA", PALE_RED)
    box(ax, 5.63, 3.12, 4.07, 1.0, "Machine 2\n2.5 s on 300 MVA", PALE_BLUE)
    arrow(ax, (2.33, 2.98), (3.87, 1.75), GARNET)
    arrow(ax, (7.67, 2.98), (6.13, 1.75), TEAL)
    label(ax, 2.18, 2.34, "10 s term", color=GARNET)
    label(ax, 7.82, 2.34, "7.5 s term", color=TEAL)
    box(ax, 2.52, 0.63, 4.96, 1.0, "17.5 s on 100 MVA\nif the angles swing together")
    return fig


def relay_trip_chain():
    fig, ax = diagram()
    for x, title, action, fill in [
        (0.18, "Instrument\ntransformer", "Scales the signal", PALE_BLUE),
        (3.73, "Protective\nrelay", "Decides and trips", PAPER),
        (7.28, "Circuit\nbreaker", "Interrupts current", PALE_RED),
    ]:
        box(ax, x, 2.28, 2.54, 1.44, title, fill)
        label(ax, x + 1.27, 1.51, action)
    arrow(ax, (2.75, 3), (3.64, 3), MUTED)
    arrow(ax, (6.30, 3), (7.19, 3), GARNET)
    return fig


def directional_relays():
    fig, ax = diagram()
    for y, fault, title in [(3.58, 4.87, "Fault inside the line"),
                            (1.08, 7.96, "Fault beyond the right relay")]:
        wire(ax, [(1.05, y), (8.95, y)])
        wire(ax, [(2.68, y), (7.02, y)], BLUE)
        box(ax, 0.10, y - .30, 1.74, .60, "Source L", PALE_BLUE, fontsize=14)
        box(ax, 8.32, y - .30, 1.58, .60, "Source R", PALE_BLUE, fontsize=14)
        for x in (2.68, 7.02):
            ax.scatter([x], [y], color=BLUE, s=58, zorder=5)
            label(ax, x, y - .37, "Relay", color=BLUE, fontsize=13)
        ax.scatter([fault], [y], color=GARNET, s=128, marker="x", linewidth=3, zorder=5)
        label(ax, 4.88, y - .54, title, color=GARNET, weight="bold", fontsize=14)
        arrow(ax, (2.11, y + .46), (3.80, y + .46), TEAL)
        label(ax, 2.99, y + .78, "Forward", color=TEAL, fontsize=13)
        if fault < 7:
            arrow(ax, (7.57, y + .46), (5.89, y + .46), TEAL)
            label(ax, 6.73, y + .78, "Forward", color=TEAL, fontsize=13)
        else:
            arrow(ax, (5.91, y + .46), (7.60, y + .46), GARNET)
            label(ax, 6.76, y + .78, "Reverse", color=GARNET, fontsize=13)
    label(ax, 4.94, 2.29, "External case shows the left-source contribution through the line", color=MUTED, fontsize=12)
    return fig


def ct_pickup_scaling():
    fig, ax = diagram()
    start, end = 1.53, 9.28
    wire(ax, [(start, 2.58), (end, 2.58)])
    label(ax, 5, 4.16, "Primary current (A)", color=BLUE, weight="bold")
    label(ax, 5, 1.02, "Secondary current at the relay (A)", color=BLUE, weight="bold")
    for primary, state, color in [(360, "Load", BLUE), (600, "Pickup", TEAL), (1800, "Fault", GARNET)]:
        x = start + primary / 1900 * (end - start)
        ax.plot([x, x], [2.28, 2.88], color=color, lw=2)
        ax.scatter([x], [2.58], color=color, s=73, zorder=4)
        label(ax, x, 3.53, state, color=color, fontsize=14, weight="bold")
        label(ax, x, 3.15, f"{primary:,}", color=color)
        label(ax, x, 2.00, f"{primary / 120:.1f}", color=color)
    label(ax, 5, .48, "Ideal 600:5 CT (120:1)", color=MUTED, fontsize=13)
    return fig


def radial_protection_one_line():
    fig, ax = diagram()
    y = 2.74
    wire(ax, [(1, y), (9.26, y)])
    box(ax, .20, y - .36, 1.63, .72, "Source", PALE_BLUE, fontsize=14)
    for x, title, color, fill in [
        (3.30, "Upstream backup", BLUE, PALE_BLUE),
        (6.48, "Downstream primary", TEAL, PAPER),
    ]:
        box(ax, x - .29, y - .29, .58, .58, "CB", fill, fontsize=12)
        label(ax, x, 1.82, title, color=color, weight="bold", fontsize=14)
    ax.scatter([9.02], [y], color=GARNET, s=152, marker="x", linewidth=3, zorder=4)
    label(ax, 9.02, 1.82, "Fault", color=GARNET, weight="bold", fontsize=14)
    arrow(ax, (2.18, 3.55), (8.67, 3.55), GARNET)
    label(ax, 5.39, 3.93, "Same fault current through both devices", color=GARNET)
    label(ax, 5, .68, "Primary clears first; upstream breaker is backup", color=MUTED, fontsize=13)
    return fig


def normal_inverse_time(current, pickup, multiplier):
    return .14 * multiplier / np.expm1(.02 * np.log(current / pickup))


def radial_time_current_coordination():
    fig, ax = plot("Primary fault current (kA)", "Elapsed time (s)")
    current = np.linspace(1200, 4160, 320)
    primary = normal_inverse_time(current, 400, .10)
    clearing = primary + .080
    backup = normal_inverse_time(current, 600, .16)
    ax.fill_between(current / 1000, clearing, backup, color=PALE_BLUE)
    for values, color, ls, title in [
        (primary, TEAL, "--", "Primary relay"),
        (clearing, TEAL, "-", "Primary clearing"),
        (backup, GARNET, "-", "Backup relay"),
    ]:
        ax.plot(current / 1000, values, color=color, ls=ls, lw=2.5, label=title)
    for amps, offset in [(2400, .09), (4000, -.10)]:
        lower = normal_inverse_time(amps, 400, .10) + .080
        upper = normal_inverse_time(amps, 600, .16)
        x = amps / 1000
        arrow(ax, (x, lower), (x, upper), BLUE, "<->", mutation_scale=11, lw=1.7)
        ax.text(x + offset, (lower + upper) / 2, f"{upper - lower:.3f} s",
                color=BLUE, ha="left" if offset > 0 else "right", va="center", fontsize=13,
                bbox={"facecolor": "white", "edgecolor": "none", "pad": 2})
    ax.set(xlim=(1.2, 4.18), ylim=(.24, 1.73), xticks=[1.2, 1.6, 2.0, 2.4, 2.8, 3.2, 3.6, 4.0])
    ax.legend(loc="upper right", fontsize=12)
    return fig


def overlapping_protection_zones():
    fig, ax = diagram()
    y = 2.5
    for x, right, bottom, top, color, fill, title, tx, ty in [
        (.46, 6.58, 2.03, 3.88, BLUE, PALE_BLUE, "Bus zone", 2.22, 3.52),
        (3.42, 9.54, 1.12, 2.98, TEAL, "#e2f3ef", "Line zone", 7.96, 1.52),
    ]:
        ax.fill_between([x, right], bottom, top, facecolor=fill, alpha=.65, zorder=0)
        ax.plot([x, right, right, x, x], [bottom, bottom, top, top, bottom], "--",
                color=color, lw=1.75, zorder=1)
        label(ax, tx, ty, title, color=color, weight="bold")
    wire(ax, [(1.06, y), (9.06, y)])
    wire(ax, [(1.17, y - .36), (1.17, y + .36)], BLUE)
    label(ax, 1.61, 2.82, "Bus", color=BLUE, fontsize=13)
    label(ax, 8.60, 2.82, "Line", color=TEAL, fontsize=13)
    for x, color, name, fill in [(3.42, TEAL, "Line-zone CT", "none"), (6.58, BLUE, "Bus-zone CT", "#f5f9fa")]:
        ax.add_patch(Circle((x, y), .171, facecolor="white", edgecolor=color, lw=2.3, zorder=4))
        label(ax, x, 3.21, name, color=color, fontsize=12,
              bbox={"facecolor": fill, "edgecolor": "none", "pad": 1.8})
    box(ax, 4.71, y - .29, .58, .58, "CB", PAPER, fontsize=12)
    arrow(ax, (3.42, 1.58), (6.58, 1.58), GARNET, "<->", lw=1.8)
    label(ax, 5, 1.83, "Overlap", color=GARNET, fontsize=13)
    label(ax, 5, .65, "Each zone is bounded by its own CT", color=MUTED, fontsize=13)
    return fig


def bus_differential_restraint():
    fig, ax = plot("Restraint current (A)", "Differential operating current (A)")
    x = np.linspace(0, 20, 300)
    threshold = np.maximum(.5, .30 * x)
    ax.fill_between(x, threshold, 11.8, color=PALE_RED, label="Trip region")
    ax.plot(x, threshold, color=GARNET, lw=2.3, label="Classroom threshold")
    for px, py, text, xy, color in [
        (10, 10, "Internal fault", (11.1, 10.2), GARNET),
        (16, 2, "External, CT error", (9.0, 2.0), TEAL),
        (18, 0, "External, ideal CTs", (11.1, .55), BLUE),
    ]:
        ax.scatter([px], [py], color=color, s=65, zorder=5, clip_on=False)
        ax.annotate(text, (px, py), xy, color=color, fontsize=13,
                    arrowprops={"arrowstyle": "-", "color": color, "lw": 1.05})
    ax.set(xlim=(0, 20), ylim=(0, 11.8), xticks=[0, 4, 8, 12, 16, 20], yticks=np.arange(0, 12, 2))
    ax.legend(loc="upper left", fontsize=12)
    return fig


def feeder_topologies():
    fig, ax = diagram()
    label(ax, 1.05, 3.57, "Radial", weight="bold")
    label(ax, 1.05, 1.57, "Loop", weight="bold")
    wire(ax, [(2.20, 3.57), (8.38, 3.57)], GARNET)
    wire(ax, [(2.20, 1.70), (5.43, 1.70)], GARNET)
    wire(ax, [(6.12, 1.70), (8.38, 1.70), (8.38, .59), (2.20, .59), (2.20, 1.70)], TEAL)
    ax.scatter([2.20, 4.1, 6.19, 8.38], [3.57] * 4, color=GARNET, s=45, zorder=3)
    ax.scatter([5.43, 6.12], [1.70] * 2, facecolor="white", edgecolor=INK, s=45, zorder=3)
    ax.scatter([2.20], [1.70], color=GARNET, s=50, zorder=3)
    label(ax, 5.77, 2.33, "Normally open point")
    label(ax, 2.33, 4.20, "Substation")
    label(ax, 8.45, 4.20, "End load")
    return fig


def receiving_end_compensation():
    fig, ax = diagram()
    wire(ax, [(0.46, 3.07), (9.54, 3.07)], GARNET)
    box(ax, .34, 2.59, 2.2, 0.96, "Substation", PALE_RED)
    box(ax, 3.34, 2.59, 2.18, 0.96, r"$3 + j6\ \Omega$")
    box(ax, 7.48, 2.59, 2.18, 0.96, "Load", PALE_BLUE)
    ax.scatter([6.55], [3.07], color=TEAL, s=50, zorder=4)
    wire(ax, [(6.55, 3.07), (6.55, 1.85)], TEAL)
    wire(ax, [(6.26, 1.85), (6.84, 1.85)], TEAL)
    wire(ax, [(6.26, 1.65), (6.84, 1.65)], TEAL)
    wire(ax, [(6.55, 1.65), (6.55, 1.21)], TEAL)
    for y, half in [(1.21, 0.24), (1.07, 0.16), (0.93, 0.08)]:
        wire(ax, [(6.55 - half, y), (6.55 + half, y)], TEAL)
    label(ax, 8.05, 1.76, "Shunt capacitor", color=TEAL)
    label(ax, 4.88, 4.10, r"Feeder carries net $Q_{load}-Q_c$ to the receiving bus")
    return fig


def residential_feeder_service():
    fig, ax = diagram()
    for x, width, name, fill in [
        (.14, 2.55, "Substation\n138 / 13.8 kV", PALE_BLUE),
        (3.25, 2.65, "Primary feeder\n13.8 kV line-to-line", PAPER),
        (6.45, 3.40, "Service transformer\n7.97 kV phase to neutral", PALE_BLUE),
    ]:
        box(ax, x, 3.64, width, 1.00, name, fill, fontsize=13)
    arrow(ax, (2.73, 4.14), (3.18, 4.14), BLUE)
    arrow(ax, (5.95, 4.14), (6.38, 4.14), BLUE)
    label(ax, 5.00, 3.03, "Service transformer secondary", color=INK, weight="bold")
    upper, neutral, lower, x = 2.36, 1.44, .52, 3.26
    for y, name, color in [
        (upper, "Line 1 (+120 V)", GARNET),
        (neutral, "Neutral (center tap)", MUTED),
        (lower, "Line 2 (−120 V)", BLUE),
    ]:
        wire(ax, [(x, y), (6.30, y)], color)
        ax.scatter([6.30], [y], color=color, s=49, zorder=3)
        ax.text(6.56, y, name, va="center", color=color, fontsize=14)
    t = np.linspace(0, 1, 141)
    ax.plot(x - .20 * np.abs(np.sin(6 * np.pi * t)), lower + (upper - lower) * t, color=INK, lw=2.1)
    ax.scatter([x], [neutral], color=INK, s=33, zorder=3)
    arrow(ax, (1.33, lower), (1.33, upper), TEAL, "<->", lw=1.7)
    label(ax, .74, neutral, "240 V", color=TEAL, fontsize=14, weight="bold")
    return fig


def feeder_voltage_profile():
    fig, ax = plot("Distance from substation (% of feeder length)", "Line-to-line voltage (kV)")
    for q, color, style, name, offset in [
        (.50, GARNET, "--", "No bank on feeder", .005),
        (.20, TEAL, "-", "0.30 Mvar at load", .022),
    ]:
        end = 13.8 - (3 * 1 + 6 * q) / 13.8
        ax.plot([0, 100], [13.8, end], color=color, ls=style, lw=2.6, label=name)
        ax.scatter([100], [end], color=color, s=51, zorder=4)
        ax.text(101.7, end + offset, f"{end:.3f} kV", va="center", color=color, fontsize=12)
    ax.set(xlim=(0, 122), ylim=(13.30, 13.86), xticks=[0, 20, 40, 60, 80, 100])
    ax.legend(loc="upper right", fontsize=12)
    return fig


def uniform_feeder_reactive_flow():
    fig, ax = plot("Distance from substation (km)", "Reactive flow toward feeder end (Mvar)")
    ax.axhline(0, color=MUTED, lw=1.35, zorder=1)
    ax.plot([0, 15], [1.2, 0], color=GARNET, ls="--", lw=2.1, label="Without capacitor", zorder=3)
    ax.plot([0, 10], [.4, -.4], color=TEAL, lw=2.7, label="With 0.80 Mvar bank", zorder=2)
    ax.plot([10, 15], [.4, 0], color=TEAL, lw=2.7, zorder=2)
    ax.fill_between([5, 10], [0, -.4], 0, color="#e2f3ef")
    ax.vlines(10, -.4, .4, lw=1.5, ls=":", color=TEAL)
    ax.scatter([10, 10], [-.4, .4], color=TEAL, s=45, zorder=4)
    ax.annotate("Bank at 10 km", (10, .4), (10.62, .72), color=BLUE, fontsize=13,
                arrowprops={"arrowstyle": "-", "color": BLUE, "lw": 1.2})
    ax.annotate("Flow toward substation", (7.5, -.12), (2.10, -.40), color=TEAL, fontsize=12,
                arrowprops={"arrowstyle": "-", "color": TEAL, "lw": 1.0})
    ax.set(xlim=(0, 15.3), ylim=(-.52, 1.31), xticks=[0, 2.5, 5, 7.5, 10, 12.5, 15])
    ax.legend(loc="upper right", fontsize=12)
    return fig


def feeder_tie_restoration():
    fig, ax = diagram()
    left, right = 1.63, 8.45
    first, second, tie = 2.36, 4.76, 7.70
    for y, normal, title in [(3.53, True, "Normal: Source A supplies both sections"),
                             (1.08, False, "After isolation: Source B restores the healthy section")]:
        label(ax, 5.0, y + .96, title, weight="bold", fontsize=14)
        x, color = left, BLUE
        for switch, closed, next_color in [(first, normal, GARNET if not normal else BLUE),
                                            (second, normal, TEAL if not normal else BLUE),
                                            (tie, not normal, TEAL)]:
            a, b = switch - .17, switch + .17
            wire(ax, [(x, y), (a, y)], color)
            wire(ax, [(a, y), (b, y if closed else y + .24)], color)
            ax.scatter([a, b], [y, y], facecolors="white", edgecolors=MUTED, s=29, lw=1.4, zorder=4)
            x, color = b, next_color
        wire(ax, [(x, y), (right, y)], color)
        box(ax, .08, y - .32, 1.55, .64, "Source A", PALE_BLUE, fontsize=13)
        box(ax, right, y - .32, 1.46, .64, "Source B", PAPER, fontsize=13)
        label(ax, 3.55, y - .48, "Section 1" if normal else "Faulted / isolated",
              color=BLUE if normal else GARNET, fontsize=13)
        label(ax, 6.11, y - .48, "Section 2" if normal else "Healthy / restored",
              color=BLUE if normal else TEAL, fontsize=13)
        label(ax, tie, y - .48, "Tie open" if normal else "Tie closed", color=MUTED, fontsize=12)
        if normal:
            arrow(ax, (2.02, y + .39), (6.63, y + .39), BLUE)
        else:
            ax.scatter([3.55], [y], marker="x", color=GARNET, s=128, lw=2.6, zorder=5)
            arrow(ax, (8.17, y + .39), (5.09, y + .39), TEAL)
    return fig


def feeder_customer_interruptions():
    fig, ax = plot("Time since interruption (minutes)", "Customers interrupted")
    ax.fill_between([15, 90], 200, 600, color=PALE_BLUE)
    ax.step([0, 15, 90, 98], [600, 200, 0, 0], where="post", color=TEAL, lw=2.8, label="Healthy section transferred")
    ax.step([0, 90, 98], [600, 0, 0], where="post", color=GARNET, ls="--", lw=2.3, label="No transfer")
    label(ax, 54, 405, "30,000 customer-minutes\nof interruption avoided", color=BLUE, fontsize=13)
    ax.annotate("400 restored", (15, 218), (18.0, 105), color=TEAL, fontsize=12,
                arrowprops={"arrowstyle": "-", "color": TEAL, "lw": 1.0})
    ax.set(xlim=(0, 98), ylim=(-10, 740), xticks=[0, 15, 30, 45, 60, 75, 90], yticks=[0, 200, 400, 600])
    ax.legend(loc="upper right", ncols=2, fontsize=11)
    return fig


LOAD_FLOW_BRANCHES = {(0, 1): .02 + .06j, (0, 2): .08 + .24j, (1, 2): .06 + .18j}


def load_flow_three_bus():
    fig, ax = diagram()
    for a, b in [
        ((2.35, 3.52), (7.65, 3.52)),
        ((1.54, 3.14), (4.20, 1.30)),
        ((8.46, 3.14), (5.80, 1.30)),
    ]:
        wire(ax, [a, b], BLUE)
    for x, y, text in [(.73, 3.14, "Bus 1"), (7.65, 3.14, "Bus 2"), (4.19, .53, "Bus 3")]:
        box(ax, x, y, 1.62, .77, text, PALE_BLUE)
    for (i, j), (x, y) in zip(LOAD_FLOW_BRANCHES, [(5, 4.10), (2.10, 1.67), (7.91, 1.67)]):
        z = LOAD_FLOW_BRANCHES[i, j]
        text = rf"$z_{{{i + 1}{j + 1}}} = {z.real:.2f}+j{z.imag:.2f}$"
        label(ax, x, y, text, color=INK, fontsize=14)
    label(ax, 5, .14, "Series impedances in per unit; no shunts", color=MUTED, fontsize=12)
    return fig


def load_flow_bus_specifications():
    fig, ax = diagram()
    label(ax, 3.92, 4.43, "Specified", color=BLUE, weight="bold")
    label(ax, 7.78, 4.43, "Calculated", color=TEAL, weight="bold")
    for y, bus, specified, calculated in [
        (3.54, "1  Slack", r"$|V_1| = 1.04,\ \theta_1 = 0^\circ$", r"$P_1,\ Q_1$"),
        (2.54, "2  PV", r"$P_2 = +0.40,\ |V_2| = 1.02$", r"$\theta_2,\ Q_2$"),
        (1.54, "3  PQ", r"$P_3 = -0.90,\ Q_3 = -0.35$", r"$\theta_3,\ |V_3|$"),
    ]:
        box(ax, .20, y - .33, 1.92, .66, bus, PALE_BLUE, fontsize=14)
        label(ax, 3.92, y, specified, color=BLUE)
        label(ax, 7.78, y, calculated, color=TEAL)
        ax.hlines(y - .48, .20, 9.80, color=LINE, lw=1)
    label(ax, 5, .54, "Power and voltage magnitudes are in per unit", color=MUTED, fontsize=13)
    return fig


def load_flow_newton():
    ybus = np.zeros((3, 3), dtype=complex)
    for (i, j), z in LOAD_FLOW_BRANCHES.items():
        y = 1 / z
        ybus[i, i] += y
        ybus[j, j] += y
        ybus[i, j] -= y
        ybus[j, i] -= y
    target = np.array([.4, -.9, -.35])
    x = np.array([0., 0., 1.])
    states, residuals = [], []
    for _ in range(9):
        angle = np.r_[0, x[:2]]
        voltage = np.array([1.04, 1.02, x[2]]) * np.exp(1j * angle)
        current = ybus @ voltage
        power = voltage * current.conjugate()
        mismatch = target - np.r_[power.real[1:], power.imag[2]]
        norm = np.linalg.norm(mismatch, ord=np.inf)
        states.append(x.copy())
        residuals.append(norm)
        if norm < 1e-8:
            return voltage, np.array(states), np.array(residuals)

        # Differentiate V * conj(Ybus V) through the two angles and |V3|.
        dv = np.zeros((3, 3), dtype=complex)
        dv[1, 0], dv[2, 1], dv[2, 2] = 1j * voltage[1], 1j * voltage[2], np.exp(1j * angle[2])
        dpower = dv * current.conjugate()[:, None] + voltage[:, None] * (ybus @ dv).conjugate()
        jacobian = np.vstack((dpower.real[1:], dpower.imag[2]))
        x += np.linalg.solve(jacobian, mismatch)
    raise ValueError("The ELCT 751 three-bus case did not converge")


def load_flow_newton_voltage():
    _, states, _ = load_flow_newton()
    fig, ax = plot("Newton updates completed", "Bus 3 voltage magnitude (p.u.)")
    updates = np.arange(len(states))
    vals = states[:, 2]
    ax.plot(updates, vals, "o-", color=TEAL, lw=2.8, markersize=6)
    ax.axhline(vals[-1], color=MUTED, ls=":", lw=1.5, label="Converged voltage")
    for step, offset in [(0, (12, -5)), (1, (5, 16)), (4, (-7, 17))]:
        ax.annotate(f"{vals[step]:.5f}", (step, vals[step]), offset, textcoords="offset points",
                    ha="right" if step == 4 else "left", color=TEAL, fontsize=13)
    ax.set(xlim=(-.10, 4.13), ylim=(.949, 1.006), xticks=updates)
    ax.legend(loc="upper right", fontsize=12)
    return fig


def load_flow_newton_mismatch():
    _, _, residuals = load_flow_newton()
    fig, ax = plot("Newton updates completed", "Maximum absolute mismatch (p.u.)")
    updates = np.arange(len(residuals))
    ax.semilogy(updates, np.maximum(residuals, 1e-15), "o-", color=BLUE, lw=2.8, markersize=6,
                label="Maximum of |ΔP₂|, |ΔP₃|, |ΔQ₃|")
    ax.axhline(1e-8, color=GARNET, ls="--", lw=1.7, label="Tolerance")
    ax.annotate("Still above tolerance", (3, residuals[3]), (1.58, 5e-10), color=GARNET, fontsize=13,
                arrowprops={"arrowstyle": "-", "color": GARNET, "lw": 1.1})
    ax.annotate("Converged", (4, max(residuals[-1], 1e-15)), (3.12, 1e-13), color=BLUE, fontsize=13,
                arrowprops={"arrowstyle": "-", "color": BLUE, "lw": 1.1})
    ax.set(xlim=(-.10, 4.15), ylim=(3e-16, 5), xticks=updates,
           yticks=[1e0, 1e-3, 1e-6, 1e-8, 1e-12, 1e-15])
    ax.legend(loc="upper right", fontsize=12)
    return fig


def load_flow_branch_audit():
    voltage, _, _ = load_flow_newton()
    z = LOAD_FLOW_BRANCHES[0, 2]
    current = (voltage[0] - voltage[2]) / z
    values = [(voltage[0] * current.conjugate()).real, (voltage[2] * current.conjugate()).real,
              np.angle(voltage[0] / voltage[2]) / z.imag]
    fig, ax = plot("Real power (p.u.)", "")
    names = ["AC sent at bus 1", "AC delivered at bus 3", "Lossless angle shortcut"]
    bars = ax.barh(names, values, color=[GARNET, TEAL, BLUE], height=.46)
    ax.bar_label(bars, fmt="%.5f", padding=4, fontsize=13)
    ax.set(xlim=(0, .50))
    ax.invert_yaxis()
    ax.yaxis.grid(False)
    return fig


ESTIMATION_X12, ESTIMATION_X23, ESTIMATION_X13 = .25, .25, .50
ESTIMATION_H = np.array([[-1 / ESTIMATION_X12, 0], [1 / ESTIMATION_X23, -1 / ESTIMATION_X23],
                         [0, -1 / ESTIMATION_X13], [0, 1]])
ESTIMATION_Z = np.array([.204, .196, .199, -.101])
ESTIMATION_SIGMA = np.array([.010, .020, .020, .004])


def fit_state_estimation(readings):
    scaled = ESTIMATION_H / ESTIMATION_SIGMA[:, None]
    state, *_ = np.linalg.lstsq(scaled, readings / ESTIMATION_SIGMA, rcond=None)
    return state, readings - ESTIMATION_H @ state


def state_estimation_measurement_network():
    fig, ax = diagram()
    for start, end, x, y, caption in [
        ((2.55, 3.57), (7.45, 3.57), 5.00, 4.03, rf"$P_{{12}},\ X_{{12}}={ESTIMATION_X12:.2f}$"),
        ((1.52, 3.19), (4.07, 1.49), 2.01, 1.73, rf"$P_{{13}},\ X_{{13}}={ESTIMATION_X13:.2f}$"),
        ((8.48, 3.19), (5.93, 1.49), 7.98, 1.73, rf"$P_{{23}},\ X_{{23}}={ESTIMATION_X23:.2f}$"),
    ]:
        a, b = np.array(start), np.array(end)
        wire(ax, [start, end], MUTED)
        arrow(ax, a + .32 * (b - a), a + .68 * (b - a), BLUE)
        label(ax, x, y, caption, color=BLUE, fontsize=15)
    box(ax, .30, 3.19, 2.25, .76, "Bus 1\nAngle reference", PALE_BLUE, fontsize=13)
    box(ax, 7.45, 3.19, 2.06, .76, "Bus 2", PALE_BLUE, fontsize=14)
    box(ax, 4.07, .73, 1.86, .76, "Bus 3", PALE_BLUE, fontsize=14)
    ax.vlines(5, .43, .71, color=TEAL, linestyles=":", lw=1.7)
    label(ax, 5, .24, "Synchronized angle meter at bus 3", color=TEAL, fontsize=14, weight="semibold")
    return fig


def state_estimation_wls_contours():
    center, _ = fit_state_estimation(ESTIMATION_Z)
    fig, ax = plot("Bus 2 angle (mrad)", "Bus 3 angle (mrad)")
    mrad = 1000 * center
    x = np.linspace(mrad[0] - 15, mrad[0] + 15, 200)
    y = np.linspace(mrad[1] - 16, mrad[1] + 16, 200)
    xx, yy = np.meshgrid(x, y)
    delta = (np.stack([xx, yy], axis=-1) - mrad) / 1000
    scaled = ESTIMATION_H / ESTIMATION_SIGMA[:, None]
    rise = np.sum((delta @ scaled.T)**2, axis=-1)
    contours = ax.contour(xx, yy, rise, levels=[1, 4, 9, 16], colors=BLUE, linewidths=1.6)
    ax.clabel(contours, fmt="%d", fontsize=11, inline=True)
    ax.scatter(*mrad, color=GARNET, s=74, zorder=4, label="Weighted least-squares estimate")
    ax.legend(loc="upper right", fontsize=12)
    ax.set(xlim=(x[0], x[-1]), ylim=(y[0], y[-1]))
    return fig


def state_estimation_observability():
    fig, axes = plt.subplots(1, 2, figsize=(8.8, 4.8), layout="constrained", sharey=True)
    theta2 = ESTIMATION_Z[0] / ESTIMATION_H[0, 0] * 1000
    difference = ESTIMATION_Z[1] * ESTIMATION_X23 * 1000
    domain = np.array([-78, -24])
    for ax, title in zip(axes, ["Duplicate 1–2 readings: rank 1", "Add 2–3 flow: rank 2"]):
        ax.axvline(theta2, color=BLUE, lw=2.5, label="1–2 flow constraint")
        ax.set(title=title, xlabel="Bus 2 angle (mrad)", xlim=domain, ylim=(-130, -70),
               xticks=[-70, -50, -30], yticks=[-130, -110, -90, -70])
        ax.title.set_fontsize(13)
        ax.spines[["top", "right"]].set_visible(False)
        ax.grid(color=LINE, linewidth=.85)
        ax.set_axisbelow(True)
    axes[0].set_ylabel("Bus 3 angle (mrad)")
    axes[0].legend(loc="lower right", fontsize=9.5)
    axes[0].annotate("Any bus 3 angle", (theta2, -93), (-75, -80), color=BLUE, fontsize=11,
                     arrowprops={"arrowstyle": "-", "color": BLUE, "lw": 1})
    axes[1].plot(domain, domain - difference, color=TEAL, ls="--", lw=2.5, label="2–3 flow constraint")
    axes[1].scatter(theta2, theta2 - difference, color=GARNET, s=63, zorder=4)
    axes[1].annotate("One intersection", (theta2, theta2 - difference), (-49, -115), color=GARNET, fontsize=11,
                     arrowprops={"arrowstyle": "-", "color": GARNET, "lw": 1})
    axes[1].legend(loc="lower right", fontsize=9.5)
    return fig


def state_estimation_normalized_residuals():
    fig, ax = plot("", "Signed normalized residual")
    suspect = ESTIMATION_Z.copy()
    suspect[2] = .270
    q, _ = np.linalg.qr(ESTIMATION_H / ESTIMATION_SIGMA[:, None])
    # Q Qᵀ projects out the fitted component in scaled measurement space.
    residual_sd = ESTIMATION_SIGMA * np.sqrt(1 - np.sum(q**2, axis=1))
    i = np.arange(len(suspect))
    for data, offset, color, name in [
        (ESTIMATION_Z, -.18, TEAL, "Original readings"),
        (suspect, .18, GARNET, "Changed 1–3 reading"),
    ]:
        _, residuals = fit_state_estimation(data)
        bars = ax.bar(i + offset, residuals / residual_sd, width=.31, color=color, label=name)
        if offset > 0:
            ax.bar_label(bars, fmt="%+.2f", padding=3, fontsize=12, color=GARNET)
    ax.axhline(0, color=MUTED, lw=1.05)
    ax.axhline(3, color=BLUE, ls="--", lw=1.55, label="Screen: ±3")
    ax.axhline(-3, color=BLUE, ls="--", lw=1.55)
    ax.set(xlim=(-.55, 3.55), ylim=(-3.4, 4.42), xticks=i,
           xticklabels=["1–2 flow", "2–3 flow", "1–3 flow", "Bus 3 angle"])
    ax.xaxis.grid(False)
    ax.legend(loc="upper center", fontsize=11, ncols=3)
    return fig


def starter_one_line_breaker():
    fig, ax = diagram((0, 10), (.55, 4.8))
    y = 2.62
    ac_source(ax, .85, y, .31)
    wire(ax, [(1.16, y), (1.98, y)], BLUE)
    for x in (2.28, 2.62):
        ax.add_patch(Circle((x, y), .30, fill=False, edgecolor=BLUE, linewidth=2.2))
    wire(ax, [(2.92, y), (4.45, y)], BLUE)
    wire(ax, [(4.45, y), (5.10, y + .48)], GARNET)
    wire(ax, [(5.20, y), (8.75, y)], MUTED)
    ax.scatter([4.45, 5.20], [y, y], facecolors="white", edgecolors=GARNET,
               s=38, linewidths=1.6, zorder=4)
    for x, color in [(3.54, BLUE), (7.58, MUTED)]:
        ax.vlines(x, y - .46, y + .46, color=color, lw=4)
    box(ax, 8.75, y - .31, .90, .62, "Load", PALE_RED, fontsize=13)
    label(ax, .85, 3.47, "Source", color=BLUE)
    label(ax, 2.45, 1.86, "Transformer", color=BLUE)
    label(ax, 3.54, 3.49, "Bus A", color=BLUE, weight="bold")
    label(ax, 4.83, 1.82, "Open breaker", color=GARNET, weight="bold")
    label(ax, 6.39, 3.49, "Transmission\nline", color=MUTED)
    label(ax, 7.58, 1.82, "Bus B", color=MUTED, weight="bold")
    return fig


def voltage_transfer_current():
    fig, ax = plot("Line-to-line voltage (kV)", "Line current (A)")
    voltage = np.linspace(13.8, 138, 241)
    current = 10_000 / (np.sqrt(3) * voltage)
    ax.plot(voltage, current, color=BLUE, lw=3)
    ax.scatter(voltage[[0, -1]], current[[0, -1]], color=GARNET, zorder=3)
    ax.annotate("418.4 A at 13.8 kV", (13.8, current[0]), xytext=(23, 414), color=GARNET)
    ax.annotate("41.8 A at 138 kV", (138, current[-1]), xytext=(135, 83), ha="right", color=GARNET)
    ax.set(xlim=(8, 145), ylim=(0, 465))
    return fig


def rl_branch_power():
    fig, ax = plot("Time (voltage cycles)", "Branch power (kW)")
    t = np.linspace(0, 1, 401)
    p = (100 ** 2 / 10) / 1000
    q = (100 ** 2 / 3.77) / 1000
    ax.plot(t, p * (1 + np.cos(4 * np.pi * t)), color=GARNET, lw=2.8, label="Resistor")
    ax.plot(t, q * np.sin(4 * np.pi * t), color=TEAL, lw=2.8, label="Inductor")
    ax.axhline(p, color=GARNET, lw=1.4, ls="--", label="Resistor average")
    ax.axhline(0, color=MUTED, lw=1.4)
    ax.set(xlim=(0, 1), ylim=(-3.1, 3.75), xticks=[0, .25, .5, .75, 1])
    ax.legend(loc="upper center", ncols=3, fontsize=12.5)
    return fig


def motor_bank_power_triangle():
    fig, ax = plot("Real power (kW)", "Reactive power (kvar)")
    p, q = 535, 234.6
    arrow(ax, (0, 0), (p, q), GARNET)
    arrow(ax, (0, 0), (p, 0), TEAL)
    ax.vlines(p, 0, q, color=BLUE, lw=2.4, ls="--")
    ax.text(128, 123, "Before: 584.2 kVA", color=GARNET)
    ax.text(124, 17, "After: 535 kVA", color=TEAL)
    ax.text(527, 255, "234.6 kvar", color=BLUE, ha="right")
    ax.set(xlim=(0, 595), ylim=(-9, 290), yticks=[0, 50, 100, 150, 200, 250])
    return fig


def three_zone_conversion():
    fig, ax = diagram()
    for x, zone, voltage, impedance in [(0.3, 1, 240, "1.92"), (3.85, 2, 480, "7.68"), (7.4, 3, 120, "0.48")]:
        box(ax, x, 1.65, 2.3, 1.7, f"Zone {zone}\n{voltage} V\n{impedance} Ω", PALE_BLUE)
    arrow(ax, (2.6, 2.5), (3.85, 2.5))
    arrow(ax, (6.15, 2.5), (7.4, 2.5))
    label(ax, 3.24, 3.06, "T1: ×2")
    label(ax, 6.76, 3.06, "T2: ÷4")
    label(ax, 5, 4.2, "Common power base: 30 kVA", weight="semibold")
    label(ax, 5, .8, "Voltage and impedance bases differ by zone")
    return fig


def fault_contributions():
    fig, ax = plot("Initial symmetrical current (p.u.)", "")
    g, m = 1.05 / .15, 1.05 / .505
    ax.barh(0, g, color=BLUE, height=.54)
    ax.barh(0, m, left=g, color=TEAL, height=.54)
    label(ax, g / 2, 0, f"Generator\n{g:.3f} p.u.", color="white", weight="semibold")
    label(ax, g + m / 2, 0, f"Motor\n{m:.3f} p.u.", color="white", weight="semibold", fontsize=13)
    label(ax, g + m, .49, f"Total: {g + m:.3f} p.u.", weight="semibold")
    ax.set(xlim=(0, 10.4), ylim=(-.73, .77), yticks=[], xticks=[0, 2, 4, 6, 8, 10])
    ax.spines["left"].set_visible(False)
    return fig


def open_phase_sequence():
    fig, ax = plot("Sequence and phasor angle", "Current magnitude (A)")
    a = np.exp(2j * np.pi / 3)
    ib_open = np.array([10, 0, 10 * a])
    seq = np.array([[1, 1, 1], [1, a, a ** 2], [1, a ** 2, a]]) @ ib_open / 3
    values = np.abs(seq)
    bars = ax.bar(["Zero\n+60°", "Positive\n0°", "Negative\n−60°"], values, color=[BLUE, TEAL, GARNET], width=.5)
    ax.bar_label(bars, labels=[f"{value:.3f} A" for value in values], padding=4, weight="semibold")
    ax.set(ylim=(0, 8))
    ax.xaxis.grid(False)
    return fig


UNSYMMETRICAL_BASE_KA = 100 / (np.sqrt(3) * 13.8)
BUS2_X1, BUS2_X2, BUS2_X0 = .13893, .14562, .25


def bus2_fault_sequence_paths():
    fig, ax = diagram()
    for y, name, motor, line, result, color in [
        (4.19, "Positive", r"$j0.20$", r"$j0.455$", r"$j0.13893$", TEAL),
        (2.61, "Negative", r"$j0.21$", r"$j0.475$", r"$j0.14562$", BLUE),
        (1.03, "Zero", r"$j(0.10 + 3\times0.05)$", None, r"$j0.250$", GARNET),
    ]:
        left, right = 2.35, 7.55
        top, bottom = y + .35, y - .35
        wire(ax, [(left, bottom), (left, top), (right, top), (right, bottom)])
        label(ax, 1.09, y, name, color=color, weight="semibold")
        if line:
            wire(ax, [(left, bottom), (right, bottom)])
            box(ax, 3.22, bottom - .24, 3.52, .48, "Via line: " + line, PAPER, fontsize=13)
        else:
            wire(ax, [(left, bottom), (3.78, bottom)])
            wire(ax, [(6.15, bottom), (right, bottom)])
            ax.scatter([3.78, 6.15], [bottom, bottom], facecolor="white", edgecolor=color, s=39, zorder=5)
            label(ax, 4.97, bottom, "Delta blocks", color=color, fontsize=13)
        box(ax, 3.22, top - .24, 3.52, .48, "Motor: " + motor, PALE_BLUE, fontsize=13)
        ax.scatter([left, right], [y, y], s=43, color=MUTED, zorder=4)
        if y > 4:
            label(ax, left, y + .56, "Bus 2", fontsize=11)
            label(ax, right, y + .56, "Ref.", fontsize=11)
        label(ax, 8.75, y, result, color=color)
    label(ax, 5, .19, "Driving-point paths and equivalents (p.u.)", color=MUTED, fontsize=13)
    return fig


def ground_fault_resistance_sweep():
    fig, ax = plot("Phase-to-ground fault resistance (p.u.)", "Phase-A RMS current (kA)")
    resistance = np.linspace(0, .40, 401)
    xsum = BUS2_X0 + BUS2_X1 + BUS2_X2
    current = 3 * 1.05 * UNSYMMETRICAL_BASE_KA / np.hypot(3 * resistance, xsum)
    ax.plot(resistance, current, color=GARNET, lw=2.8)
    for x, tx, ty, name in [(0, .033, 27.0, "Bolted"), (.10, .157, 23.6, "With resistance")]:
        y = np.interp(x, resistance, current)
        ax.scatter([x], [y], s=45, color=BLUE, zorder=4)
        ax.annotate(f"{name}: {y:.2f} kA", (x, y), (tx, ty), color=BLUE,
                    arrowprops={"arrowstyle": "->", "color": BLUE}, fontsize=13)
    ax.set(xlim=(-.009, .41), ylim=(8, 28.7), xticks=[0, .10, .20, .30, .40])
    return fig


def compare_fault_phases():
    fig, ax = plot("", "Initial symmetrical RMS current (kA)")
    ag = 3 * 1.05 / (BUS2_X1 + BUS2_X2 + BUS2_X0)
    bc = np.sqrt(3) * 1.05 / (BUS2_X1 + BUS2_X2)
    i1 = 1.05 / (1j * (BUS2_X1 + BUS2_X2 * BUS2_X0 / (BUS2_X2 + BUS2_X0)))
    i2 = -i1 * BUS2_X0 / (BUS2_X2 + BUS2_X0)
    i0 = -i1 - i2
    a = np.exp(2j * np.pi / 3)
    bc_ground = abs(i0 + a**2 * i1 + a * i2)
    x = np.arange(4)
    for offset, per_unit, color, title in [
        (-.27, [ag, 0, 0, ag], GARNET, "A to ground"),
        (0, [0, bc, bc, 0], TEAL, "B to C"),
        (.27, [0, bc_ground, bc_ground, abs(3 * i0)], BLUE, "B and C to ground"),
    ]:
        values = np.array(per_unit) * UNSYMMETRICAL_BASE_KA
        bars = ax.bar(x + offset, values, width=.24, color=color, label=title)
        ax.bar_label(bars, labels=[f"{v:.2f}" if v else "" for v in values], fontsize=11, padding=3)
    ax.set(xticks=x, xticklabels=["Phase A", "Phase B", "Phase C", "Ground return"], ylim=(0, 36))
    ax.xaxis.grid(False)
    ax.legend(loc="upper center", ncols=3, fontsize=11)
    return fig


def ground_fault_remote_voltages():
    fig, ax = plot("", "Line-to-ground voltage (p.u.)")
    a = np.exp(2j * np.pi / 3)
    i = -1j * 1.05 / (.05 + .11565 + .12781)
    x = np.arange(3)
    for offset, impedances, color, title in [
        (-.18, [.05, .11565, .12781], GARNET, "Bus 1: faulted"),
        (.18, [0, .04580, .05212], BLUE, "Bus 2: remote"),
    ]:
        v0, v1, v2 = np.array([0, 1.05, 0]) - 1j * np.array(impedances) * i
        values = np.abs([v0 + v1 + v2, v0 + a**2 * v1 + a * v2, v0 + a * v1 + a**2 * v2])
        bars = ax.bar(x + offset, values, width=.33, color=color, label=title)
        for bar, value in zip(bars, values):
            inside = value > .9
            ax.text(bar.get_x() + bar.get_width() / 2,
                    value - .041 if inside else value + .027,
                    f"{value:.3f}" if value > 1e-6 else "0",
                    ha="center", va="top" if inside else "bottom", color="white" if inside else INK)
    ax.axhline(1.05, color=MUTED, lw=1.4, ls="--", label="Prefault: 1.05 p.u.")
    ax.set(xticks=x, xticklabels=["Phase A", "Phase B", "Phase C"],
           ylim=(0, 1.39), yticks=[0, .25, .50, .75, 1, 1.25])
    ax.xaxis.grid(False)
    ax.legend(loc="upper center", ncols=3, fontsize=11)
    return fig


def classical_machine_model():
    fig, ax = diagram()
    box(ax, .32, 1.65, 2.65, 1.65, "Generator\ninternal voltage\n" + r"$E' \,\angle\delta$", PALE_RED)
    box(ax, 3.84, 1.9, 2.32, 1.15, "Transfer\nreactance X")
    box(ax, 7.03, 1.65, 2.65, 1.65, "Infinite bus\nfixed voltage\n" + r"$V\,\angle 0$", PALE_BLUE)
    arrow(ax, (2.97, 2.48), (3.84, 2.48))
    arrow(ax, (6.16, 2.48), (7.03, 2.48))
    label(ax, 5, 4.06, "Classical lossless machine model", weight="semibold")
    label(ax, 5, .86, r"$P_e = E'V\sin\delta / X$")
    return fig


LECTURE_PRE, LECTURE_FAULT, LECTURE_POST = 2.4638, .9152, 2.1353


def prefault_power_angle():
    fig, ax = plot("Electrical angle (degrees)", "Power (p.u.)")
    d = np.linspace(0, 180, 361)
    d0 = np.rad2deg(np.arcsin(1 / LECTURE_PRE))
    ax.plot(d, LECTURE_PRE * np.sin(np.deg2rad(d)), color=BLUE, label="Electrical output", lw=2.8)
    ax.axhline(1, color=GARNET, ls="--", lw=1.6, label="Mechanical input")
    for angle, text, x, y, color in [
        (d0, "Restoring: 23.95°", 38, .42, TEAL),
        (180 - d0, "Unstable: 156.05°", 99, .39, GARNET),
    ]:
        ax.scatter([angle], [1], color=color, s=45, zorder=5)
        ax.annotate(text, (angle, 1), (x, y), color=color, fontsize=13,
                    arrowprops={"arrowstyle": "->", "color": color})
    ax.set(xlim=(0, 180), ylim=(0, 2.95), xticks=[0, 30, 60, 90, 120, 150, 180])
    ax.legend(loc="upper center", ncols=2, fontsize=12)
    return fig


def line_opening_equal_area():
    fig, ax = plot("Electrical angle (degrees)", "Power (p.u.)")
    d0 = np.arcsin(1 / LECTURE_PRE)
    du = np.pi - np.arcsin(1 / LECTURE_POST)
    dc = np.arccos((du - d0 + LECTURE_POST * np.cos(du) - LECTURE_FAULT * np.cos(d0)) /
                   (LECTURE_POST - LECTURE_FAULT))
    d = np.linspace(0, np.pi, 401)
    for maximum, title, color, style in [
        (LECTURE_PRE, "Prefault", BLUE, "--"),
        (LECTURE_FAULT, "Fault-on", GARNET, "-."),
        (LECTURE_POST, "Postfault", TEAL, "-"),
    ]:
        ax.plot(np.rad2deg(d), maximum * np.sin(d), lw=2.5, color=color, ls=style, label=title)
    x = np.linspace(d0, dc)
    ax.fill_between(np.rad2deg(x), LECTURE_FAULT * np.sin(x), 1, color=GARNET, alpha=.20)
    x = np.linspace(dc, du)
    ax.fill_between(np.rad2deg(x), 1, LECTURE_POST * np.sin(x), color=TEAL, alpha=.25)
    ax.axhline(1, color=MUTED, ls=":", lw=1.7, label="Mechanical")
    ax.vlines(np.rad2deg([dc, du]), 0, [LECTURE_POST * np.sin(dc), 1], ls=":", color=MUTED, lw=1.4)
    label(ax, 41, .76, r"$A_1$", color=GARNET, weight="semibold")
    label(ax, 127, 1.31, r"$A_2$", color=TEAL, weight="semibold")
    label(ax, 98, .19, "113.5° critical", color=INK, fontsize=12)
    label(ax, 137, .19, "152.07° upper", color=INK, fontsize=12)
    ax.set(xlim=(0, 180), ylim=(0, 2.95), xticks=[0, 30, 60, 90, 120, 150, 180])
    ax.legend(loc="upper center", ncols=4, fontsize=11)
    return fig


def switched_rotor_trace(clearing_deg, dt):
    omega = 2 * np.pi * 60
    target = np.deg2rad(clearing_deg)

    def derivative(state, maximum):
        angle, speed = state
        return np.array([speed, omega * (1 - maximum * np.sin(angle)) / (6 * (1 + speed / omega))])

    def step(state, h, maximum):
        first = derivative(state, maximum)
        last = derivative(state + h * first, maximum)
        return state + h * (first + last) / 2

    state = np.array([np.arcsin(1 / LECTURE_PRE), 0.])
    times, states, cleared = [0.], [state], None
    for end in np.arange(dt, .85 + dt / 2, dt):
        start = times[-1]
        maximum = LECTURE_FAULT if cleared is None else LECTURE_POST
        next_state = step(state, end - start, maximum)
        if cleared is None and next_state[0] >= target:
            # Land on the clearing angle before integrating the rest of the step.
            lo, hi = 0., end - start
            for _ in range(30):
                h = (lo + hi) / 2
                if step(state, h, maximum)[0] < target:
                    lo = h
                else:
                    hi = h
            state = step(state, hi, maximum)
            cleared = start + hi
            times.append(cleared)
            states.append(state)
            next_state = step(state, end - cleared, LECTURE_POST)
        state = next_state
        times.append(end)
        states.append(state)
    return np.array(times), np.array(states), cleared


def modified_euler_rotor_angle():
    fig, ax = plot("Time after fault inception (s)", "Unwrapped electrical angle (degrees)")
    for clearing, name, color in [(112, "Clear at 112°", TEAL), (120, "Clear at 120°", GARNET)]:
        t, states, clear_time = switched_rotor_trace(clearing, .01)
        angle = np.rad2deg(states[:, 0])
        ax.plot(t, angle, color=color, lw=2.8, label=name)
        ax.scatter([clear_time], [clearing], color=color, s=33, zorder=5)
        if clearing == 112:
            i = np.argmax(angle)
            ax.annotate("First turn: about 142°", (t[i], angle[i]), (.44, 285), color=color,
                        fontsize=13, arrowprops={"arrowstyle": "->", "color": color})
    upper = 180 - np.rad2deg(np.arcsin(1 / LECTURE_POST))
    ax.axhline(upper, ls=":", lw=1.6, color=MUTED, label="Upper equilibrium: 152.07°")
    ax.set(xlim=(0, .85), ylim=(0, 555), xticks=np.arange(0, .9, .1))
    ax.legend(loc="upper left", fontsize=12)
    return fig


def lecture_critical_clearing():
    fig, ax = plot("Rotor angle (degrees)", "Power (p.u.)")
    pm, limit = 1, 2.4638
    initial = np.arcsin(pm / limit)
    unstable = np.pi - initial
    clearing = np.arccos(np.cos(unstable) + (pm / limit) * (unstable - initial))
    deg = np.rad2deg
    angles = np.linspace(0, np.pi, 401)
    brake = np.linspace(clearing, unstable, 121)
    ax.plot(deg(angles), limit * np.sin(angles), color=TEAL, lw=3, label="Restored electrical power")
    ax.axhline(pm, color=GARNET, lw=1.8, ls="--", label="Mechanical input")
    ax.fill_between(deg([initial, clearing]), 0, pm, color=GARNET, alpha=.22)
    ax.fill_between(deg(brake), pm, limit * np.sin(brake), color=TEAL, alpha=.25)
    ax.vlines(deg(clearing), 0, limit * np.sin(clearing), color=MUTED, lw=1.7, ls=":")
    label(ax, 55, .45, "A₁", weight="bold", color=GARNET)
    label(ax, 112, 1.57, "A₂", weight="bold", color=TEAL)
    ticks = [0, deg(initial), 60, deg(clearing), 120, deg(unstable), 180]
    ax.set(xlim=(0, 180), ylim=(0, 2.98), xticks=ticks,
           xticklabels=["0", "23.95", "60", "88.74", "120", "156.05", "180"])
    ax.legend(loc="upper center", ncols=2, fontsize=13)
    return fig


def distance_relay_locus():
    fig, ax = plot("Resistance R (Ω)", "Reactance X (Ω)")
    z_line = 4 + 20j
    for reach, title, color, style in [(.80, "Zone 1: 80%", TEAL, "-"), (1.20, "Zone 2: 120%", BLUE, "--")]:
        center = reach * z_line / 2
        ax.add_patch(Circle((center.real, center.imag), abs(center), facecolor="none",
                            edgecolor=color, linewidth=2.4, linestyle=style, label=title))
    ax.plot([0, 4.8], [0, 24], color=MUTED, ls=":", lw=2, label="Line locus")
    for fraction, title, xy in [(.6, "60% fault", (-4.7, 10.8)), (.95, "95% fault", (-5.4, 19.7))]:
        z = fraction * z_line
        ax.scatter([z.real], [z.imag], color=GARNET, s=60, zorder=4)
        ax.annotate(title, (z.real, z.imag), xy, color=GARNET, fontsize=13,
                    arrowprops={"arrowstyle": "-", "color": GARNET, "lw": 1.1})
    ax.set(xlim=(-12, 24), ylim=(-1.2, 25), xticks=[-10, 0, 10, 20])
    ax.set_aspect("equal", adjustable="box")
    ax.legend(loc="lower right", fontsize=12)
    return fig


def feeder_drop_components():
    fig, ax = plot("", "Approximate line-to-line drop (V)")
    real = 3 * 1e6 / 13_800
    reactive = 6 * np.array([.50, .20]) * 1e6 / 13_800
    x = ["Without bank", "With local bank"]
    ax.bar(x, [real] * 2, width=.5, color=BLUE, label="Real-power term")
    total = ax.bar(x, reactive, bottom=real, width=.5, color=TEAL, label="Reactive-power term")
    ax.bar_label(total, labels=[f"{real + q:.0f} V" for q in reactive], padding=4, weight="semibold")
    ax.set(ylim=(0, 550))
    ax.xaxis.grid(False)
    ax.legend(loc="upper center", ncols=2, fontsize=13)
    return fig


def early_dc_and_ac():
    fig, ax = diagram()
    ax.text(.25, 4.58, "1882: local DC service", weight="semibold", color=GARNET)
    box(ax, .25, 2.99, 2.21, .94, "Central station\n100 V DC", PALE_RED)
    arrow(ax, (2.46, 3.46), (7.34, 3.46), GARNET)
    label(ax, 4.9, 3.84, "Short, low-voltage feeder", color=GARNET)
    box(ax, 7.34, 2.99, 2.38, .94, "Nearby lamps", PALE_RED)
    ax.text(.25, 2.32, "1885–86: AC transformation", weight="semibold", color=BLUE)
    for x, width, text in [
        (.25, 1.55, "AC\nsource"), (2.14, 1.57, "Step-up\ntransformer"),
        (4.05, 1.86, "High-voltage\nfeeder"), (6.25, 1.57, "Step-down\ntransformer"),
        (8.16, 1.56, "Customer\nload"),
    ]:
        box(ax, x, .83, width, 1.02, text, PALE_BLUE, fontsize=13)
    for a, b in [(1.8, 2.14), (3.71, 4.05), (5.91, 6.25), (7.82, 8.16)]:
        arrow(ax, (a, 1.34), (b, 1.34), BLUE)
    label(ax, 5, .34, "Lower current for the same transferred power", color=BLUE)
    return fig


def generation_data():
    # EIA Monthly Energy Review, Table 7.2a. Annual series converted to TWh.
    return np.genfromtxt(GENERATION_DATA, delimiter=",", names=True)


def us_net_generation_history():
    data = generation_data()
    years, total = data["year"], data["total_twh"]
    fig, ax = plot("Year", "U.S. net generation (TWh)")
    ax.axvspan(1973, 1974.99, color=GARNET, alpha=.16)
    ax.plot(years, total, color=BLUE, lw=3)
    for year, offset, align in [(1949, (8, 45), "left"), (1972, (-7, 9), "right"), (2024, (-5, 10), "right")]:
        value = total[years == year][0]
        ax.scatter(year, value, color=BLUE, s=40, zorder=3)
        ax.annotate(f"{value:,.0f} TWh", (year, value), xytext=offset, textcoords="offset points", ha=align, color=BLUE)
    ax.annotate("1973–74 oil embargo", (1973.9, 2460), xytext=(1951, 3170), color=GARNET,
                arrowprops={"arrowstyle": "-", "color": GARNET, "lw": 1.3})
    ax.set(xlim=(1947, 2026), ylim=(0, 4800), xticks=[1949, 1960, 1972, 1989, 2000, 2010, 2024])
    return fig


def us_generation_source_trends():
    all_years = generation_data()
    data = all_years[all_years["year"] >= 1989]
    fig, ax = plot("Year", "Annual net generation (TWh)")
    for title, values, color, style in [
        ("Coal", data["coal_twh"], GARNET, "-"),
        ("Natural gas", data["gas_twh"], BLUE, "-"),
        ("Nuclear", data["nuclear_twh"], "#86530e", "--"),
        ("Wind + utility-scale solar", data["wind_twh"] + data["solar_twh"], TEAL, "-."),
    ]:
        ax.plot(data["year"], values, label=title, color=color, ls=style, lw=2.8)
    ax.set(xlim=(1989, 2024), ylim=(0, 2320), xticks=[1989, 1995, 2000, 2005, 2010, 2015, 2020, 2024])
    ax.legend(loc="lower center", bbox_to_anchor=(.5, 1.02), ncols=2, fontsize=13, frameon=False)
    return fig


def grid_interconnections_concept():
    fig, ax = diagram()
    box(ax, .36, 2.68, 2.98, 1.03, "Western\nsynchronous AC area", PALE_BLUE)
    box(ax, 6.66, 2.68, 2.98, 1.03, "Eastern\nsynchronous AC area", PALE_BLUE)
    box(ax, 3.51, .83, 2.98, 1.03, "ERCOT\nseparate AC area", PALE_RED)
    label(ax, 5, 4.29, "Three major U.S. interconnections", weight="semibold")
    arrow(ax, (3.34, 3.18), (6.66, 3.18), TEAL, style="<->", linestyle="--")
    label(ax, 5, 2.73, "Controlled DC tie", color=TEAL, fontsize=13)
    label(ax, 5, .36, "Schematic only; not all ties are shown", color=MUTED)
    return fig


def illustrative_outage_loading():
    fig, ax = plot("", "Transfer on each line (MW)")
    x = np.arange(2)
    normal = ax.bar(x - .18, [50, 50], width=.34, color=BLUE, label="Both lines in service")
    outage = ax.bar(x + .18, [0, 100], width=.34, color=GARNET, label="Line A open")
    ax.axhline(70, color=MUTED, lw=1.5, ls="--", label="Example limit: 70 MW")
    ax.bar_label(normal, labels=["50", "50"], padding=3)
    ax.bar_label(outage, labels=["", "100"], padding=3)
    ax.set(xticks=x, xticklabels=["Line A", "Line B"], ylim=(0, 131), yticks=[0, 25, 50, 75, 100, 125])
    ax.xaxis.grid(False)
    ax.legend(loc="upper center", fontsize=12, ncols=2, frameon=True)
    return fig


def pumped_storage_energy_balance():
    fig, ax = plot("", "Energy per cycle (MWh)")
    charge = ax.bar(0, 200, width=.53, color=BLUE)
    ax.bar(1, 160, width=.53, color=TEAL)
    ax.bar(1, 40, bottom=160, width=.53, color=GARNET)
    ax.bar_label(charge, labels=["200 MWh drawn"], padding=4, color=BLUE)
    label(ax, 1, 80, "160 MWh\nreturned", color="white", weight="semibold")
    label(ax, 1, 180, "40 MWh lost", color="white", weight="semibold")
    ax.set(xlim=(-.6, 1.6), ylim=(0, 234), xticks=[0, 1],
           xticklabels=["Pumping input", "Returned + lost"], yticks=[0, 50, 100, 150, 200])
    ax.xaxis.grid(False)
    return fig


def main():
    plt.rcParams.update({
        "font.size": 15, "axes.labelcolor": INK, "text.color": INK,
        "axes.edgecolor": MUTED, "xtick.color": MUTED, "ytick.color": MUTED,
    })
    figures = (
        pumped_storage, parallel_branch_current, transformer_ratio, fault_current,
        balanced_voltages, ground_fault_voltages, swing_angle, protection_timing,
        feeder_capacitor, two_bus_flow, estimated_voltage,
        study_models, hvdc_link, rms_waveform, three_phase_waveforms,
        transformer_bases, wye_voltage_difference, fault_thevenin, zbus_response,
        sequence_patterns, zero_sequence_return, ground_fault_series, fault_sequence_connections,
        equal_area_criterion, common_base_inertia, relay_trip_chain, directional_relays,
        feeder_topologies, receiving_end_compensation,
        voltage_transfer_current, rl_branch_power, motor_bank_power_triangle, three_zone_conversion,
        fault_contributions, open_phase_sequence, compare_fault_phases, classical_machine_model,
        lecture_critical_clearing, distance_relay_locus, feeder_drop_components,
        early_dc_and_ac, us_net_generation_history, us_generation_source_trends,
        grid_interconnections_concept, illustrative_outage_loading, pumped_storage_energy_balance,
        rms_phasor_projection, delivered_power_quadrant, balanced_power_sum,
        delta_line_equivalent, correction_power_triangles,
        transformer_polarity, transformer_practical_model, transformer_per_unit_sides,
        transformer_zone_current, transformer_connection_phasors, transformer_leakage_tradeoff,
        rl_fault_circuit, generator_fault_decay, generator_motor_fault_circuit,
        zbus_fault_voltages, breaker_fault_current_screen,
        reverse_phase_order, open_phase_cancellation, unbalanced_line_sequence_circuits,
        unbalanced_line_current_phasors, wye_delta_load_sequence_circuits, delta_wye_transformer_sequences,
        bus2_fault_sequence_paths, ground_fault_resistance_sweep, ground_fault_remote_voltages,
        prefault_power_angle, line_opening_equal_area, modified_euler_rotor_angle,
        ct_pickup_scaling, radial_protection_one_line, radial_time_current_coordination,
        overlapping_protection_zones, bus_differential_restraint,
        residential_feeder_service, feeder_voltage_profile, uniform_feeder_reactive_flow,
        feeder_tie_restoration, feeder_customer_interruptions,
        load_flow_three_bus, load_flow_bus_specifications, load_flow_newton_voltage,
        load_flow_newton_mismatch, load_flow_branch_audit,
        state_estimation_measurement_network, state_estimation_wls_contours,
        state_estimation_observability, state_estimation_normalized_residuals,
        starter_one_line_breaker,
    )
    by_name = {make.__name__.replace("_", "-"): make for make in figures}
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--mobile", action="store_true", help="Generate the phone-width WebP variants instead of the desktop PNGs")
    parser.add_argument("figures", nargs="*", metavar="FIGURE", help="Figure basenames to render (default: all)")
    args = parser.parse_args()
    unknown = set(args.figures) - by_name.keys()
    if unknown:
        parser.error("unknown figure(s): " + ", ".join(sorted(unknown)))
    destination = OUT
    if args.mobile:
        from elct751_mobile_figures import render_mobile
        destination = OUT / "mobile"
        manifest = OUT.parents[2] / "_data" / "elct751_mobile_figures.json"
        sizes = json.loads(manifest.read_text()) if args.figures and manifest.exists() else {}
    else:
        from elct751_desktop_figures import render_desktop
    destination.mkdir(parents=True, exist_ok=True)
    for name in args.figures or by_name:
        make = by_name[name]
        fig = make()
        if args.mobile:
            try:
                sizes[name + ".png"] = render_mobile(fig, destination / (name + ".webp"))
            except ValueError as error:
                raise ValueError(f"{name}: {error}") from error
        else:
            render_desktop(fig, destination / (name + ".png"))
        plt.close(fig)
    if args.mobile:
        manifest.write_text(json.dumps(sizes, indent=2, sort_keys=True) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
