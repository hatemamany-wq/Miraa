// A session seed keeps the order stable while reading or receiving snapshots.
// Neither a publication timestamp nor an author-supplied rank changes placement.
export function shuffledFeed(items, seed) {
  const score = id => {
    let h = 2166136261;
    for (const c of `${seed}:${id}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return h >>> 0;
  };
  return [...items].sort((a,b) => score(a.id)-score(b.id) || String(a.id).localeCompare(String(b.id)));
}
export function bunnyEmbed(value, library='853352') {
  try {
    const u=new URL(value);
    if(u.protocol!=='https:'||u.hostname!=='player.mediadelivery.net')return '';
    const m=u.pathname.match(/^\/(?:play|embed)\/(\d+)\/([a-f0-9-]{36})$/i);
    if(!m||m[1]!==library||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(m[2]))return '';
    return `https://player.mediadelivery.net/embed/${m[1]}/${m[2]}?autoplay=false&muted=false&preload=false`;
  }catch{return '';}
}
