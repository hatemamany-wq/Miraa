// Original vector pieces: identical geometry, explicit light/dark fills on every platform.
const bodies={
 p:'<circle cx="32" cy="15" r="7"/><path d="M27 23h10l-2 9 5 11H24l5-11z"/>',
 r:'<path d="M19 11h7v7h5v-7h7v7h5v-7h3v15l-6 5 2 15H22l2-15-5-5z"/><path d="M24 27h16M26 36h12" fill="none"/>',
 n:'<path d="M22 45c0-10 5-16 14-20l-10 1-6 5-5-7 9-12 1-6 7 5c14 3 18 15 14 34z"/><path d="m24 17 9-3M29 22h2" fill="none"/>',
 b:'<path d="M32 7c-5 6-13 11-13 18 0 5 4 9 9 10l-5 10h18l-5-10c5-1 9-5 9-10 0-7-8-12-13-18z"/><path d="m29 15 8 10" fill="none"/>',
 q:'<path d="m17 20 9 9 6-13 6 13 9-9-6 25H23z"/><circle cx="16" cy="16" r="3"/><circle cx="32" cy="11" r="3"/><circle cx="48" cy="16" r="3"/><path d="M24 37h16" fill="none"/>',
 k:'<path d="M29 7h6v6h6v6h-6v7h-6v-7h-6v-6h6z"/><path d="M22 27c-9-10-14 5-4 11l6 7h16l6-7c10-6 5-21-4-11l-10 4z"/><path d="M25 38h14" fill="none"/>'
};
export function chessPiece(piece){
 if(!piece||!Object.hasOwn(bodies,piece.type)||!['w','b'].includes(piece.color))return '';
 const light=piece.color==='w',fill=light?'#fffaf0':'#182531',stroke=light?'#172c3d':'#d3e3d4';
 return `<svg class="chess-piece-svg" data-piece-color="${piece.color}" viewBox="0 0 64 64" aria-hidden="true" focusable="false" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${bodies[piece.type]}<path d="M22 45h20l3 7H19z"/><path d="M18 52h28l3 5H15z"/></svg>`;
}
