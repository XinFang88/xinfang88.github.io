#!/usr/bin/env python3
"""Regenerate the public ELCT 751 figures from the lesson and example values."""

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch
import numpy as np


GARNET, TEAL, BLUE = "#73000a", "#00736a", "#2d5578"
INK, MUTED, LINE = "#222429", "#535a60", "#d7dee2"
PAPER, PALE_BLUE, PALE_RED = "#f7f8f9", "#eff5f8", "#f8eded"
OUT = Path(__file__).resolve().parents[1] / "assets" / "images" / "elct751"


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
    ax.text(x, y, text, ha="center", va="center", **kwargs)


def box(ax, x, y, width, height, text, fill=PAPER):
    ax.add_patch(FancyBboxPatch(
        (x, y), width, height, boxstyle="round,pad=0.03,rounding_size=0.08",
        facecolor=fill, edgecolor=LINE, linewidth=1.4,
    ))
    label(ax, x + width / 2, y + height / 2, text, weight="semibold")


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
    fig, ax = plot("Fault-on duration (cycles at 60 Hz)", "Power angle (degrees)")
    cycles = np.linspace(0, 3)
    alpha = 2 * np.pi * 60 * 1.0 / (2 * 2.0)
    angle = 10 + np.rad2deg(0.5 * alpha * (cycles / 60) ** 2)
    ax.plot(cycles, angle, color=GARNET, lw=3)
    ax.scatter([0, 3], [10, angle[-1]], color=GARNET, zorder=4)
    ax.set(xlim=(-0.05, 3.18), ylim=(9.2, 18.25), xticks=[0, 1, 2, 3])
    ax.annotate(r"Clearing: $16.75^\circ$", xy=(3, angle[-1]), xytext=(1.68, 17.65),
                arrowprops={"arrowstyle": "->", "color": GARNET}, color=GARNET)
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


def main():
    plt.rcParams.update({
        "font.size": 15, "axes.labelcolor": INK, "text.color": INK,
        "axes.edgecolor": MUTED, "xtick.color": MUTED, "ytick.color": MUTED,
    })
    OUT.mkdir(parents=True, exist_ok=True)
    for make in (
        pumped_storage, parallel_branch_current, transformer_ratio, fault_current,
        balanced_voltages, ground_fault_voltages, swing_angle, protection_timing,
        feeder_capacitor, two_bus_flow, estimated_voltage,
    ):
        fig = make()
        fig.savefig(OUT / (make.__name__.replace("_", "-") + ".png"), dpi=150)
        plt.close(fig)


if __name__ == "__main__":
    main()
