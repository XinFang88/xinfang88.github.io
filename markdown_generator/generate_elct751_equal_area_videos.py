#!/usr/bin/env python3
"""Render the two public ELCT 751 equal-area examples as portrait MP4s."""

import argparse
from dataclasses import dataclass
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory

import matplotlib
import numpy as np
from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
WIDTH, HEIGHT, FPS = 720, 1440, 24
INK, MUTED, GRID = "#222429", "#535a60", "#d7dee2"
BLUE, TEAL, GARNET = "#2d5578", "#146559", "#8b2332"
ACCELERATION, BRAKING, AVAILABLE = "#edaf8d", "#62a99c", "#d5eae5"
FONTS = Path(matplotlib.get_data_path()) / "fonts" / "ttf"
NODE_SCRIPT = """
import { pathToFileURL } from 'node:url';
const m = await import(pathToFileURL(process.argv[1]).href);
const cases = [[60, 1.5], [100, .75]].map(([angle, endTime]) => ({
  angle, endTime, ...m.simulate(m.clearingTimeForAngle(angle), {
    endTime, angleLimit: 360, includeSpeed: true
  })
}));
const power = Array.from({length: 361}, (_, degrees) => m.electricalPower(degrees));
console.log(JSON.stringify({cases, power, mechanical: m.mechanicalPower, initial: m.initialAngle, limit: m.unstableAngle}));
"""


def font(size, bold=False):
    return ImageFont.truetype(FONTS / ("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"), size)


TITLE, HEADING, LABEL, TICK = font(50, True), font(39, True), font(37), font(36)


def text(draw, x, y, value, face=LABEL, color=INK, anchor="lt"):
    bounds = draw.textbbox((x, y), value, font=face, anchor=anchor)
    if bounds[0] < 0 or bounds[2] > WIDTH or bounds[1] < 0 or bounds[3] > HEIGHT:
        raise ValueError(f"Label would be clipped: {value!r} at {bounds}")
    draw.text((x, y), value, font=face, fill=color, anchor=anchor)


def dashed(draw, start, end, color=MUTED):
    if start[1] == end[1]:
        for x in range(round(start[0]), round(end[0]), 19):
            draw.line((x, start[1], min(x + 11, end[0]), end[1]), fill=color, width=3)
    else:
        for y in range(round(start[1]), round(end[1]), 19):
            draw.line((start[0], y, end[0], min(y + 11, end[1])), fill=color, width=3)


@dataclass(frozen=True)
class Plot:
    top: int
    bottom: int
    right_value: float
    low: float
    high: float
    left_value: float = 0
    left: int = 118
    right: int = 672

    def point(self, x, y):
        return (self.left + (x - self.left_value) / (self.right_value - self.left_value) * (self.right - self.left),
                self.bottom - (y - self.low) / (self.high - self.low) * (self.bottom - self.top))

    def trace(self, draw, xs, ys, color, width=6):
        points = [self.point(x, y) for x, y in zip(xs, ys)]
        if len(points) > 1:
            draw.line(points, fill=color, width=width, joint="curve")

    def area(self, draw, start, end, upper, lower, color):
        if end <= start:
            return
        xs = np.linspace(start, end, 90)
        points = [self.point(x, upper(x)) for x in xs]
        points.extend(self.point(x, lower) for x in reversed(xs))
        draw.polygon(points, fill=color)

    def grid(self, draw, xs, ys, annotate_time=True):
        for value in xs:
            x, _ = self.point(value, self.low)
            draw.line((x, self.top, x, self.bottom), fill=GRID, width=2)
            if annotate_time:
                text(draw, x, self.bottom + 14, f"{value:g}", TICK, MUTED, "mt")
        for value in ys:
            _, y = self.point(0, value)
            draw.line((self.left, y, self.right, y), fill=GRID, width=2)
            text(draw, self.left - 10, y, f"{value:g}".replace("-", "−"), TICK, MUTED, "rm")
        draw.line((self.left, self.top, self.left, self.bottom, self.right, self.bottom), fill=MUTED, width=2)

    def marker(self, draw, x, y, color):
        px, py = self.point(x, y)
        draw.ellipse((px - 7, py - 7, px + 7, py + 7), fill=color, outline="white", width=2)


