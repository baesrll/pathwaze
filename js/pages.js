// Every page has an address of its own: "/" is every train, then one page per railroad. Each of them has alerts, reports, a trip planner and an about page:
// /alerts, /subway-alerts and so on. A station or a line is its railroad's page with ?station= or ?line= after it. The website's server reads this list too.
export const RAIL = [
  { sys: 'ALL', slug: '', tab: 'All trains', title: 'Live 3D map of PATH, subway, NJ Transit and Metro-North trains', about: 'Every PATH, New York City subway, NJ Transit and Metro-North train on one live 3D map.' },
  { sys: 'PATH', slug: 'path', tab: 'PATH', title: 'PATH train map', about: 'Every PATH train between New Jersey and Manhattan on a live 3D map, with arrivals, alerts and 3D stations.' },
  { sys: 'SUB', slug: 'subway', tab: 'Subway', title: 'NYC subway map', about: 'New York City subway trains on a live 3D map, with arrivals at every station and service alerts.' },
  { sys: 'NJT', slug: 'nj-transit', tab: 'NJ Transit', title: 'NJ Transit train map', about: 'NJ Transit trains and light rail on a 3D map, with times at every station.' },
  { sys: 'BUS', slug: 'buses', tab: 'Buses', title: 'NJ Transit bus map', about: 'NJ Transit buses in Hudson County and Newark, and to Manhattan, on a 3D map with times at every stop.' },
  { sys: 'TAXI', slug: 'taxis', tab: 'Taxis', title: 'NYC taxi map', about: 'Yellow taxis on New York’s real streets in 3D, with about what each ride costs. Example rides: taxis don’t share where they are.' },
  { sys: 'MN', slug: 'metro-north', tab: 'Metro-North', title: 'Metro-North train map', about: 'Metro-North trains on a live 3D map, from Grand Central to the Hudson Valley and Connecticut.' },
  { sys: 'WDW', slug: 'monorail', tab: 'Monorail', title: 'Disney Monorail map', about: 'Walt Disney World’s monorails on a 3D map, with typical times, and ride wait times in the parks.' },
  { sys: 'SKY', slug: 'skyliner', tab: 'Skyliner', title: 'Disney Skyliner map', about: 'Walt Disney World’s Skyliner gondolas on a 3D map: real cables, towers and stations, cabins to ride along in, and ride wait times.' },
  { sys: 'DIB', slug: 'disney-buses', tab: 'Disney Buses', title: 'Disney World bus map', about: 'Walt Disney World’s buses on a 3D map: every hotel, the four parks and Disney Springs, with estimated times and ride wait times.' },
];
const PARTS = { home: '', alerts: 'alerts', poster: 'poster', reports: 'reports', trip: 'plan', about: 'about' }, WORDS = { alerts: 'Service alerts', poster: 'Poster maker', reports: 'Rider reports', trip: 'Trip planner', about: 'About' };
const OTHER = { taxi: 'taxis', cab: 'taxis', cabs: 'taxis', 'yellow-cab': 'taxis', 'nyc-taxis': 'taxis',  njt: 'nj-transit', njtransit: 'nj-transit', 'new-jersey-transit': 'nj-transit', bus: 'buses', metronorth: 'metro-north', mta: 'subway', nyc: 'subway', disney: 'monorail', 'disney-monorail': 'monorail', 'disney-skyliner': 'skyliner', skyline: 'skyliner', 'disney-skyline': 'skyliner', gondola: 'skyliner', gondolas: 'skyliner', 'disney-bus': 'disney-buses', 'disney-transport': 'disney-buses', home: '', plan: 'plan', trip: 'plan', map: '' }; // what people may type
export const page = sys => RAIL.find(p => p.sys === sys);
// Buses and the Skyliner have no rider reports, so they share everyone's. Taxis have no alerts and no trip planner either
export const has = (sys, name) => !(name === 'poster' && !['ALL', 'PATH', 'SUB', 'NJT', 'MN'].includes(sys) || ['BUS', 'DIB', 'SKY'].includes(sys) && name === 'reports' || sys === 'TAXI' && ['reports', 'alerts', 'trip'].includes(name));
export const address = (sys, name = 'home') => { if (!has(sys, name)) sys = 'ALL'; return [page(sys).slug, PARTS[name] ?? ''].filter(Boolean).join('-'); };
export const heading = (sys, name = 'home') => { const w = WORDS[name], t = page(sys).tab; return (!w ? page(sys).title : sys === 'ALL' ? w : name === 'about' ? `About ${t}` : `${t} ${w.toLowerCase()}`) + ' · Pathwaze'; };
const safe = t => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
// index.html as sent for one page, with that page's own title and description: for search engines and shared links
export const head = (html, { sys, name }) => html.replace(/<title>[^<]*<\/title>/, () => `<title>${safe(heading(sys, name))}</title>`).replace(/(<meta name="description" content=")[^"]*/, (m, a) => a + safe(page(sys).about));
const all = new Map(RAIL.flatMap(p => Object.keys(PARTS).filter(n => has(p.sys, n)).map(n => [address(p.sys, n), { sys: p.sys, name: n }])));
export const find = path => all.get(path.replace(/^\//, '')); // { sys, name }, or nothing
// the right address for one typed a little differently: a capital letter, a slash at the end, another name for it
export const meant = path => { const t = path.replace(/^\/+|\/+$/g, '').toLowerCase(); if (['live', 'youtube', 'watch', 'stream', 'tv'].includes(t) && path !== '/live') return '/live'; /* live.html, a page of its own */ if (['recap', 'disney-recap', 'disneyrecap', 'disney/recap', 'monorail-recap'].includes(t) && path !== '/disney-recap') return '/disney-recap'; /* disney-recap.html, too */ if (['rides', 'disney-rides', 'disneyrides', 'disney/rides', 'ride-waits', 'waits', 'wait-times'].includes(t) && path !== '/disney-rides') return '/disney-rides'; const s = Object.hasOwn(OTHER, t) ? OTHER[t] : t; return all.has(s) ? '/' + s : null; };
