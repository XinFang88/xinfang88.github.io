"""Lay out the public ELCT 751 figures at phone width."""

import re

from matplotlib.backends.backend_agg import FigureCanvasAgg
from matplotlib.figure import Figure
from matplotlib.font_manager import FontProperties
from matplotlib.lines import Line2D
from matplotlib.text import Text
from matplotlib.transforms import Bbox
from PIL import Image


WIDTH, DPI, TYPE = 4, 150, 14
INK, MUTED, LINE, PAPER = "#222429", "#535a60", "#d7dee2", "#f7f8f9"
FONT = FontProperties(size=TYPE)
WORDS = re.compile(r"(?:[^\s$]|\$[^$]*\$)+")
NUMERIC = re.compile(r"[−+\-0-9.eE,°/%]+")


def text_box(artist, renderer):
    # Annotation.get_window_extent also includes the arrow.
    return Text.get_window_extent(artist, renderer)


def wrap(text, width, renderer, font=FONT):
    lines = []
    for paragraph in text.splitlines():
        line = ""
        for word in WORDS.findall(paragraph):
            joined = f"{line} {word}".strip()
            if line and measure(joined, renderer, font) > width:
                lines.append(line)
                line = word
            else:
                line = joined
        lines.append(line)
    return "\n".join(lines)


def measure(text, renderer, font=FONT):
    math = bool(text.count("$") % 2 == 0 and "$" in text)
    return renderer.get_text_width_height_descent(text, font, math)[0]


def inside(inner, outer, margin=0):
    return (inner.x0 >= outer.x0 + margin and inner.x1 <= outer.x1 - margin
            and inner.y0 >= outer.y0 + margin and inner.y1 <= outer.y1 - margin)


def canvas_image(canvas):
    return Image.frombuffer("RGBA", canvas.get_width_height(), canvas.buffer_rgba(), "raw", "RGBA", 0, 1).convert("RGB")


def visible_ticks(axis):
    lo, hi = sorted(axis.get_view_interval())
    return [tick for tick in axis.get_major_ticks() if tick.label1.get_visible()
            and tick.label1.get_text() and lo <= tick.get_loc() <= hi]


def space_ticks(ax, renderer):
    ticks = visible_ticks(ax.xaxis)
    if not ticks:
        return
    labels = [tick.label1 for tick in ticks]
    if all(NUMERIC.fullmatch(label.get_text()) for label in labels):
        # Keep the endpoints and retain the grid positions even when a label is crowded.
        selected = [text_box(label, renderer).padded(4) for label in (labels[0], labels[-1])]
        for label in labels[1:-1]:
            bbox = text_box(label, renderer).padded(4)
            if any(bbox.overlaps(other) for other in selected):
                label.set_visible(False)
            else:
                selected.append(bbox)
        return
    positions = [text_box(label, renderer).x0 + text_box(label, renderer).width / 2 for label in labels]
    for index, label in enumerate(labels):
        gaps = [abs(positions[index] - positions[i]) for i in (index - 1, index + 1) if 0 <= i < len(labels)]
        width = min(gaps, default=ax.bbox.width) - 10
        label.set_text(wrap(label.get_text(), width, renderer))
    # A fixed formatter keeps the wrapping on the next render.
    by_position = {tick.get_loc(): tick.label1.get_text() for tick in ticks}
    ax.xaxis.set_major_formatter(lambda value, _: by_position.get(value, ""))