def film_times(clear, event, end):
    return np.concatenate([
        np.zeros(18), np.linspace(0, clear, 60, endpoint=False), np.full(24, clear),
        np.linspace(clear, event, 90, endpoint=False), np.full(30, event),
        np.linspace(event, end, 72, endpoint=False), np.full(36, end),
    ])


def frames(case, model):
    stable = case["stability"] == "stable"
    final_power_angle = 180 if stable else 360
    initial, limit, mechanical = (model[key] for key in ("initial", "limit", "mechanical"))
    samples = np.array(case["fault"][:-1] + case["recovery"])
    times, angles, speeds = samples.T
    clear, end = case["clearing"], times[-1]
    index = next(idx for idx, (t, angle, speed) in enumerate(samples)
                 if t > clear and (speed <= 0 if stable else angle >= limit))
    # Pause on the first turning point (zero speed) or on the 150-degree crossing.
    vals = speeds if stable else angles - limit
    event = times[index - 1] + (times[index] - times[index - 1]) * vals[index - 1] / (vals[index - 1] - vals[index])
    peak = np.interp(event, times, angles) if stable else limit
    power = Plot(267, 426, final_power_angle, -.95 if stable else -1.78, 1.83, -30 if stable else 0)
    rotor = Plot(695, 850, case["endTime"], -32 if stable else -18, 170 if stable else 395)
    speed = Plot(946, 1107, case["endTime"], -452 if stable else -72, 452 if stable else 1410)
    time_ticks = [0, .5, 1, 1.5] if stable else [0, .25, .5, .75]
    power_x = [-30, 0, 60, 120, 180] if stable else [0, 90, 180, 270, 360]
    power_y = [-.8, 0, .8, 1.6] if stable else [-1.6, 0, .8, 1.6]
    angle_y = [0, 75, 150] if stable else [0, 150, 300]
    speed_y = [-400, -200, 0, 200, 400] if stable else [0, 400, 800, 1200]
    power_samples = model["power"]
    curve_x = np.arange(power.left_value, final_power_angle + 1)

    def curve(degrees):
        return np.sign(degrees) * np.interp(np.abs(degrees), np.arange(len(power_samples)), power_samples)

    curve_y = curve(curve_x)

    for time in film_times(clear, event, end):
        image = Image.new("RGB", (WIDTH, HEIGHT), "white")
        draw = ImageDraw.Draw(image)
        angle, velocity = (np.interp(time, times, series) for series in (angles, speeds))
        stage = "Fault on" if time < clear else "Fault cleared"
        if time >= event:
            if stable:
                stage = "First swing turns" if time == event else "Rotor stays in step"
            else:
                stage = f"Crosses {limit:.0f}°" if time == event else "Angle keeps advancing"
        text(draw, 30, 28, "Stable first swing" if stable else "Loss of synchronism", TITLE)
        text(draw, 30, 94, f"Clearing: {case['angle']}° at {clear:.3f} s")
        draw.rectangle((0, 140, WIDTH, 199), fill="#f1f5f4")
        text(draw, 30, 151, stage, LABEL, TEAL if time >= clear else GARNET)
        text(draw, 690, 151, f"{time:.3f} s", LABEL, INK, "rt")

        text(draw, 30, 215, "Power (p.u.)", HEADING)
        dashed(draw, (369, 233), (411, 233))
        text(draw, 425, 218, f"Mechanical: {mechanical:g}", TICK, MUTED)
        power.area(draw, case["angle"], limit, curve, mechanical, AVAILABLE)
        power.area(draw, initial, min(angle, case["angle"]) if time < clear else case["angle"],
                   lambda _: mechanical, 0, ACCELERATION)
        if time >= clear:
            used = peak if time >= event else angle
            power.area(draw, case["angle"], used, curve, mechanical, BRAKING)
        power.grid(draw, power_x, power_y)
        dashed(draw, power.point(power.left_value, mechanical), power.point(final_power_angle, mechanical))
        power.trace(draw, curve_x, curve_y, BLUE)
        power.trace(draw, [initial, case["angle"] if time >= clear else angle], [0, 0], GARNET)
        power.marker(draw, angle, curve(angle) if time >= clear else 0, TEAL if time >= clear else GARNET)
        text(draw, 395, 484, "Rotor angle (°)", LABEL, INK, "mt")
        for x, y, color, label in [(30, 536, ACCELERATION, "Accelerating"),
                                   (347, 536, BRAKING, "Braking used"),
                                   (30, 583, AVAILABLE, "Available braking")]:
            draw.rectangle((x, y + 5, x + 27, y + 28), fill=color, outline=MUTED)
            text(draw, x + 40, y, label)

        text(draw, 30, 643, "Rotor angle (°)", HEADING)
        dashed(draw, (445, 662), (487, 662))
        text(draw, 501, 645, f"{limit:.0f}° limit", TICK, MUTED)
        text(draw, 30, 892, "Relative speed (°/s)", HEADING)
        seen = times < time
        for plot, ylabel_values, series, value in ((rotor, angle_y, angles, angle), (speed, speed_y, speeds, velocity)):
            plot.grid(draw, time_ticks, ylabel_values, plot is speed)
            if plot is rotor:
                dashed(draw, plot.point(0, limit), plot.point(case["endTime"], limit))
            dashed(draw, plot.point(clear, plot.high), plot.point(clear, plot.low))
            plot.trace(draw, [*times[seen], time], [*series[seen], value], BLUE if plot is rotor else TEAL)
            plot.marker(draw, time, value, BLUE if plot is rotor else TEAL)
        text(draw, 395, 1170, "Time since fault (s)", LABEL, INK, "mt")
        yield image


