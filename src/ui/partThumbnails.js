export function partThumbnail(slot, family = 'A') {
  return new URL(`../assets/parts/part-${slot}-${family}.svg`, import.meta.url).href;
}

export function createPartImage(slot, family, name) {
  const image = document.createElement('img');
  image.className = 'part-thumbnail';
  image.src = partThumbnail(slot, family);
  image.alt = `${name}, familia ${family}`;
  // El arrastre pertenece a la tarjeta, no al archivo de imagen.
  image.draggable = false;
  image.width = 180;
  image.height = 140;
  return image;
}
