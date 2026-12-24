// The two interactive parts of an explainer page: the "Follow one …" diagram and the Copy buttons.
{
  const WIDTH = 860;
  const BOX = 120;
  const MAX_SPACING = 360;

  const escape = (text) =>
    text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

  /** The left edge of each box, spread evenly and centred. */
  const placeBoxes = (ids) => {
    const spacing = Math.min(MAX_SPACING, (WIDTH - 20 - BOX) / (ids.length - 1));
    const left = (WIDTH - BOX - spacing * (ids.length - 1)) / 2;

    return Object.fromEntries(ids.map((id, i) => [id, left + spacing * i]));
  };

  /** Neighbours get a straight arrow (there above, back below); the others go over the top. */
  const arrowBetween = (from, to, ids, x) => {
    const a = ids.indexOf(from);
    const b = ids.indexOf(to);
    const [low, high] = a < b ? [x[from], x[to]] : [x[to], x[from]];
    const middle = (low + high + BOX) / 2;

    if (Math.abs(a - b) === 1) {
      return a < b
        ? { d: `M${low + BOX + 2} 146H${high - 2}`, x: middle, y: 137 }
        : { d: `M${high} 178H${low + BOX + 4}`, x: middle, y: 198 };
    }

    const [l, r] = [low + BOX / 2, high + BOX / 2];

    return a < b
      ? { d: `M${l - 14} 112V44Q${l - 14} 26 ${l + 4} 26H${r - 2}Q${r + 16} 26 ${r + 16} 44V110`, x: middle, y: 18, over: true }
      : { d: `M${r - 16} 112V74Q${r - 16} 58 ${r - 32} 58H${l + 34}Q${l + 18} 58 ${l + 18} 74V110`, x: middle, y: 76, over: true };
  };

  const drawBox = (x, [name, sub], hot, off, colour) => {
    const fill = hot ? 'var(--tint)' : 'var(--soft)';
    const stroke = off ? 'var(--bad)' : hot ? colour : 'var(--dim)';

    return (
      `<g text-anchor="middle"><rect x="${x}" y="116" width="${BOX}" height="92" rx="16" fill="${fill}" stroke="${stroke}" stroke-width="${hot ? 2.5 : 1.2}" ${off ? 'stroke-dasharray="6 5"' : ''}/>` +
      `<text x="${x + BOX / 2}" y="158" font-size="18" font-weight="800" fill="var(--ink)">${escape(name)}</text>` +
      `<text x="${x + BOX / 2}" y="181" font-size="14" fill="${off ? 'var(--bad)' : 'var(--dim)'}">${off ? 'switched off' : escape(sub)}</text></g>`
    );
  };

  const drawArrow = ({ d, x, y }, on, colour, says, key) =>
    `<path d="${d}" fill="none" stroke="${on ? colour : 'var(--dim)'}" stroke-width="${on ? 4 : 1.6}" ${on ? '' : 'stroke-dasharray="3 5"'} marker-end="url(#${key}-${on ? 'on' : 'off'})"/>` +
    (on && says
      ? `<text x="${x}" y="${y}" text-anchor="middle" font-size="14" font-weight="800" fill="${colour}">${escape(says)}</text>`
      : '');

  const drawMarker = (id, colour, size) =>
    `<marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="${size}" markerHeight="${size}" orient="auto"><path d="M0 0 10 5 0 10z" fill="${colour}"/></marker>`;

  const drawMap = ({ boxes }, scenario, at, key) => {
    const ids = Object.keys(boxes);
    const x = placeBoxes(ids);
    const step = scenario.steps[at];
    const colour = step.bad ? 'var(--bad)' : 'var(--pri)';

    const routes = [...new Set(scenario.steps.map((s) => s.go))].filter((go) => go.includes('>'));
    const arrows = routes.map((go) => ({ go, ...arrowBetween(...go.split('>'), ids, x) }));
    arrows.sort((a, b) => (a.go === step.go) - (b.go === step.go)); // the lit one goes on top

    const active = step.go.split('>');
    const inside = active.length === 1 ? colour : 'var(--pri)'; // a failure on an arrow isn't the boxes' fault
    const svg =
      `<defs>${drawMarker(`${key}-on`, colour, 4)}${drawMarker(`${key}-off`, 'var(--dim)', 7)}</defs>` +
      arrows.map((a) => drawArrow(a, a.go === step.go, colour, step.says, key)).join('') +
      ids.map((id) => drawBox(x[id], boxes[id], active.includes(id), id === scenario.off, inside)).join('');

    const top = arrows.some((a) => a.over) ? 0 : 104;
    const middle = active.reduce((sum, id) => sum + x[id] + BOX / 2, 0) / active.length;

    return { svg, viewBox: `0 ${top} ${WIDTH} ${218 - top}`, middle: middle / WIDTH };
  };

  const stepButton = ({ title, text, file }, i, at) =>
    `<li><button type="button" data-i="${i}" ${i === at ? 'aria-current="step"' : ''}><b>${i + 1}. ${escape(title)}</b>${escape(text)}${file ? `<code>${escape(file)}</code>` : ''}</button></li>`;

  const startTrace = (data, key) => {
    const trace = JSON.parse(data.textContent);
    const { scenarios, label } = trace;
    let current = 0;
    let at = 0;

    data.insertAdjacentHTML(
      'afterend',
      `<div class="tabs" ${scenarios.length === 1 ? 'hidden' : ''}>${scenarios.map((s, i) => `<button type="button" data-i="${i}">${escape(s.name)}</button>`).join('')}</div>` +
        '<p class="swipe">Swipe the picture sideways to see all of it.</p>' +
        `<div class="scroll"><svg style="min-width:640px" role="img" aria-label="${escape(label).replaceAll('"', '&quot;')}"></svg></div><ol></ol>`,
    );

    const card = data.parentElement;
    const [tabs, box, list] = ['.tabs', '.scroll', 'ol'].map((part) => card.querySelector(part));

    const draw = () => {
      const { svg, viewBox, middle } = drawMap(trace, scenarios[current], at, key);
      box.firstElementChild.innerHTML = svg;
      box.firstElementChild.setAttribute('viewBox', viewBox);
      box.scrollLeft = middle * box.scrollWidth - box.clientWidth / 2;

      list.innerHTML = scenarios[current].steps.map((s, i) => stepButton(s, i, at)).join('');
      [...tabs.children].forEach((t, i) => t.setAttribute('aria-pressed', String(i === current)));
    };

    tabs.addEventListener('click', ({ target }) => {
      const button = target.closest('button');
      if (!button) return;

      [current, at] = [Number(button.dataset.i), 0];
      draw();
    });

    list.addEventListener('click', ({ target }) => {
      const button = target.closest('button');
      if (!button) return;

      at = Number(button.dataset.i);
      draw();
      list.children[at].firstElementChild.focus({ preventScroll: true });
    });

    draw();
  };

  document
    .querySelectorAll('.trace script[type="application/json"]')
    .forEach((data, i) => startTrace(data, `trace${i}`));

  document.addEventListener('click', async ({ target }) => {
    const button = target.closest('.cmd button');
    if (!button) return;

    const code = button.previousElementSibling;

    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = 'Copied';
    } catch {
      getSelection().selectAllChildren(code);
      button.textContent = 'Selected';
    }

    setTimeout(() => (button.textContent = 'Copy'), 1500);
  });
}
