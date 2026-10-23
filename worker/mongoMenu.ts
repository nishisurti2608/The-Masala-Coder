import { quoteCart } from './cartQuote.ts'
import type { MenuRow } from './cartQuote.ts'
import type { MongoStore } from './mongoStore.ts'

export function mongoQuote(request: Request, store: MongoStore): Promise<Response> {
  return quoteCart(request, async ids => {
    const categories = await store.collection('menu_categories').find({ is_active: 1 }, { projection: { _id: 1 } }).toArray()
    const items = await store.collection('menu_items').find({ _id: { $in: ids }, is_active: 1, category_id: { $in: categories.map(category => category._id) } }).toArray()
    return items.map(item => ({ id: item.id, name: item.name, base_price_cents: item.base_price_cents, is_out_of_stock: item.is_out_of_stock })) as MenuRow[]
  })
}
