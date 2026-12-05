// What technicians found on earlier repairs of the same model, to show next to the fault picker
// (ux-behaviour B13). A fixed, fictional history per model, plus the faults logged on this demo's own
// RMAs, so a technician's new entry counts at once.
const PROFILE = [
  [/DJ Player|Turntable/, ['Jog wheel / platter', 'Display / screen', 'USB / connectivity', 'No boot / firmware', 'Power / PSU']],
  [/MIDI Controller|Keyboard|Synthesiser/, ['Pads / keys / faders', 'Encoder / pots', 'USB / connectivity', 'No boot / firmware', 'Power / PSU']],
  [/Audio Interface|Speaker|Theremin/, ['Audio output', 'Power / PSU', 'USB / connectivity', 'No fault found', 'Physical damage']],
  [/./, ['Power / PSU', 'USB / connectivity', 'No fault found', 'Physical damage', 'No boot / firmware']],
];
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function modelFaults(product, rmas, excludeId) {
  if (!product) return { repairs: 0, top: [] };
  const cats = PROFILE.find(([re]) => re.test(product.category || ''))[1];
  const h = hash(product.id);
  const counts = Object.fromEntries(cats.map((c, i) => [c, [18, 9, 6, 4, 2][i] + ((h >>> (i * 3)) % 5)]));
  let repairs = 30 + (h % 25);
  rmas.filter((r) => r.productId === product.id && r.id !== excludeId && r.service?.faultCategories?.length).forEach((r) => {
    repairs += 1;
    r.service.faultCategories.forEach((c) => { counts[c] = (counts[c] || 0) + 1; });
  });
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([cat, n]) => ({ cat, n }));
  return { repairs, top };
}
