"""Enlarge the desktop labels without rearranging the figure panels."""

from elct751_mobile_figures import text_box, visible_ticks


def larger(size):
    return max(14, size * 1.2)


def overlap(a, b):
    if a is None or b is None:
        return 0
    return (max(0, min(a.x1, b.x1) - max(a.x0, b.x0))
            * max(0, min(a.y1, b.y1) - max(a.y0, b.y0)))


def outside(bbox, bounds):
    return bbox.width * bbox.height - overlap(bbox, bounds)


def decorations(fig, renderer):
    for ax in fig.axes:
        labels = [ax.title]
        if ax.axison:
            for axis in (ax.xaxis, ax.yaxis):
                labels.extend([axis.label, axis.get_offset_text(), *(tick.label1 for tick in visible_ticks(axis))])
        for artist in labels:
            if artist.get_visible() and artist.get_text():
                yield artist, text_box(artist, renderer)
        legend = ax.get_legend()
        if legend and legend.get_visible():
            yield legend, legend.get_window_extent(renderer)


def fit_axes(fig):
    renderer = fig.canvas.get_renderer()
    original = dict(decorations(fig, renderer))
    fonts = {}
    caps = {}
    for ax in fig.axes:
        labels = [ax.title, ax.xaxis.label, ax.yaxis.label, ax.xaxis.get_offset_text(), ax.yaxis.get_offset_text()]
        for axis in (ax.xaxis, ax.yaxis):
            labels.extend(tick.label1 for tick in axis.get_major_ticks())
        if legend := ax.get_legend():
            labels.extend(legend.get_texts())
        fonts.update((label, label.get_fontsize()) for label in labels)
        if ax.axison:
            ax.tick_params(axis="x", pad=6)
            label = ax.yaxis.label
            if (extent := original.get(label)) is not None and extent.height > fig.bbox.height * .7:
                mid = (extent.y0 + extent.y1) / 2
                room = 2 * min(mid - fig.bbox.y0, fig.bbox.y1 - mid) - 14
                caps[label] = max(fonts[label], fonts[label] * room / extent.height)

    for amount in (1, .75, .5, .25, 0):
        for label, size in fonts.items():
            target = min(larger(size), caps.get(label, float("inf")))
            label.set_fontsize(size + amount * (target - size))
        fig.canvas.draw()
        placed = {}
        for artist, bbox in decorations(fig, fig.canvas.get_renderer()):
            old = original.get(artist, bbox)
            if outside(bbox, fig.bbox) > outside(old, fig.bbox) + 2 or any(
                overlap(bbox, previous) > overlap(old, original.get(other)) + 8
                for other, previous in placed.items()
            ):
                break
            placed[artist] = bbox
        else:
            return
        if amount == 0:
            return


def chart_paths(fig):
    return {ax: {line: line.get_transform().transform_path(line.get_path()) for line in ax.lines
                 if line.get_visible() and line.get_linestyle() not in ("None", "none", "", " ")}
            for ax in fig.axes if ax.axison}


def fit_annotations(fig, annotations, original, original_paths):
    renderer = fig.canvas.get_renderer()
    occupied = dict(decorations(fig, renderer))
    for label in annotations:
        occupied[label] = text_box(label, renderer)

    nudge = renderer.points_to_pixels(5)
    shifts = sorted(((x, y) for x in range(-3, 4) for y in range(-3, 4)), key=lambda pair: sum(v * v for v in pair))
    paths = chart_paths(fig)
    bounds = fig.bbox
    for label in annotations:
        before = occupied.pop(label)
        baseline = {neighbor: overlap(original[label], original.get(neighbor)) for neighbor in occupied}
        crossed = {line for line, path in original_paths.get(label.axes, {}).items()
                   if path.intersects_bbox(original[label].padded(2), filled=False)}
        patch = getattr(label, "_elct_box", None)
        container = patch.get_window_extent(renderer) if patch else bounds
        size = label.get_fontsize()
        for amount in (1, .75, .5, .25, 0):
            label.set_fontsize(size + amount * (larger(size) - size))
            extent = text_box(label, renderer)
            placement = None
            for step_x, step_y in shifts:
                dx, dy = nudge * step_x, nudge * step_y
                candidate = extent.translated(dx, dy)
                if (outside(candidate, container) > outside(before, container) + 2
                    or any(overlap(candidate, bbox) > baseline[neighbor] + 8
                           for neighbor, bbox in occupied.items())):
                    continue
                intersections = {line for line, path in paths.get(label.axes, {}).items()
                                 if path.intersects_bbox(candidate.padded(2), filled=False)}
                if intersections - crossed:
                    continue
                if not intersections or placement is None:
                    placement = dx, dy, candidate
                if not intersections:
                    break
            if placement:
                dx, dy, occupied[label] = placement
                if dx or dy:
                    transform = label.get_transform()
                    x, y = transform.transform(label.get_unitless_position())
                    label.set_position(transform.inverted().transform((x + dx, y + dy)))
                break
        else:
            label.set_fontsize(size)
            occupied[label] = before


def render_desktop(fig, path):
    fig.set_dpi(150)
    fig.canvas.draw()
    renderer = fig.canvas.get_renderer()
    annotations = [label for ax in fig.axes for label in ax.texts if label.get_visible() and label.get_text()]
    original = dict(decorations(fig, renderer))
    original.update((label, text_box(label, renderer)) for label in annotations)
    original_paths = chart_paths(fig)
    fit_axes(fig)
    # The text nudges use display coordinates from the final axes positions.
    fig.set_layout_engine("none")
    fit_annotations(fig, annotations, original, original_paths)
    fig.savefig(path, dpi=150)
