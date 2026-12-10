/** Builds dashboard numbers from the list of leads. Pure function, easy to test. */
export function buildStats(leads, today = new Date().toISOString().slice(0, 10)) {
  const byStatus = {};
  const byPlatform = {};
  const wonValue = {};
  let connectsSpent = 0;

  for (const l of leads) {
    byStatus[l.status] = (byStatus[l.status] || 0) + 1;
    const p = (byPlatform[l.platform] ||= { total: 0, won: 0, lost: 0, connects: 0 });
    p.total += 1;
    p.connects += l.connects;
    connectsSpent += l.connects;
    if (l.status === 'won') {
      p.won += 1;
      wonValue[l.currency] = (wonValue[l.currency] || 0) + l.budget;
    }
    if (l.status === 'lost') p.lost += 1;
  }

  const won = byStatus.won || 0;
  const lost = byStatus.lost || 0;
  const closed = won + lost;
  const followUpsDue = leads
    .filter((l) => l.next_follow_up && l.next_follow_up <= today && !['won', 'lost'].includes(l.status))
    .sort((a, b) => a.next_follow_up.localeCompare(b.next_follow_up));

  return {
    total: leads.length,
    byStatus,
    byPlatform,
    connectsSpent,
    wonValue,
    winRate: closed ? Math.round((won / closed) * 100) : null,
    followUpsDue,
  };
}
