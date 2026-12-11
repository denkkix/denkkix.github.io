import { useState } from 'react'
import { Copy, Pencil, Plus, Trash2 } from 'lucide-react'
import ProductForm from './ProductForm'
import ProductImage from '../store/ProductImage'
import { ConfirmDialog } from '../ui/Overlay'
import { useStore } from '../../context/StoreContext'
import { useToast } from '../../context/ToastContext'
import { defaultSelection } from '../../domain/pricing'
import { formatBRL, formatHours } from '../../utils/format'

export default function ProductsTab() {
  const { products, settings, saveProduct, deleteProduct } = useStore()
  const toast = useToast()
  const [editing, setEditing] = useState(null) // null | 'new' | produto
  const [deleting, setDeleting] = useState(null)

  const run = async (action, message) => {
    try {
      await action()
      toast(message)
    } catch (error) {
      toast(error.message, 'error')
    }
  }

  const duplicate = (product) => {
    const { id: _id, createdAt: _createdAt, ...copy } = structuredClone(product)
    run(() => saveProduct({ ...copy, name: `${product.name} (cópia)` }), 'Produto duplicado')
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Produtos <span className="spec">({products.length})</span></h1>
        <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}><Plus className="size-4" /> Novo produto</button>
      </div>

      {!products.length && <p className="panel p-8 text-center text-muted">Nenhum produto cadastrado. Crie o primeiro em “Novo produto”.</p>}

      <ul className="space-y-3">
        {products.map((product) => (
          <li key={product.id} className="panel flex flex-col gap-3 p-3 sm:flex-row sm:items-center" data-testid="admin-product">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <ProductImage src={product.images[0]} alt="" filament={defaultSelection(product, settings).filament} className="size-16 shrink-0 rounded-xl border border-line" />
              <div className="min-w-0">
                <p className="truncate font-bold">{product.name}</p>
                <p className="text-sm text-muted">{product.category}, <span className="spec">{formatBRL(product.basePrice)}</span> base</p>
                <p className="spec text-xs text-muted">{formatHours(product.printHours)}, {product.weightGrams} g, camada {product.layerHeightMm} mm</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" className="btn btn-ghost !px-3" onClick={() => setEditing(product)}><Pencil className="size-4" /> Editar</button>
              <button type="button" className="btn btn-ghost !px-3" onClick={() => duplicate(product)}><Copy className="size-4" /> Duplicar</button>
              <button type="button" className="btn btn-ghost !px-3 !text-red-600 dark:!text-red-400" onClick={() => setDeleting(product)}><Trash2 className="size-4" /> Excluir</button>
            </div>
          </li>
        ))}
      </ul>

      {editing && <ProductForm product={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          title="Excluir produto"
          message={`“${deleting.name}” sairá da loja e dos carrinhos. Pedidos já feitos não mudam.`}
          confirmLabel="Excluir produto"
          onClose={() => setDeleting(null)}
          onConfirm={() => {
            run(() => deleteProduct(deleting.id), 'Produto excluído')
            setDeleting(null)
          }}
        />
      )}
    </div>
  )
}