def encode(ffmpeg, output, images):
    # Leave room for the native player controls below the last axis label.
    with TemporaryDirectory(dir=output.parent) as folder:
        temporary = Path(folder) / output.name
        command = [ffmpeg, "-v", "error", "-f", "rawvideo", "-pixel_format", "rgb24",
                   "-video_size", f"{WIDTH}x{HEIGHT}", "-framerate", str(FPS), "-i", "pipe:0",
                   "-an", "-map_metadata", "-1", "-c:v", "libx264", "-preset", "fast", "-threads", "4",
                   "-crf", "19", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(temporary)]
        with subprocess.Popen(command, stdin=subprocess.PIPE) as process:
            for image in images:
                process.stdin.write(image.tobytes())
            process.stdin.close()
            if process.wait():
                raise RuntimeError(f"FFmpeg could not encode {output.name}")
        temporary.replace(output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ffmpeg", default=shutil.which("ffmpeg"), help="Path to an FFmpeg executable with libx264")
    parser.add_argument("--output-dir", type=Path, default=ROOT / "assets" / "videos" / "elct751")
    args = parser.parse_args()
    if not args.ffmpeg:
        parser.error("Install FFmpeg or pass its path with --ffmpeg.")
    model_path = ROOT / "assets" / "js" / "elct751" / "equal-area-model.js"
    model = json.loads(subprocess.check_output(
        ["node", "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "--input-type=module", "-e", NODE_SCRIPT, str(model_path)]
    ))
    args.output_dir.mkdir(parents=True, exist_ok=True)
    for case in model["cases"]:
        destination = args.output_dir / f"equal-area-{case['stability']}.mp4"
        encode(args.ffmpeg, destination, frames(case, model))
        print(destination)


if __name__ == "__main__":
    main()
