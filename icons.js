const icons = {
  trend:'M3 18l6-8 5 4 7-10M15 4h6v6M3 21h18',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 018 0v3M12 14v3',
  moon:'M20 15A9 9 0 019 4a9 9 0 1011 11Z',
  book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5Q17 3 12 6v15',
  plus: 'M12 5v14M5 12h14',
  home: 'M3 3h7v8H3z M14 3h7v5h-7z M3 15h7v6H3z M14 12h7v9h-7z',
  folder: 'M3 7V5a1 1 0 011-1h6l2 3h8a1 1 0 011 1v11a1 1 0 01-1 1H4a1 1 0 01-1-1z M3 10h18',
  stack: 'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
  user: 'M5 21v-2a7 6 0 0114 0v2 M16 7a4 4 0 11-8 0 4 4 0 118 0Z',
  settings: 'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 11-4 0 2 2 0 114 0ZM17 17a2 2 0 11-4 0 2 2 0 114 0Z',
  check: 'M5 12l4 4L19 6',
  next: 'M5 12h14m-6-6 6 6-6 6',
  prev: 'M19 12H5m6 6-6-6 6-6',
  right: 'M9 6l6 6-6 6',
  close: 'M6 6l12 12M6 18L18 6',
  menu: 'M3 5h18M3 12h18M3 19h18',
  pen: 'M4 16 16 4a2 2 0 013 0l1 1a2 2 0 010 3L8 20l-5 1z M14 6l4 4',
  copy: 'M9 8h11v13H9z M5 16H3V3h11v2',
  file: 'M5 3h9l5 5v13H5z M14 3v6h5M9 13h6m-6 4h6',
  play: 'M6 4l14 8-14 8z',
  up: 'M12 16V3M7 8l5-5 5 5M4 15v6h16v-6',
  down: 'M12 3v13m-5-5 5 5 5-5M4 15v6h16v-6',
  large: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  arrow: 'M6 18 18 6M6 6h12v12',
  ai: 'M10 4c1.5 6.4 2 7 8 8.5-6 1-7 2.5-8 8.5-1.5-6-2.5-7.5-8-8.5C8 11 9 10.5 10 4Z M19 2v6m-3-3h6',
  phone: 'M7 2h10a1 1 0 011 1v18a1 1 0 01-1 1H7a1 1 0 01-1-1V3a1 1 0 011-1z M11 18h2',
  video: 'M2 6h14v13H2z M16 10l6-3v11l-6-3',
  refresh: 'M20 9a8 8 0 10-1 8M20 4v6h-6',
  mic: 'M9 5a3 3 0 016 0v7a3 3 0 01-6 0z M5 11a7 7 0 0014 0m-7 7v4',
  clock: 'M21 12a9 9 0 11-18 0 9 9 0 1118 0ZM12 7v5l3 2',
  cloud: 'M8 18H6a4 4 0 010-8 6 6 0 0112-1 5 5 0 010 10M9 15l3 3 5-6',
  save: 'M4 4h12l4 4v12H4z M8 4v6h7V4M8 20v-6h8v6',
  photo: 'M3 4h18v16H3z M3 17l5-6 4 4 3-3 6 6M16 8h.1',
};
function icon(k, n = 18) {
  return (
    '<svg aria-hidden="true" width="' +
    n +
    '" height="' +
    n +
    '" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[k] +
    '"/></svg>'
  );
}
