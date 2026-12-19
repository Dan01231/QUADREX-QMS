"""Lay out report legends in a separate band and check the final rendered extents."""
from pathlib import Path

import matplotlib.pyplot as plt


def save_plot(fig, path):
    # Build a single key from the actual artists, including manually labelled proxies.
    entries = {}
    for axes in fig.axes:
        legend = axes.get_legend()
        if legend is None:
            continue
        for text, handle in zip(legend.get_texts(), legend.legend_handles):
            entries.setdefault(text.get_text(), handle)
        legend.remove()

    legend = None
    key_height = 0
    if entries:
        width = fig.get_figwidth()
        for columns in range(min(4, len(entries)), 0, -1):
            legend = fig.legend(
                entries.values(), entries.keys(), ncol=columns, loc='lower center',
                bbox_to_anchor=(0.5, 0.005), borderaxespad=0,
                fontsize=9, columnspacing=1.15, handlelength=1.65, labelspacing=0.35,
            )
            fig.canvas.draw()
            bounds = legend.get_window_extent()
            if bounds.width <= width * fig.dpi * 0.98:
                break
            legend.remove()
        else:
            raise ValueError(f'{path}: legend exceeds printable width')
        key_height = bounds.height / fig.dpi + 0.12

    height = fig.get_figheight() + key_height
    fig.set_figheight(height)
    fig.tight_layout(rect=(0, key_height / height, 1, 1), pad=0.65, h_pad=0.8, w_pad=0.95)
    fig.canvas.draw()
    renderer = fig.canvas.get_renderer()
    if legend:
        key = legend.get_window_extent(renderer)
        for axes in fig.axes:
            if key.overlaps(axes.get_tightbbox(renderer)):
                raise ValueError(f'{path}: legend overlaps axes or axis labels')
    for i, ax in enumerate(fig.axes):
        for other in fig.axes[:i]:
            if ax.bbox.overlaps(other.bbox):
                raise ValueError(f'{path}: overlapping graph panels')
    fig.savefig(Path(path), dpi=300, facecolor='white', pad_inches=0.04, bbox_inches='tight')
    if __import__('os').environ.get('QX_VECTOR_PLOTS'):
        fig.savefig(Path(path).with_suffix('.pdf'), facecolor='white', pad_inches=0.04, bbox_inches='tight')
    plt.close(fig)
