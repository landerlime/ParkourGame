// Three transfers, then kick out from panel five of the last gallery.
// Aim just beyond the centre so the head clears the near lip as well.
export const flightLine=[
  [212,32],[212,27],[209,24],[204,24,'j'],
  [184.8,24,'k'],[178.8,28.16],[161,28.16,'k'],
  [154,24],[132.8,24,'k'],[125.8,28.16],[94.5,28.16,'k'],
  [50.82,10.42],[41.5,6.85]
];

// A steeper cut at gallery two reaches the old track ahead of the third
// row of walls. Let the feet turn west before chaining five quick hops.
export const crossoverLine=[
  ...flightLine.slice(0,7),[149.5,12,'j',5],[130,10],[62,10]
];
