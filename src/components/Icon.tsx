const paths: Record<string, string> = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z',
  school: 'M3 21V8l9-5 9 5v13 M3 10h18 M8 21v-6h8v6 M7 11h.01 M12 11h.01 M17 11h.01',
  'credit-card': 'M3 5h18v14H3z M3 9h18 M7 15h4',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6',
  chart: 'M4 19V5 M4 19h17 M8 15l4-4 3 2 5-7',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8 M3 3v5h5 M12 7v5l3 2',
  info: 'M12 16v-4 M12 8h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 21v-2a4 4 0 0 0-3-3.9 M16 3.1a4 4 0 0 1 0 7.8',
  briefcase: 'M3 7h18v14H3z M8 7V4h8v3 M3 12h18 M10 12v2h4v-2',
  book: 'M4 4.5A2.5 2.5 0 0 1 6.5 2H20v18H6.5A2.5 2.5 0 0 1 4 17.5z M4 17a2.5 2.5 0 0 1 2.5-2.5H20 M8 6h8',
  calendar: 'M4 4h16v17H4z M8 2v4 M16 2v4 M4 9h16 M8 13h2 M14 13h2 M8 17h2',
  clipboard: 'M8 4h8l1 2h3v15H4V6h3z M9 4a3 3 0 0 1 6 0 M8 11h8 M8 15h8',
  tasks: 'M9 6h11 M9 12h11 M9 18h11 M3 6l1 1 2-2 M3 12l1 1 2-2 M3 18l1 1 2-2',
  wallet: 'M3 5h17v15H3z M3 8h17 M15 13h5 M16 13h.01 M6 5V3h12',
  megaphone: 'M3 11v3h4l10 5V6L7 11z M7 14l2 6h4l-2-4 M19 9a4 4 0 0 1 0 7',
  folder: 'M3 6h7l2 2h9v12H3z M3 10h18',
  report: 'M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h5',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 2.9-.2-.1a1.7 1.7 0 0 0-1.8.2l-.1.1h-3.4l-.1-.2a1.7 1.7 0 0 0-1.5-1.1h-.2l-2.9-1.7.1-.2a1.7 1.7 0 0 0-.2-1.8l-.1-.1v-3.4l.2-.1a1.7 1.7 0 0 0 1.1-1.5v-.2l1.7-2.9.2.1a1.7 1.7 0 0 0 1.8-.2l.1-.1h3.4l.1.2a1.7 1.7 0 0 0 1.5 1.1h.2l2.9 1.7-.1.2a1.7 1.7 0 0 0 .2 1.8l.1.1v3.4z',
  user: 'M20 21a8 8 0 0 0-16 0 M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10',
  search: 'm20 20-4.5-4.5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',
  chevron: 'm9 18 6-6-6-6',
  plus: 'M12 5v14 M5 12h14',
  close: 'M18 6 6 18 M6 6l12 12',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  more: 'M5 12h.01 M12 12h.01 M19 12h.01',
  arrow: 'M5 12h14 M13 6l6 6-6 6',
  download: 'M12 3v12 M7 10l5 5 5-5 M4 19v2h16v-2',
  filter: 'M4 6h16 M7 12h10 M10 18h4',
  check: 'm5 12 4 4L19 6',
  logout: 'M10 17l5-5-5-5 M15 12H3 M21 3v18',
}

export function Icon({ name, size = 18, className = '' }: { name: string; size?: number; className?: string }) {
  const path = paths[name] ?? paths.grid
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>
}
