// Only list complete sprites. Unavailable looks share the base artwork.
export const buddySprites: Record<number, number[]> = {
  18: [0],
  19: [0, 5, 6, 8],
};
export function spriteForm(id: number, form: number) {
  return buddySprites[id]?.includes(form) ? form : 0;
}
