// FR-010/012: owner-supplied photos are presentation only, separate from server pricing.
// Source filenames and unmatched assets are recorded in public/images/menu/manifest.json.
type MenuPhotoItem = { id: string; image?: string }

const suppliedMenuPhotos: Record<string, string> = {
  'bhakhari-pizza': '/images/menu/bhakhari-pizza.webp',
  'pav-bhaji-tava-pulao': '/images/menu/butter-pavbhaji-tawa-pulao-combo.webp',
  'amul-cheese-dabeli': '/images/menu/cheese-dabeli.webp',
  'chole-kulcha': '/images/menu/chole-kulcha.webp',
  'dabeli-two': '/images/menu/dabeli-2-picies.webp',
  'fries': '/images/menu/fries.webp',
  'manchurian': '/images/menu/machurian.webp',
  'malai-garlic-puff': '/images/menu/malai-garlic-puff.webp',
  'tea': '/images/menu/masala-tea.webp',
  'noodle-burger': '/images/menu/noodle-burger.webp',
  'paneer-chilly': '/images/menu/paneer-chilly.webp',
  'paneer-royal': '/images/menu/paneer-royal-burger.webp',
  'paneer-rice': '/images/menu/paneer-special-rice.webp',
  'pav-bhaji': '/images/menu/pau-bhaji.webp',
  'peri-peri-fries': '/images/menu/peri-peri-fries.webp',
  'rajma-chawal': '/images/menu/rajma-chawal.webp',
  'samosa-two': '/images/menu/samosa.webp',
  'sev-malai-garlic-puff': '/images/menu/sev-malai-garlic-puff.webp',
  'spicy-paneer-royal': '/images/menu/spicy-paneer-burger.webp',
  'spicy-veggie-burger': '/images/menu/spicy-vegie-burger.webp',
  'cheese-paneer-naan': '/images/menu/tmc-special-cheese-butter-masala.webp',
  'paneer-naan': '/images/menu/tmc-special-paneer-butter-masala.webp',
  'tava-pulao': '/images/menu/tava-pulao.webp',
  'thums-up': '/images/menu/thumsup.webp',
  'vada-pav-one': '/images/menu/vadapau.webp',
  'vada-pav-two': '/images/menu/vadapau-2-pieces.webp',
  'veg-noodles': '/images/menu/veg-noodels.webp',
  'veggie-burger': '/images/menu/viggie-burger.webp',
  'water': '/images/menu/water-bottle.webp',
  'chole-samosa-chaat': '/images/menu/chole-samosa-chat.webp',
  'samosa-chaat': '/images/menu/samosa-chat.webp',
  'fried-rice': '/images/menu/sezwan-rice.webp',
  'aloo-puff': '/images/menu/aloo-puff.webp',
  'amul-cheese-puff': '/images/menu/amul-cheese-puff.webp',
  'dabeli-one': '/images/menu/dabeli.webp',
  'chole-rice': '/images/menu/chole-rice.webp',
  'pop': '/images/menu/pop.webp',
  'cheddar-cheese-slice': '/images/menu/cheddar-cheese-slice.webp',
  'spicy-dip': '/images/menu/spicy-dip.webp',
  'garlic-chutney': '/images/menu/garlic-chutney.webp',
  'butter-bun': '/images/menu/butter-bun.webp',
  'chutney': '/images/menu/chutneys.webp',
  'extra-cheese': '/images/menu/extra-cheese.webp',
  'garlic-naan': '/images/menu/garlic-naan.webp',
  'extra-kulcha': '/images/menu/kulcha.webp',
  'extra-naan': '/images/menu/butter-naan.webp',
}

export function menuPhoto(item: MenuPhotoItem): string | undefined {
  return suppliedMenuPhotos[item.id] ?? item.image
}

// Spicy Dip remains in Extras and also appears alongside burgers.
export function appearsInCategory(item: { id: string; category: string }, category: string): boolean {
  return item.category === category || (item.id === 'spicy-dip' && category === 'Burgers & fries')
}
