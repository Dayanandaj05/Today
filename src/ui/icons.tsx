const PATHS = {
  today: 'M4 5h9v14H4zM16 5h4v6h-4zM16 14h4v5h-4z', wardrobe: 'M12 9V8a2 2 0 1 0-2-2M12 9l9 7.5c.6.6.2 1.5-.6 1.5H3.6c-.8 0-1.2-.9-.6-1.5z', add: 'M12 5v14M5 12h14',
  shop: 'M5 8h14l1 12H4zM9 8a3 3 0 0 1 6 0', you: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1-4 4-5.5 8-5.5s7 1.5 8 5.5',
}
export const NavIcon = ({ name }: { name: keyof typeof PATHS }) => <svg aria-hidden viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round"><path d={PATHS[name]} /></svg>
