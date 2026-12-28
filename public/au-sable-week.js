// Read the historical daily means from the accessible table. No current gauge requests.
(() => {
  const panel = document.getElementById('flow-week');
  const table = document.getElementById('week-readings');
  if (!panel || !table?.tBodies[0]) return;
  const days = [...table.tBodies[0].rows].map((row, i) => {
    const cells = [...row.cells].map(cell => cell.textContent.trim());
    if (cells.length !== 3 || cells[0] !== 'Sept ' + (20 + i) ||
        !cells.slice(1).every(v => /^[1-9][0-9]{0,3}$/.test(v))) return null;
    return cells.slice(1).map(Number);
  });
  if (days.length !== 7 || days.includes(null)) return;

  // The shared vertical axis runs from 0 to 15 percent above each gauge's own first day.
  const change = days.map(pair => pair.map((v, i) => 100 * (v / days[0][i] - 1)));
  if (change.flat().some(p => p < 0 || p > 15)) return;
  const buttons = [...panel.querySelectorAll('button')];
  if (buttons.length !== days.length) return;
  const values = panel.querySelectorAll('output strong');
  const summary = panel.querySelector('output .delta');
  const lines = panel.querySelectorAll('polyline');
  lines.forEach((line, i) => {
    line.setAttribute('points', change.map((pair, j) => (j + .5) + ',' + (15 - pair[i])).join(' '));
  });
  const delta = d => d === 0 ? 'unchanged' : (d > 0 ? 'up ' : 'down ') + Math.abs(d);
  function select(index) {
    const pair = days[index];
    const previous = days[index - 1];
    buttons.forEach((button, j) => button.setAttribute('aria-pressed', String(index === j)));
    pair.forEach((value, j) => {
      values[j].textContent = value + ' cfs';
    });
    const date = 'Sept ' + (20 + index);
    summary.textContent = previous
      ? date + ' vs. Sept ' + (19 + index) + ' · Kellogg’s Bridge ' + delta(pair[0] - previous[0]) +
        ' cfs, Mio ' + delta(pair[1] - previous[1]) + ' cfs.'
      : date + ' · Both lines start here. Each gauge has its own starting flow.';
  }
  buttons.forEach((button, j) => {
    const [north, mio] = change[j];
    button.style.setProperty('--north', 100 * north / 15 + '%');
    button.style.setProperty('--mio', 100 * mio / 15 + '%');
    button.addEventListener('click', () => select(j));
  });
  select(3);
  panel.hidden = false;
})();
