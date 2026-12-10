(() => {
  const grid = document.querySelector('[data-static-grid]');
  if (!grid) return;
  const cards = [...grid.children];
  const empty = document.querySelector('[data-static-empty]');
  const search = document.querySelector('[data-static-search]');
  const sort = document.querySelector('[data-static-sort]');
  const chips = [...document.querySelectorAll('[data-game-chip]')];
  const params = new URLSearchParams(location.search);
  let game = params.get('game') || '';
  let cat = params.get('cat') || '';
  const chip = (key) => chips.find((c) => (c.dataset.gameChip || '') === key);
  const select = (key) => chips.forEach((c) => c.classList.toggle('on', c === chip(key)));
  const apply = () => {
    const q = (search?.value || '').trim().toLowerCase();
    let shown = 0;
    for (const node of cards) {
      const matchGame = !game || node.dataset.game === game;
      const matchCat = !cat || node.dataset.cat === cat;
      const matchText = !q || node.querySelector('.pcard-name')?.textContent.toLowerCase().includes(q);
      const on = matchGame && matchCat && matchText;
      node.style.display = on ? '' : 'none';
      if (on) shown += 1;
    }
    if (empty) empty.hidden = shown !== 0;
  };
  chips.forEach((c) => c.addEventListener('click', (event) => {
    event.preventDefault();
    game = c.dataset.gameChip || '';
    cat = '';
    select(game);
    history.replaceState(null, '', game ? '?game=' + game : location.pathname);
    apply();
  }));
  search?.addEventListener('input', apply);
  sort?.addEventListener('change', () => {
    const mode = sort.value;
    const key = (node) => Number(mode === 'price_asc' || mode === 'price_desc' ? node.dataset.price : node.dataset.newest);
    const dir = mode === 'price_desc' || mode === 'newest' ? -1 : 1;
    cards.sort((a, b) => (key(a) - key(b)) * dir);
    cards.forEach((node) => grid.appendChild(node));
  });
  select(game);
  apply();
})();
