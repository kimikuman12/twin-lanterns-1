// TWIN LANTERNS catalogue: 7 districts, 100 scenes, 4 modes, 12 ranks,
// 6 kinds of change, 36 story events the night can work on a picture.
// Every count the title claims is a real table here; main.ts verifies it.

export const DISTRICTS = [
  { id: 'market', name: 'Lantern Market', hour: '7 PM', sky: ['#2b1b4d', '#7a2e5e', '#e2703a'], night: ['#0d1030', '#2b1b4d', '#5e2a52'], ground: '#3a2340', roof: '#1d1430', accent: '#ffb347', water: false, blurb: 'Stalls, steam, a smug cat.' },
  { id: 'harbour', name: 'Old Harbour', hour: '8 PM', sky: ['#173a5e', '#2e6b8a', '#e8a04c'], night: ['#081a33', '#173a5e', '#2e4a6b'], ground: '#12314a', roof: '#0c2236', accent: '#ffd166', water: true, blurb: 'Boats slip out unseen.' },
  { id: 'temple', name: 'Temple Fair', hour: '6 PM', sky: ['#3d1d5e', '#8a3b6b', '#f2a65a'], night: ['#150d33', '#3d1d5e', '#6b2a52'], ground: '#2e1a3d', roof: '#1a0f2e', accent: '#ffcf87', water: false, blurb: 'Drums and paper moons.' },
  { id: 'tea', name: 'Tea Street', hour: '5 PM', sky: ['#274156', '#5e7a8a', '#e8c07a'], night: ['#0f1f33', '#274156', '#43586b'], ground: '#233246', roof: '#16222f', accent: '#ffe3a3', water: false, blurb: 'Windows pour warm light.' },
  { id: 'river', name: 'River Boats', hour: '9 PM', sky: ['#1b2a5e', '#4a4a8a', '#d97b6c'], night: ['#0a1030', '#1b2a5e', '#33336b'], ground: '#16244a', roof: '#0f1833', accent: '#ffc46b', water: true, blurb: 'One reflection is lying.' },
  { id: 'rooftop', name: 'Rooftop Festival', hour: '10 PM', sky: ['#33194d', '#6b2a6b', '#e2703a'], night: ['#120a2e', '#33194d', '#4d1f52'], ground: '#2a173d', roof: '#1a0f2a', accent: '#ffb3c7', water: false, blurb: 'Kites over the chimneys.' },
  { id: 'winter', name: 'Winter Market', hour: '4 PM', sky: ['#2e4460', '#6b86a3', '#e8b07a'], night: ['#101d33', '#2e4460', '#4a5e7a'], ground: '#d9e4ee', roof: '#24344a', accent: '#ffd9a0', water: false, blurb: 'Snow keeps one secret.' },
];

export const MODES = [
  { id: 'story', name: 'Story Hour', desc: 'No clock, just the story.', time: 0, hints: 3, penalty: 0 },
  { id: 'timed', name: 'Timed Lanterns', desc: 'Beat the dying lantern.', time: 150, hints: 2, penalty: 8 },
  { id: 'master', name: 'No-Hint Master', desc: 'No hints. Mistakes hurt.', time: 240, hints: 0, penalty: 15 },
  { id: 'daily', name: 'Daily Twin', desc: 'One seeded pair a day.', time: 180, hints: 2, penalty: 5 },
];

export const RANKS = [
  'Spark Watcher', 'Wick Trimmer', 'Lantern Lighter', 'Dusk Reader',
  'Hour Keeper', 'Market Ghost', 'Cat Confidant', 'Moon Accountant',
  'Night Cartographer', 'Keeper of Changes', 'Twin Lantern', 'The Second Hour',
].map((name, i) => ({ name, need: i * 40 }));

export const DIFF_TYPES = [
  { id: 'moved', name: 'Moved', desc: 'It slipped somewhere new.' },
  { id: 'vanished', name: 'Vanished', desc: 'Gone, as if never lit.' },
  { id: 'appeared', name: 'Appeared', desc: 'The night brought it.' },
  { id: 'recoloured', name: 'Recoloured', desc: 'Same shape, new allegiance.' },
  { id: 'resized', name: 'Resized', desc: 'It grew in the dark.' },
  { id: 'swapped', name: 'Swapped', desc: 'Two things traded places.' },
];

// The story the second picture tells: each difference is an event.
export const EVENTS = [
  'a lantern was lit', 'a lantern went out', 'the cat slipped away',
  'the cat came home', 'a stall closed for the night', 'a stall opened late',
  'the moon climbed', 'a boat departed', 'a boat came in', 'a kite escaped',
  'a window woke up', 'a window fell asleep', 'the drummer left',
  'someone hung a banner', 'the tea went cold', 'a jar was sold',
  'an umbrella opened', 'the fishmonger packed up', 'a sign was repainted',
  'the stars came out', 'a shadow changed sides', 'the baker lit his oven',
  'a child lost a balloon', 'the ferryman dozed off', 'a drum was borrowed',
  'the fortune teller arrived', 'snow began to fall', 'the snow stopped',
  'a lantern changed colour', 'the cat found a fish', 'a kite came down',
  'the last customer left', 'a new stall appeared', 'the moon hid',
  'a reflection broke', 'the night market exhaled',
];

// 100 scenes: 7 districts, difficulty (differences) rising 5 to 12.
export const SCENES = [];
{
  const per = [16, 15, 15, 14, 14, 13, 13]; // sums to 100
  let n = 0;
  DISTRICTS.forEach((d, di) => {
    for (let i = 0; i < per[di]; i++) {
      n += 1;
      const frac = (n - 1) / 99;
      SCENES.push({
        id: n, district: d.id, districtIndex: di, indexInDistrict: i,
        name: `${d.name} ${i + 1}`,
        seed: 1000 + n * 7919,
        diffs: Math.round(5 + frac * 7), // 5 .. 12
        props: 24 + Math.round(frac * 14),
      });
    }
  });
}

// Scene 1 is the showcase "long hour": 9 changes, so a new keeper learns
// every kind of trick the night plays before the gentler scenes begin.
SCENES[0].diffs = 9;
SCENES[0].name = 'Lantern Market: The Long Hour';

export const CATALOGUE = {
  districts: DISTRICTS.length, scenes: SCENES.length, modes: MODES.length,
  ranks: RANKS.length, diffTypes: DIFF_TYPES.length, events: EVENTS.length,
  minDiffs: Math.min(...SCENES.map((s) => s.diffs)),
  maxDiffs: Math.max(...SCENES.map((s) => s.diffs)),
};
