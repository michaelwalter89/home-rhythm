const paths={
 health:'M12 21 3.5 12.2C-2 5.8 6.6-.8 12 5.6 17.4-.8 26 5.8 20.5 12.2Z',
 exercise:'M2 12h5l3-8 4 16 3-8h5',
 board:'M3 4h18v16H3zM9 4v16M15 4v16',
 library:'M4 4v16M8 4v16M12 5v15M16 4l5 15',
 history:'M3 11a9 9 0 1 1 2.5 7M3 5v6h6M12 7v6l3 2',
 settings:'M9 4l1-2h4l1 2 2 1 2.5-.1 2 3.5L20 11v2l1.5 2.6-2 3.5L17 19l-2 1-1 2h-4l-1-2-2-1-2.5.1-2-3.5L4 13v-2L2.5 8.4l2-3.5L7 5z M15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0',
 calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4M16 3v4',
 pool:'M2 14l4-9h12l4 9v6H2zM2 14h6l1.5 2.5h5L16 14h6',
 other:'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M2 20q0-5.5 8-5.5t8 5.5M17 5q5 3 0 6M19 15q3 1 3 5',
 later:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11zM17 3v6M14 6h6',
 plus:'M5 12h14M12 5v14', close:'M6 6l12 12M6 18 18 6',
 tick:'M4.5 12l5 5 10-11',undo:'M9 5 3 11l6 6M4 11h10q7 0 7 8',
 time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
 edit:'M4 16 16 4q3-3 5 2L8 20l-5 1zM14 6l4 4',
 up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',
 home:'M2 11l10-9 10 9M5 9v12h14V9M10 21v-7h4v7',
 restore:'M4 16v5h16v-5M12 16V3M7 8l5-5 5 5',
 save:'M4 16v5h16v-5M12 3v13M7 11l5 5 5-5',
 move:'M4 9l4-4 4 4M8 5v14M20 15l-4 4-4-4M16 19V5',
 repeat:'M4 11V8q0-2 2-2h13l-3-3M19 6l-3 3M20 13v3q0 2-2 2H5l3 3M5 18l3-3',
 leaf:'M20 3Q3 3 5 15Q6 20 13 18Q20 16 20 3M3 21l11-12',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5M12 7v.5',
 filter:'M3 7h5m4 0h9M3 17h10m4 0h4M8 5h4v4H8zM13 15h4v4h-4z'
}
export function icon(name,size=20){
 const content=name==='grip'?[6,12,18].map(y=>[9,15].map(x=>`<circle cx="${x}" cy="${y}" r="1.65" stroke="none" fill="currentColor"/>`).join('')).join(''):`<path d="${paths[name]}"/>`
 return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8">${content}</svg>`
}
