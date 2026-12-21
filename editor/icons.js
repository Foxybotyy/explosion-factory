const paths={
menu:'M3 5h18M3 12h18M3 19h18',undo:'M9 4 3 10l6 6M4 10h10q6 0 6 6v3',redo:'m15 4 6 6-6 6m5-6H10q-6 0-6 6v3',
folder:'M3 18V5h6l3 3h9v11H3l3-8h15',save:'M4 21V3h12l5 5v13H4M8 3v6h7V3M8 21v-8h9v8',
code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4 10 20',download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
controls:'M4 6h7m5 0h4M4 12h2m5 0h9M4 18h9m5 0h2M11 4v4h5V4zM6 10v4h5v-4zM13 16v4h5v-4z',
list:'M4 5h2M4 12h2M4 19h2M10 5h11M10 12h11M10 19h11',
grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',cube:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10',
scene:'M3 4h18v16H3zM3 16l6-6 5 5 3-3 4 4M16 8h1',nodes:'M3 4h6v5H3zM15 15h6v5h-6zM9 6h1q2 0 2 3v6q0 3 3 3',
maximize:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',minimize:'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6',
orbit:'m2 11 8-2 4-7 6 18-18-9Z',focus:'M3 8V4h5m8 0h5v4m0 8v4h-5M8 20H3v-4m13-4a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
spin:'m17 8 4 3-4 3m4-3c0-6-18-6-18 0 0 5 10 6 13 5',fire:'M12 2C12 7 5 9 5 14a7 7 0 0 0 14 0q0-4-3-6v4c-2-2 0-6-4-10Z',
hammer:'m4 20 9-10 2 2-9 10zM8 6l4-4 9 9-4 4zm9-4 5 5-3 3',damage:'m8 3 5 6-4 3 6 9m-4-7 6-1 4-5m-11 8-7 2',
camera:'M3 7h5l2-3h4l2 3h5v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
back:'M5 5v14M19 5v14L9 12Z',play:'M6 4v16l13-8z',pause:'M8 5v14m8-14v14',next:'M19 5v14M5 5v14l10-7z',
loop:'M3 12V9q0-3 3-3h14l-3-3m3 3-3 3m4 3v3q0 3-3 3H4l3 3m-3-3 3-3',
mute:'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m-5 0 5-5',volume:'M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6m3-9q6 6 0 12',
trash:'M4 6h16M10 3h4m4 3-1 15H7L6 6m4 4v7m4-7v7',x:'m5 5 14 14M5 19 19 5'
};
export function icon(button,name){
 button.querySelector('svg')?.remove();
 button.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(name==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(name==='pause'?3:1.7)+'" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[name]+'"/></svg>');
}
export function icons(){for(const el of document.querySelectorAll('[data-icon]'))icon(el,el.dataset.icon)}
