// جولة قصيرة في مشروع واحد. تقدّم الكلمات مستقل عن خطوات المشروع.
export function cardsOf(project) {
  return Array.isArray(project?.words) ? project.words.filter(c =>
    typeof c?.term === 'string' && c.term.trim() && typeof c.meaning === 'string' && c.meaning.trim()) : [];
}

export function parseCards(input, previous = []) {
  const known = new Map(previous.map(c => [c.term.toLowerCase(), c]));
  const seen = new Set();
  const cards = [];
  for (const [i, line] of input.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    const parts = line.split('|').map(s => s.trim());
    const [term, meaning, example = ''] = parts;
    if (!term || !meaning || parts.length > 3 || seen.has(term.toLowerCase())) return { error: i + 1 };
    const key = term.toLowerCase();
    seen.add(key);
    const old = known.get(key);
    const doneOn = old?.meaning === meaning && old.doneOn;
    cards.push({ term, meaning, example, ...(doneOn ? { doneOn, reviewedAt: old.reviewedAt || 0 } : {}) });
  }
  return { cards };
}

export function startRound(project, size, random = Math.random) {
  const deck = cardsOf(project);
  const fresh = deck.filter(c => !c.doneOn);
  const cards = (fresh.length ? fresh : [...deck].sort((a, b) =>
    String(a.doneOn).localeCompare(String(b.doneOn)) || (a.reviewedAt || 0) - (b.reviewedAt || 0)))
    .slice(0, size === 1 ? 1 : 3);
  const questions = cards.map(c => {
    const others = [...new Set(deck.map(o => o.meaning).filter(m => m !== c.meaning))];
    const choices = [c.meaning];
    while (others.length && choices.length < 3) {
      const [next] = others.splice(Math.floor(random() * others.length), 1);
      choices.splice(Math.floor(random() * (choices.length + 1)), 0, next);
    }
    return { ...c, choices };
  });
  return { gid: String(project.id), questions, index: 0, review: !fresh.length };
}

export function journeyProject(sys, ui) {
  return [sys.activeChain, ...sys.extraActiveProjects].filter(Boolean)
    .find(ch => String(ch.project.id) === ui.journeyId) || sys.activeChain;
}
