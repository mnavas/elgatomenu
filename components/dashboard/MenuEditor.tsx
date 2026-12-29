'use client'

import { useState, useRef } from 'react'
import Image from 'next/image'
import type { Category, MenuItem } from '@/lib/types'
import Icon from '@/components/ui/Icon'
import OptionsEditor, { type DraftGroup } from './OptionsEditor'
import PasteMenu from './PasteMenu'

interface Props {
  initialCategories: Category[]
  initialItems: MenuItem[]
  currencySymbol: string
}

type EditingItem = {
  id: string | null // null = new
  category_id: string | null
  name: string
  description: string
  price: string
  emoji: string
  available: boolean
  options: DraftGroup[]
}

const EMPTY_ITEM: EditingItem = {
  id: null,
  category_id: null,
  name: '',
  description: '',
  price: '',
  emoji: '',
  available: true,
  options: [],
}

export default function MenuEditor({ initialCategories, initialItems, currencySymbol }: Props) {
  const [categories, setCategories] = useState<Category[]>(initialCategories)
  const [items, setItems]           = useState<MenuItem[]>(initialItems)

  // Category inline editing
  const [editingCatId, setEditingCatId]   = useState<string | 'new' | null>(null)
  const [catNameDraft, setCatNameDraft]   = useState('')

  // Item form
  const [editingItem, setEditingItem]     = useState<EditingItem | null>(null)

  const [pasting, setPasting]   = useState(initialItems.length === 0)
  const [busy, setBusy]         = useState(false)
  const [error, setError]       = useState('')
  const [uploadingImg, setUploadingImg] = useState(false)

  const catInputRef  = useRef<HTMLInputElement>(null)
  const itemNameRef  = useRef<HTMLInputElement>(null)
  const imageFileRef = useRef<HTMLInputElement>(null)

  // ─── Category actions ────────────────────────────────────────

  function startNewCat() {
    setEditingCatId('new')
    setCatNameDraft('')
    setTimeout(() => catInputRef.current?.focus(), 0)
  }

  function startEditCat(cat: Category) {
    setEditingCatId(cat.id)
    setCatNameDraft(cat.name)
    setTimeout(() => catInputRef.current?.focus(), 0)
  }

  async function saveCat() {
    const name = catNameDraft.trim()
    if (!name) { setEditingCatId(null); return }
    setBusy(true)
    setError('')
    try {
      if (editingCatId === 'new') {
        const res = await fetch('/api/menu/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, sort_order: categories.length }),
        })
        if (!res.ok) throw new Error((await res.json()).error)
        const created: Category = await res.json()
        setCategories(prev => [...prev, created])
      } else {
        const res = await fetch(`/api/menu/categories/${editingCatId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name }),
        })
        if (!res.ok) throw new Error((await res.json()).error)
        const updated: Category = await res.json()
        setCategories(prev => prev.map(c => c.id === updated.id ? updated : c))
      }
      setEditingCatId(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function deleteCat(cat: Category) {
    const count = items.filter(i => i.category_id === cat.id).length
    const msg = count > 0
      ? `¿Eliminar la categoría "${cat.name}"? Los ${count} plato(s) quedarán sin categoría.`
      : `¿Eliminar la categoría "${cat.name}"?`
    if (!confirm(msg)) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch(`/api/menu/categories/${cat.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error((await res.json()).error)
      setCategories(prev => prev.filter(c => c.id !== cat.id))
      setItems(prev => prev.map(i => i.category_id === cat.id ? { ...i, category_id: null } : i))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  // Moves a category or dish one place, and saves the new order
  async function move(type: 'categories' | 'items', list: { id: string }[], index: number, by: -1 | 1) {
    const ids = list.map(x => x.id)
    const [id] = ids.splice(index, 1)
    ids.splice(index + by, 0, id)
    const place = new Map(ids.map((x, i) => [x, i]))
    const sorted = <T extends { id: string; sort_order: number }>(all: T[]) => all.map(x => place.has(x.id) ? { ...x, sort_order: place.get(x.id)! } : x).sort((a, b) => a.sort_order - b.sort_order)
    if (type === 'categories') setCategories(sorted); else setItems(sorted)
    const res = await fetch('/api/menu/sort', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, ids }) }).catch(() => null)
    if (!res?.ok) setError('No se pudo guardar el orden. Recarga la página.')
  }

  // ─── Item actions ────────────────────────────────────────────

  function startNewItem(categoryId: string | null) {
    setEditingItem({ ...EMPTY_ITEM, category_id: categoryId })
    setTimeout(() => itemNameRef.current?.focus(), 0)
  }

  function startEditItem(item: MenuItem) {
    setEditingItem({
      id:          item.id,
      category_id: item.category_id,
      name:        item.name,
      description: item.description ?? '',
      price:       String(item.price),
      emoji:       item.emoji ?? '',
      available:   item.available,
      options:     (item.options ?? []).map(g => ({ ...g, choices: g.choices.map(c => ({ name: c.name, price: c.price ? String(c.price) : '' })) })),
    })
    setTimeout(() => itemNameRef.current?.focus(), 0)
  }

  async function saveItem() {
    if (!editingItem) return
    const name  = editingItem.name.trim()
    const price = parseFloat(editingItem.price.replace(',', '.'))
    if (!name) { setError('El nombre es requerido.'); return }
    if (isNaN(price) || price < 0) { setError('Ingresa un precio válido.'); return }

    setBusy(true)
    setError('')
    try {
      const payload = {
        category_id: editingItem.category_id,
        name,
        description: editingItem.description.trim() || null,
        price,
        emoji:       editingItem.emoji.trim() || null,
        available:   editingItem.available,
        options:     editingItem.options.map(g => ({ ...g, choices: g.choices.filter(c => c.name.trim()).map(c => ({ name: c.name, price: parseFloat(c.price.replace(',', '.')) || 0 })) })),
      }
      if (editingItem.id) {
        const res = await fetch(`/api/menu/items/${editingItem.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        if (!res.ok) throw new Error((await res.json()).error)
        const updated: MenuItem = await res.json()
        setItems(prev => prev.map(i => i.id === updated.id ? updated : i))
      } else {
        const res = await fetch('/api/menu/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, sort_order: items.filter(i => i.category_id === editingItem.category_id).length }),
        })
        if (!res.ok) throw new Error((await res.json()).error)
        const created: MenuItem = await res.json()
        setItems(prev => [...prev, created])
      }
      setEditingItem(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function toggleAvailable(item: MenuItem) {
    const res = await fetch(`/api/menu/items/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ available: !item.available }),
    })
    if (res.ok) {
      const updated: MenuItem = await res.json()
      setItems(prev => prev.map(i => i.id === updated.id ? updated : i))
    }
  }

  async function deleteItem(item: MenuItem) {
    if (!confirm(`¿Eliminar "${item.name}"?`)) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch(`/api/menu/items/${item.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error((await res.json()).error)
      setItems(prev => prev.filter(i => i.id !== item.id))
      if (editingItem?.id === item.id) setEditingItem(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  // ─── Image actions ───────────────────────────────────────────

  async function uploadImage(itemId: string, file: File) {
    setUploadingImg(true)
    setError('')
    try {
      const fd = new FormData()
      fd.append('image', file)
      const res = await fetch(`/api/menu/items/${itemId}/image`, { method: 'POST', body: fd })
      if (!res.ok) throw new Error((await res.json()).error)
      const { image_url }: { image_url: string } = await res.json()
      setItems(prev => prev.map(i => i.id === itemId ? { ...i, image_url } : i))
      // Keep editingItem in sync so the preview updates immediately
      setEditingItem(prev => prev && prev.id === itemId ? { ...prev } : prev)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setUploadingImg(false)
    }
  }

  async function removeImage(itemId: string) {
    setUploadingImg(true)
    setError('')
    try {
      const res = await fetch(`/api/menu/items/${itemId}/image`, { method: 'DELETE' })
      if (!res.ok) throw new Error((await res.json()).error)
      setItems(prev => prev.map(i => i.id === itemId ? { ...i, image_url: null } : i))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setUploadingImg(false)
    }
  }

  // ─── Render helpers ──────────────────────────────────────────

  function renderItemForm() {
    if (!editingItem) return null
    return (
      <div className="rounded-xl border-2 border-brand-400 bg-brand-50 p-4 space-y-3">
        <div className="flex gap-2">
          <div className="w-14">
            <label className="text-xs font-medium text-zinc-500">Emoji</label>
            <input
              type="text"
              value={editingItem.emoji}
              onChange={e => setEditingItem(prev => prev && ({ ...prev, emoji: e.target.value }))}
              placeholder="🍕"
              maxLength={4}
              className="mt-1 w-full rounded-lg border border-zinc-300 px-2 py-2 text-center text-lg focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div className="flex-1">
            <label className="text-xs font-medium text-zinc-500">Nombre *</label>
            <input
              ref={itemNameRef}
              type="text"
              value={editingItem.name}
              onChange={e => setEditingItem(prev => prev && ({ ...prev, name: e.target.value }))}
              placeholder="Ceviche de camarón"
              className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div className="w-24">
            <label className="text-xs font-medium text-zinc-500">Precio *</label>
            <div className="relative mt-1">
              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-sm text-zinc-400">{currencySymbol}</span>
              <input
                type="text"
                inputMode="decimal"
                value={editingItem.price}
                onChange={e => setEditingItem(prev => prev && ({ ...prev, price: e.target.value }))}
                placeholder="0.00"
                className="w-full rounded-lg border border-zinc-300 py-2 pl-6 pr-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-zinc-500">Descripción</label>
          <textarea
            value={editingItem.description}
            onChange={e => setEditingItem(prev => prev && ({ ...prev, description: e.target.value }))}
            placeholder="Descripción corta (opcional)"
            rows={2}
            className="mt-1 w-full resize-none rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-medium text-zinc-500">Categoría
            <select value={editingItem.category_id ?? ''} onChange={e => setEditingItem(prev => prev && ({ ...prev, category_id: e.target.value || null }))}
              className="rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm text-zinc-900">
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              <option value="">Sin categoría</option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => setEditingItem(prev => prev && ({ ...prev, available: !prev.available }))}
            className={`flex items-center gap-2 rounded-lg border-2 px-3 py-1.5 text-sm font-medium transition-colors ${
              editingItem.available
                ? 'border-brand-400 bg-brand-50 text-brand-700'
                : 'border-zinc-300 text-zinc-400'
            }`}
          >
            <span className={`h-4 w-4 rounded-full border-2 ${editingItem.available ? 'border-brand-500 bg-brand-500' : 'border-zinc-300'}`} />
            {editingItem.available ? 'Disponible' : 'No disponible'}
          </button>
        </div>

        <OptionsEditor groups={editingItem.options} sym={currencySymbol} onChange={options => setEditingItem(prev => prev && ({ ...prev, options }))} />

        {/* Photo hint for new items — upload becomes available once the item is saved */}
        {!editingItem.id && (
          <p className="text-xs text-zinc-500">Guarda el plato para poder subirle una foto.</p>
        )}

        {/* Image upload — only shown when editing an existing (saved) item */}
        {editingItem.id && (() => {
          const savedItem = items.find(i => i.id === editingItem.id)
          const currentImage = savedItem?.image_url ?? null
          return (
            <div className="space-y-2 border-t border-zinc-200 pt-3">
              <p className="text-xs font-medium text-zinc-500">Imagen del plato</p>
              {currentImage && (
                <div className="flex items-center gap-3">
                  <div className="relative h-16 w-16 overflow-hidden rounded-lg border border-zinc-200">
                    <Image src={currentImage} alt="foto del plato" fill className="object-cover" unoptimized />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeImage(editingItem.id!)}
                    disabled={uploadingImg}
                    className="text-xs text-red-500 hover:text-red-700 disabled:opacity-50"
                  >
                    {uploadingImg ? 'Eliminando…' : 'Quitar imagen'}
                  </button>
                </div>
              )}
              <div>
                <input
                  ref={imageFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={e => {
                    const file = e.target.files?.[0]
                    if (file && editingItem.id) uploadImage(editingItem.id, file)
                    e.target.value = ''
                  }}
                />
                <button
                  type="button"
                  onClick={() => imageFileRef.current?.click()}
                  disabled={uploadingImg}
                  className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs text-zinc-600 hover:bg-zinc-50 disabled:opacity-50"
                >
                  {uploadingImg ? 'Subiendo…' : currentImage ? 'Cambiar imagen' : 'Subir imagen'}
                </button>
              </div>
            </div>
          )
        })()}

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={saveItem}
            disabled={busy}
            className="flex-1 rounded-lg bg-brand-600 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {busy ? 'Guardando…' : 'Guardar'}
          </button>
          <button
            type="button"
            onClick={() => { setEditingItem(null); setError('') }}
            className="rounded-lg border border-zinc-300 px-4 py-2 text-sm text-zinc-600 hover:bg-zinc-50"
          >
            Cancelar
          </button>
        </div>
      </div>
    )
  }

  function renderCategorySection(catId: string | null, catName: string, cat?: Category) {
    const sectionItems = items.filter(i => i.category_id === catId)
    const isEditingThisCat = editingCatId === (catId ?? '')
    const isAddingItemHere = editingItem !== null && editingItem.id === null && editingItem.category_id === catId
    const isEditingItemHere = editingItem !== null && editingItem.id !== null && sectionItems.some(i => i.id === editingItem.id)

    return (
      <section key={catId ?? 'uncategorized'} className="space-y-2">
        {/* Category header */}
        <div className="flex items-center gap-2">
          {isEditingThisCat ? (
            <>
              <input
                ref={catInputRef}
                type="text"
                value={catNameDraft}
                onChange={e => setCatNameDraft(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') saveCat(); if (e.key === 'Escape') setEditingCatId(null) }}
                placeholder="Nombre de categoría"
                className="flex-1 rounded-lg border-2 border-brand-400 px-3 py-1.5 text-sm font-semibold focus:outline-none"
              />
              <button
                onClick={saveCat}
                disabled={busy}
                className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
              >
                {busy ? '…' : 'Guardar'}
              </button>
              <button
                onClick={() => setEditingCatId(null)}
                className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs text-zinc-600 hover:bg-zinc-50"
              >
                Cancelar
              </button>
            </>
          ) : (
            <>
              <h2 className="flex-1 font-display text-xl font-semibold text-zinc-900">
                {catName}
              </h2>
              {cat && (
                <>
                  {([-1, 1] as const).map(by => {
                    const i = categories.indexOf(cat)
                    return (
                      <button key={by} disabled={!categories[i + by]} onClick={() => move('categories', categories, i, by)} aria-label={`${by < 0 ? 'Subir' : 'Bajar'} ${catName}`}
                        className="grid h-9 w-9 place-items-center rounded-lg text-zinc-500 hover:bg-white hover:text-zinc-900 disabled:opacity-25"><Icon name={by < 0 ? 'up' : 'down'} className="h-4 w-4" /></button>
                    )
                  })}
                  <button
                    onClick={() => startEditCat(cat)}
                    title="Renombrar" aria-label={`Renombrar ${cat.name}`}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700"
                  >
                    <Icon name="edit" className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => deleteCat(cat)}
                    title="Eliminar categoría" aria-label={`Eliminar la categoría ${cat.name}`}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-red-500"
                  >
                    <Icon name="trash" className="h-4 w-4" />
                  </button>
                </>
              )}
            </>
          )}
        </div>

        {/* Items */}
        <div className="space-y-1.5">
          {sectionItems.map((item, index) => {
            const isEditingThisItem = editingItem?.id === item.id

            if (isEditingThisItem) {
              return <div key={item.id}>{renderItemForm()}</div>
            }

            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 sm:flex-nowrap"
              >
                <span className="flex shrink-0 flex-col">
                  {([-1, 1] as const).map(by => (
                    <button key={by} disabled={!sectionItems[index + by]} onClick={() => move('items', sectionItems, index, by)} aria-label={`${by < 0 ? 'Subir' : 'Bajar'} ${item.name}`}
                      className="grid h-6 w-7 place-items-center text-zinc-400 hover:text-zinc-900 disabled:opacity-25"><Icon name={by < 0 ? 'up' : 'down'} className="h-3.5 w-3.5" /></button>
                  ))}
                </span>
                {item.image_url ? (
                  <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-zinc-100">
                    <Image src={item.image_url} alt={item.name} fill className="object-cover" unoptimized />
                  </div>
                ) : item.emoji ? (
                  <span className="text-xl leading-none">{item.emoji}</span>
                ) : null}
                <div className="min-w-0 flex-1 basis-40">
                  <p className={`truncate text-sm font-medium ${item.available ? 'text-zinc-900' : 'text-zinc-400 line-through'}`}>
                    {item.name}
                  </p>
                  {item.description && (
                    <p className="truncate text-xs text-zinc-500">{item.description}</p>
                  )}
                  {item.options?.length > 0 && <p className="truncate text-xs text-brand-700">{item.options.map(o => `${o.name} (${o.choices.length})`).join(' · ')}</p>}
                </div>
                <span className="shrink-0 text-sm font-semibold text-zinc-700">
                  {currencySymbol}{Number(item.price).toFixed(2)}
                </span>
                <button
                  onClick={() => toggleAvailable(item)}
                  title={item.available ? 'Marcar no disponible' : 'Marcar disponible'}
                  className={`shrink-0 rounded-full px-3 py-2 text-xs font-medium transition-colors ${
                    item.available
                      ? 'bg-brand-100 text-brand-700 hover:bg-brand-200'
                      : 'bg-zinc-200 text-zinc-600 hover:bg-zinc-300'
                  }`}
                >
                  {item.available ? 'Activo' : 'Agotado'}
                </button>
                <button
                  onClick={() => startEditItem(item)}
                  title="Editar" aria-label={`Editar ${item.name}`}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700"
                >
                  <Icon name="edit" className="h-4 w-4" />
                </button>
                <button
                  onClick={() => deleteItem(item)}
                  title="Eliminar" aria-label={`Eliminar ${item.name}`}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-red-500"
                >
                  <Icon name="trash" className="h-4 w-4" />
                </button>
              </div>
            )
          })}

          {/* New item form shown inline at bottom of section */}
          {isAddingItemHere && !isEditingItemHere && renderItemForm()}

          {/* Add item button */}
          {!isAddingItemHere && (
            <button
              onClick={() => {
                setEditingItem(null)
                setTimeout(() => startNewItem(catId), 0)
              }}
              className="flex w-full items-center gap-2 rounded-xl border border-dashed border-zinc-300 px-3 py-2 text-sm text-zinc-400 hover:border-brand-400 hover:text-brand-600"
            >
              <span className="text-lg leading-none">+</span>
              Añadir plato
            </button>
          )}
        </div>
      </section>
    )
  }

  const uncategorized = items.filter(i => i.category_id === null)

  return (
    <div className="mx-auto max-w-4xl px-4 py-7 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-zinc-900">Carta</h1>
          <p className="mt-1 text-sm text-zinc-500">Los cambios se ven en la carta de tus clientes al instante.</p>
        </div>
        <div className="flex gap-2">
          {!pasting && <button onClick={() => setPasting(true)} className="flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-zinc-700 ring-1 ring-zinc-300 hover:ring-zinc-400"><Icon name="paste" className="h-4 w-4" />Pegar carta</button>}
          <button onClick={startNewCat} className="btn-brand rounded-xl px-4 py-2 text-sm">+ Categoría</button>
        </div>
      </div>

      {pasting && <PasteMenu sym={currencySymbol} onClose={() => setPasting(false)} onDone={(c, i) => { setCategories(c); setItems(i); setPasting(false) }} />}

      {/* New category form */}
      {editingCatId === 'new' && (
        <div className="flex items-center gap-2">
          <input
            ref={catInputRef}
            type="text"
            value={catNameDraft}
            onChange={e => setCatNameDraft(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') saveCat(); if (e.key === 'Escape') setEditingCatId(null) }}
            placeholder="Nombre de la categoría"
            className="flex-1 rounded-xl border-2 border-brand-400 px-4 py-2.5 text-sm font-semibold focus:outline-none"
          />
          <button
            onClick={saveCat}
            disabled={busy}
            className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {busy ? '…' : 'Guardar'}
          </button>
          <button
            onClick={() => setEditingCatId(null)}
            className="rounded-xl border border-zinc-300 px-4 py-2.5 text-sm text-zinc-600 hover:bg-zinc-50"
          >
            Cancelar
          </button>
        </div>
      )}

      {/* Global error (non-item-form) */}
      {error && !editingItem && (
        <p className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-600">{error}</p>
      )}

      {/* Empty state */}
      {categories.length === 0 && uncategorized.length === 0 && editingCatId !== 'new' && !pasting && (
        <div className="rounded-xl border-2 border-dashed border-zinc-200 py-16 text-center space-y-4">
          <div>
            <p className="text-zinc-400">La carta está vacía.</p>
            <p className="mt-1 text-sm text-zinc-400">
              Empieza creando una categoría como &quot;Entradas&quot; o &quot;Platos fuertes&quot;.
            </p>
          </div>
          <button
            onClick={startNewCat}
            className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            + Crear primera categoría
          </button>
        </div>
      )}

      {/* Category sections */}
      {categories.map(cat => renderCategorySection(cat.id, cat.name, cat))}

      {/* Uncategorized */}
      {(uncategorized.length > 0 || (editingItem?.category_id === null && editingItem?.id === null)) &&
        renderCategorySection(null, 'Sin categoría')}
    </div>
  )
}