def place_badge(fig, x, y, number, reserved, bounds, renderer):
    size = renderer.points_to_pixels(TYPE)
    half_w = measure(str(number), renderer) / 2 + size * .18
    half_h = size * .65
    x = min(max(x, bounds.x0 + half_w + 3), bounds.x1 - half_w - 3)
    y = min(max(y, bounds.y0 + half_h + 3), bounds.y1 - half_h - 3)
    step = size * .72
    offsets = sorted(((dx, dy) for dx in range(-6, 7) for dy in range(-6, 7)),
                     key=lambda pair: pair[0] ** 2 + pair[1] ** 2)
    for dx, dy in offsets:
        px, py = x + dx * step, y + dy * step
        bbox = Bbox.from_extents(px - half_w, py - half_h, px + half_w, py + half_h)
        if inside(bbox, bounds, 2) and not any(bbox.overlaps(other) for other in reserved):
            break
    else:
        raise ValueError(f"No room for callout {number}")

    reserved.append(bbox.padded(3))
    frac = fig.transFigure.inverted().transform
    if dx or dy:
        x_coords, y_coords = zip(frac((x, y)), frac((px, py)))
        fig.add_artist(Line2D(x_coords, y_coords, transform=fig.transFigure, lw=.9, color=MUTED, zorder=7))
    fig.text(*frac((px, py)), str(number), ha="center", va="center", fontsize=TYPE, color=INK, zorder=8,
             bbox={"boxstyle": "round,pad=.16", "fc": "white", "ec": MUTED, "lw": .8})


def readable_labels(fig, text_artists, reserved, renderer):
    bounds = fig.bbox.padded(-4)
    keyed = []
    # Prefer short labels such as phase letters and bus numbers in place.
    for text in sorted(text_artists, key=lambda artist: text_box(artist, renderer).width):
        extent = text_box(text, renderer)
        padded = extent.padded(3)
        box = getattr(text, "_elct_box", None)
        in_box = box is None or inside(extent, box.get_window_extent(renderer), 3)
        if in_box and inside(padded, bounds) and not any(padded.overlaps(other) for other in reserved):
            reserved.append(padded)
            continue
        x, y = text.get_transform().transform(text.get_unitless_position())
        x = min(max(x, extent.x0), extent.x1)
        y = min(max(y, extent.y0), extent.y1)
        keyed.append((x, y, text.get_text()))
        text.set_text("")

    keyed.sort(key=lambda entry: (-round(entry[1] / 14), entry[0]))
    for number, (x, y, _) in enumerate(keyed, 1):
        place_badge(fig, x, y, number, reserved, bounds, renderer)
    return [text for _, _, text in keyed]


def key_image(figure, legends, notes, renderer):
    if not (legends or notes):
        return None
    pixels = figure.bbox.width
    groups = [(title, handles, [wrap(label, pixels - 105, renderer) for label in labels])
              for title, handles, labels in legends]
    notes = [wrap(text, pixels - 99, renderer) for text in notes]
    height = .14 + sum((.28 if title else 0) + .33 * sum(label.count("\n") + 1 for label in labels) + .09
                       for title, _, labels in groups)
    if notes:
        height += .36 + sum(.27 * (note.count("\n") + 1) + .06 for note in notes)
    key = Figure(figsize=(WIDTH, height), dpi=DPI, facecolor=PAPER)
    canvas = FigureCanvasAgg(key)
    y = height - .10
    for title, handles, labels in groups:
        if title:
            key.text(.06, y / height, title, fontsize=TYPE, color=INK, weight="semibold", va="top")
            y -= .28
        legend = key.legend(handles, labels, loc="upper left", bbox_to_anchor=(.06, y / height),
                            fontsize=TYPE, frameon=False, borderaxespad=0, borderpad=0,
                            labelspacing=.35, handlelength=2, labelcolor=INK)
        y -= legend.get_window_extent(canvas.get_renderer()).height / DPI + .09
    if notes:
        key.text(.06, y / height, "Figure key", fontsize=TYPE, color=INK, weight="semibold", va="top")
        y -= .31
        for number, note in enumerate(notes, 1):
            key.text(.06, y / height, str(number), fontsize=TYPE, color=INK, va="top", weight="semibold")
            key.text(.15, y / height, note, fontsize=TYPE, color=INK, va="top", linespacing=1.2)
            y -= .27 * (note.count("\n") + 1) + .06
    canvas.draw()
    renderer = canvas.get_renderer()
    for artist in [*key.texts, *(text for legend in key.legends for text in legend.get_texts())]:
        if not inside(text_box(artist, renderer), key.bbox, 1):
            raise ValueError(f"Figure key text does not fit: {artist.get_text()}")
    return canvas_image(canvas)


