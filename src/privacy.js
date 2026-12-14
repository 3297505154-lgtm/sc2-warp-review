// Only these fields may cross the export boundary. Never serialize the input model wholesale.
const shareSchema = {
  stats: ['f','w','m','g','mr','gr','u','c','rawC','lm','lg'],
  builds: ['u','start','end','dead'],
  tech: ['u','f'],
  units: ['u','f'],
  lost: ['u','f','by','incomplete'],
  transitions: ['f','u']
};

function shareRecord(source, view, demo = false) {
  const r = {
    last: source.last, version: source.version, build: source.build,
    map: demo ? 'White Rabbit LE' : '地图名已隐藏',
    speed: source.speed, nEv: source.nEv, matches: source.matches,
    players: source.players.map(player => {
      const safe = {
        id: player.id, race: player.race, result: player.result,
        skipped: player.skipped, name: '', otherTech: []
      };
      for (const [list, keys] of Object.entries(shareSchema)) {
        safe[list] = player[list].map(row => {
          const copy = {};
          for (const key of keys) {
            const val = row[key];
            if (Number.isFinite(val) || typeof val === 'boolean' || val === null) copy[key] = val;
            if (key === 'by' && typeof val === 'string' && Object.hasOwn(BY, val)) copy.by = val;
            if (key === 'u' && typeof val === 'string') {
              if (list === 'tech' ? techName(val) : Object.hasOwn(BY, val)) copy.u = val;
            }
          }
          return copy;
        });
      }
      return safe;
    })
  };
  return {r, view, demo};
}

function packJSON(v) {
  return JSON.stringify(v).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
}
