const paths = {
  cart: 'M2 3h3l3 12h11l3-9H6M9 20h.01M18 20h.01',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  bag: 'M5 7h14l1 14H4L5 7ZM8 9V6a4 4 0 0 1 8 0v3',
  clock: 'M12 7v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  phone: 'M7 3H3c-1 10 8 19 18 18v-4l-5-2-2 3a17 17 0 0 1-8-8l3-2-2-5Z',
  info: 'M12 11v6m0-10v1M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  book: 'M12 5v16M3 3l9 2 9-2v15l-9 3-9-3V3Z',
  flame: 'M13 2s1 6-3 8c0-2-1-3-1-3s-5 4-5 9a8 8 0 0 0 16 0c0-6-7-14-7-14ZM12 13s-4 4-2 6c2 2 6-1 2-6Z',
  snack: 'm3 19 7-15c1-2 3-2 4 0l7 15H3Zm5-1 4-11 4 11M7 19h10',
  burger: 'M3 10C3 0 21 0 21 10H3Zm0 4h18M4 18h16v3H4v-3ZM9 7h.1M14 6h.1',
  bowl: 'M2 12h20c-1 6-4 9-10 9S3 18 2 12Zm4-3V3m6 6V2m6 7V3',
  combo: 'M3 6h18v15H3V6Zm0 7h18M8 3h8M8 17h8',
  cup: 'M5 3h12v16H5V3Zm12 2h3a3 3 0 0 1 0 6h-3M3 22h16',
  extras: 'M6 2v20M18 2v20M2 6h8v5H2V6Zm12 8h8v5h-8v-5Z',
}

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}