def render_mobile(fig, path):
    panels = fig.axes
    heights = [3.45 if ax.axison else 2.55 for ax in panels]
    fig.set_dpi(DPI)
    fig.set_size_inches(WIDTH, sum(heights))
    fig.set_facecolor("white")
    if len(panels) > 1:
        grid = fig.add_gridspec(len(panels), 1, height_ratios=heights)
        for index, ax in enumerate(panels):
            ax.set_subplotspec(grid[index, 0])
    renderer = fig.canvas.get_renderer()
    legends, annotations, headers = [], [], {}
    ylabels = {ax: ax.get_ylabel() for ax in panels}
    for ax in panels:
        title = ax.get_title()
        legend = ax.get_legend()
        if legend:
            legends.append((title if len(panels) > 1 else "", legend.legend_handles,
                            [text.get_text() for text in legend.get_texts()]))
            legend.remove()
        ylabel = ylabels[ax] or next(
            (ylabels[peer] for peer in ax.get_shared_y_axes().get_siblings(ax) if ylabels[peer]), "")
        if ylabel:
            ax.set_ylabel("")
            ax.set_title("")
            header = title + "\n" + ylabel if title else ylabel
            headers[ax] = (header, ax.set_title(header, loc="left", fontsize=TYPE))
        else:
            headers[ax] = (title, ax.set_title(title, fontsize=TYPE))
        xlabel = ax.get_xlabel()
        if xlabel:
            ax.set_xlabel(wrap(xlabel, fig.bbox.width - 75, renderer), fontsize=TYPE)
        ax.tick_params(axis="both", labelsize=TYPE, labelleft=True)
        ax.tick_params(axis="x", pad=7)
        ax.yaxis.get_offset_text().set_fontsize(TYPE)
        ax.xaxis.get_offset_text().set_fontsize(TYPE)
        for artist in ax.texts:
            if artist.get_text() and artist.get_visible():
                artist.set_fontsize(min(17, max(TYPE, artist.get_fontsize())))
                artist.set_in_layout(False)
                annotations.append(artist)

    fig.canvas.draw()
    renderer = fig.canvas.get_renderer()
    for ax in panels:
        title, artist = headers[ax]
        if title:
            width = fig.bbox.width - ax.bbox.x0 - 12
            artist.set_text(wrap(title, width, renderer, artist.get_fontproperties()))
        if ax.axison:
            space_ticks(ax, renderer)
    fig.canvas.draw()
    fig.set_layout_engine("none")
    renderer = fig.canvas.get_renderer()
    reserved = []
    for ax in panels:
        labels = [headers[ax][1]]
        if ax.axison:
            for axis in (ax.xaxis, ax.yaxis):
                labels.extend([axis.label, axis.get_offset_text(), *(tick.label1 for tick in visible_ticks(axis))])
        for label in labels:
            if label.get_visible() and label.get_text():
                bbox = text_box(label, renderer)
                if not inside(bbox, fig.bbox):
                    raise ValueError(f"Axis text does not fit: {label.get_text()}")
                if any(bbox.padded(-1).overlaps(other.padded(-4)) for other in reserved):
                    raise ValueError(f"Axis text overlaps: {label.get_text()}")
                reserved.append(bbox.padded(3))
    notes = readable_labels(fig, annotations, reserved, renderer)
    fig.canvas.draw()
    image = canvas_image(fig.canvas)
    appendix = key_image(fig, legends, notes, renderer)
    if appendix is not None:
        total = Image.new("RGB", (image.width, image.height + appendix.height), "white")
        total.paste(image, (0, 0))
        total.paste(appendix, (0, image.height))
        image = total
    image.save(path, lossless=True, method=6)
    return {"width": image.width, "height": image.height}
