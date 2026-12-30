"""Reproduce the published comparison with Python 3.10+ (standard library).

Save this script and daily.csv together. Run python3 reproduce.py for the
frozen results. Optional: python3 reproduce.py north.csv mio.csv reads the
two complete USGS CSV exports and compares them with the snapshot. It never
changes that snapshot. The USGS can revise its historical records.
"""
import csv
import sys
from collections import Counter
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path

STATIONS = ('04135800', '04136500')
FIRST, LAST = date(2019, 12, 31), date(2025, 12, 31)
DATES = [(FIRST + timedelta(days=k)).isoformat() for k in range((LAST-FIRST).days+1)]
HEADER = ['date', 'north_cfs', 'north_status', 'north_qualifier',
          'mio_cfs', 'mio_status', 'mio_qualifier']


def extract(paths):
    """Keep the reported values and flags. A missing day has three blank fields."""
    series = []
    for path, station in zip(paths, STATIONS, strict=True):
        rows = {}
        with open(path, encoding='utf-8-sig', newline='') as handle:
            for item in csv.DictReader(handle):
                day = item['time']
                key = tuple(item[k] for k in ('monitoring_location_id', 'parameter_code',
                                              'statistic_id', 'unit_of_measure'))
                if key != ('USGS-'+station, '00060', '00003', 'ft^3/s'):
                    raise ValueError('Check station, parameter, statistic and units in '+str(path))
                if day in rows or not FIRST <= date.fromisoformat(day) <= LAST:
                    raise ValueError('Duplicate or unexpected date '+day)
                rows[day] = [item[k] for k in ('value', 'approval_status', 'qualifier')]
        series.append(rows)
    return [[day, *series[0].get(day, ['']*3), *series[1].get(day, ['']*3)] for day in DATES]


def compare(previous, current, allow_flags=False):
    observations = [row[i:i+3] for row in (previous, current) for i in (1, 4)]
    if any(not x[0] for x in observations):
        return 'missing', None
    if any(x[1] != 'Approved' for x in observations):
        return 'unapproved', None
    if not allow_flags and any(x[2] for x in observations):
        return 'flagged', None
    n, m, n2, m2 = (Decimal(x[0]) for x in observations)
    if min(n, m, n2, m2) <= 0:
        raise ValueError('Expected positive discharge at both gauges')
    a, b = n2-n, m2-m
    minimum = min(abs(a)*100/n, abs(b)*100/m)
    if not a or not b:
        return 'flat', minimum
    if a*b > 0:
        return 'same', minimum
    return ('north_up' if a > 0 else 'mio_up'), minimum


def summarize(rows, allow_flags=False, threshold=0):
    if [r[0] for r in rows] != DATES or any(len(r) != len(HEADER) for r in rows):
        raise ValueError('Expected a continuous calendar with one row per day')
    counts = Counter()
    for previous, current in zip(rows, rows[1:]):
        outcome, size = compare(previous, current, allow_flags)
        if size is not None and size < threshold:
            outcome = 'below_cutoff'
        counts[outcome] += 1
    valid = sum(counts[k] for k in ('north_up', 'mio_up', 'flat', 'same'))
    print('Minimum', threshold, '%  •  include flags', allow_flags, ' •  opposite',
          counts['north_up'] + counts['mio_up'], 'of', valid, dict(counts))


if __name__ == '__main__':
    with Path(__file__).with_name('daily.csv').open(encoding='utf-8', newline='') as f:
        reader = csv.reader(f)
        if next(reader) != HEADER:
            raise ValueError('Unexpected column names')
        rows = list(reader)
    if len(sys.argv) > 1:
        source = extract(sys.argv[1:])
        if rows != source:
            raise ValueError('The exports differ from the published snapshot. Check for revisions.')
        print('USGS exports match the published daily file.')
    for cutoff in (0, 1, 2, 5, 10):
        summarize(rows, threshold=cutoff)
    summarize(rows, allow_flags=True)
