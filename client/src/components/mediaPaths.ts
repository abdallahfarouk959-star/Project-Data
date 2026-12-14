export type MediaKind = 'teams' | 'sponsors' | 'games' | 'tournaments';

const aliases: Record<string, string> = {
  'furia-esports': 'furia',
  'counter-strike-2': 'counter-strike-2',
  cs2: 'counter-strike-2',
  fc27: 'fifa-26',
  pubg: 'pubg-mobile'
};

export function mediaSlug(name: string) {
  const slug = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return aliases[slug] ?? slug;
}

export function mediaPaths(kind: MediaKind, name: string) {
  const extensions = kind === 'tournaments' ? ['jpg', 'png', 'webp'] : ['png', 'jpg', 'webp'];
  return extensions.map(extension => `/assets/media/${kind}/${mediaSlug(name)}.${extension}`);
}
