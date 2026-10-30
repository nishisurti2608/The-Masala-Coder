const categoryIcons: Record<string, string> = {
  Snacks: 'snacks', 'Burgers & fries': 'burgers', 'Indo Chinese': 'indo-chinese', Combos: 'combos', Drinks: 'drinks', Extras: 'extras',
}

export function CategoryIcon({ category }: { category: string }) {
  const icon = categoryIcons[category]
  const burger = category === 'Burgers & fries'
  return icon ? <img className={`category-icon category-icon-uploaded${burger ? ' category-icon-burger' : ''}`} src={`/images/categories/${icon}.svg`} alt="" width={burger ? 60 : 72} height={burger ? 46 : 56} loading="lazy" /> : <span aria-hidden="true">✦</span>
}
