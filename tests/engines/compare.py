"""Compare observations with the compiled grid, independently of the exporter's proof."""
from itertools import zip_longest

DIRECTIONS = dict(N=(0, -1), E=(1, 0), S=(0, 1), W=(-1, 0))


class Divergence(AssertionError):
    def __init__(self, target, step, cell, field, expected, actual):
        self.step, self.field = step, field
        self.expected, self.actual = expected, actual
        super().__init__(f'{target} · step {step} at {cell} · {field} expected {expected}, got {actual}')


def compare_rows(target, expected, actual, step=0, field='tile'):
    for y, (row, other) in enumerate(zip_longest(expected, actual, fillvalue='')):
        for x, (a, b) in enumerate(zip_longest(row, other)):
            if a != b:
                raise Divergence(target, step, [x, y], field, a, b)


def reference(rows, route):
    """Step zero is spawn. Edges describe departure, events describe arrival."""
    cells = ''.join(rows)
    need = int('a' in cells) + 2 * int('b' in cells)
    require = {'A': 1, 'B': 2, 'E': need}
    y, x = divmod(cells.index('S'), len(rows[0]))
    frames, mask = [], 0

    def blocked(t):
        return t in '#~' or bool(require.get(t, 0) & ~mask)

    for i, direction in enumerate(' ' + route):
        if i:
            dx, dy = DIRECTIONS[direction]
            x, y = x + dx, y + dy
        tile = rows[y][x]
        if blocked(tile) or (tile == 'E') != (i == len(route)):
            raise AssertionError(f'Invalid reference walk at step {i} on ({x}, {y})')
        before = mask
        mask |= {'a': 1, 'b': 2}.get(tile, 0)
        event = tile if mask != before or tile in 'ABE' else '.'
        frame = dict(cell=[x, y], mask=mask, event=event)
        if i < len(route):
            frame['edges'] = sum(1 << n for n, (dx, dy) in enumerate(DIRECTIONS.values())
                                 if not blocked(rows[y+dy][x+dx]))
        if not i or mask != before:
            frame['grid'] = [''.join('#' if blocked(t) else '.' for t in row) for row in rows]
        frames.append(frame)
    return frames


def compare(target, expected, actual, *, hud=False, partial=False):
    # An engine can stop before the next physics sample. Check the observations
    # it did make, then let the caller surface the original engine error.
    for i, (a, b) in enumerate(zip_longest(expected, actual)):
        if partial and b is None:
            break
        if a is None or b is None:
            raise Divergence(target, i, (a or b)['cell'], 'cell', a and a['cell'], b and b['cell'])
        for key in ('cell', 'mask') if hud else ('cell', 'mask', 'event', 'edges'):
            if a.get(key) != b.get(key):
                raise Divergence(target, i, a['cell'], key, a.get(key), b.get(key))
        if not hud and 'grid' in a and (not partial or 'grid' in b):
            compare_rows(target, a['grid'], b.get('grid', []), i, 'collision')


def check_proof(tilemap, route, proof):
    target = 'PhaseOne proof / ' + tilemap['name']
    compare_rows(target, tilemap['rows'], proof['rows'])
    frames = reference(tilemap['rows'], route)
    x, y = frames[0]['cell']
    spawn = [2000*x+1000, 2000*y+1000, route[0]]
    if proof['spawn'] != spawn:
        raise Divergence(target, 0, [x, y], 'spawn', spawn, proof['spawn'])
    assert (proof['cellMM'], proof['clearanceMM']) == (2000, 250)
    assert (proof['name'], proof['rooms']) == (tilemap['name'], tilemap.get('rooms', []))
    for i, frame in enumerate(frames):
        if i and proof['events'][i-1:i] != frame['event']:
            raise Divergence(target, i, frame['cell'], 'event', frame['event'], proof['events'][i-1:i])
        if i < len(route):
            for field, value in [('route', route[i]), ('edges', format(frame['edges'], 'x'))]:
                observed = proof[field][i:i+1]
                if value != observed:
                    raise Divergence(target, i, frame['cell'], field, value, observed)
    for field in ('route', 'edges', 'events'):
        if len(proof[field]) > len(route):
            raise Divergence(target, len(route), frames[-1]['cell'], field, 'end', proof[field][len(route):])
    return frames
