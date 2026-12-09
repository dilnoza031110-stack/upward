export const avatarCatalog = [
  { key: 'sprout', label: 'Sprout', cost: 0 },
  { key: 'sun', label: 'Sunbeam', cost: 0 },
  { key: 'cat', label: 'Little cat', cost: 0 },
  { key: 'rabbit', label: 'Bunny', cost: 0 },
  { key: 'bird', label: 'Bluebird', cost: 0 },
  { key: 'flower', label: 'Daisy', cost: 0 },
  { key: 'fish', label: 'Goldfish', cost: 0 },
  { key: 'cosmic-cat', label: 'Cosmic cat', cost: 220 },
] as const

export type AvatarKey = (typeof avatarCatalog)[number]['key']

export function getAvatarCost(key: string) {
  return avatarCatalog.find((avatar) => avatar.key === key)?.cost
}
