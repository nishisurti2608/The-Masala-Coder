import { hydrateRoot } from 'react-dom/client'
import { PublicPreview } from './PublicPreview'
const items = JSON.parse(document.getElementById('menu-data')!.textContent!)
hydrateRoot(document.getElementById('preview-root')!, <PublicPreview items={items} />)
