import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { apiAssetUrl, request, resource } from '../../shared/api/http'
import { useApi } from '../../shared/api/useApi'
import type { ServiceCategoryDto, ServiceDto } from '../../shared/api/types'
import { Drawer, Feedback, Field } from '../../shared/components/Forms'

const UNCATEGORIZED = 'sin-categoria'

function CategoryRow({
  category,
  onChanged,
}: {
  category: ServiceCategoryDto
  onChanged: (notice: string) => void
}) {
  const [name, setName] = useState(category.nombre)
  const [order, setOrder] = useState(String(category.orden))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const saving = useRef(false)
  const dirty = name.trim() !== category.nombre || Number(order) !== category.orden
  async function run(action: () => Promise<unknown>, notice: string, fallback: string) {
    if (saving.current) return
    saving.current = true
    setBusy(true)
    setError('')
    try {
      await action()
      onChanged(notice)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : fallback)
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  return (
    <li className="space-y-3 py-4">
      <form
        className="grid items-end gap-3 sm:grid-cols-[1fr_6rem_auto_auto]"
        aria-busy={busy}
        onSubmit={(event) => {
          event.preventDefault()
          void run(
            () =>
              request(`/administracion/categorias-servicio/${category.id}`, 'PATCH', {
                nombre: name.trim(),
                orden: Number(order),
              }),
            'Categoría actualizada correctamente.',
            'No se pudo guardar la categoría.',
          )
        }}
      >
        <Field
          label="Nombre"
          maxLength={100}
          required
          disabled={busy}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Field
          label="Orden"
          type="number"
          min="0"
          max="65535"
          step="1"
          required
          disabled={busy}
          value={order}
          onChange={(event) => setOrder(event.target.value)}
        />
        <button className="api-primary" disabled={busy || !dirty}>
          Guardar
        </button>
        <button
          type="button"
          className="api-secondary text-caramel-dark"
          disabled={busy || Boolean(category.servicios_count)}
          title={
            category.servicios_count
              ? 'Mueve sus servicios a otra categoría antes de eliminarla.'
              : undefined
          }
          onClick={() =>
            void run(
              () => request(`/administracion/categorias-servicio/${category.id}`, 'DELETE'),
              'Categoría eliminada correctamente.',
              'No se pudo eliminar la categoría.',
            )
          }
        >
          Eliminar
        </button>
      </form>
      <p className="text-xs text-stone">
        {category.servicios_count ?? 0}{' '}
        {category.servicios_count === 1 ? 'servicio asignado' : 'servicios asignados'}
      </p>
      <Feedback error={error} />
    </li>
  )
}

function CategoryManager({
  categories,
  onClose,
  onChanged,
}: {
  categories: ServiceCategoryDto[]
  onClose: () => void
  onChanged: () => void
}) {
  const [name, setName] = useState('')
  const [order, setOrder] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const saving = useRef(false)
  async function create(event: FormEvent) {
    event.preventDefault()
    if (saving.current) return
    saving.current = true
    setBusy(true)
    setError('')
    try {
      await request('/administracion/categorias-servicio', 'POST', {
        nombre: name.trim(),
        orden: order === '' ? (categories.at(-1)?.orden ?? 0) + 1 : Number(order),
      })
      setName('')
      setOrder('')
      setNotice('Categoría creada correctamente.')
      onChanged()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo crear la categoría.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  return (
    <Drawer title="Categorías" busy={busy} onClose={onClose}>
      <div className="space-y-6">
        <p className="text-sm text-stone">
          Las categorías ordenan el catálogo. Un número de orden menor aparece primero.
        </p>
        <form onSubmit={create} aria-busy={busy} className="api-panel space-y-4">
          <fieldset disabled={busy} className="grid items-end gap-3 sm:grid-cols-[1fr_6rem_auto]">
            <Field
              label="Nueva categoría"
              maxLength={100}
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <Field
              label="Orden"
              type="number"
              min="0"
              max="65535"
              step="1"
              placeholder="Auto"
              value={order}
              onChange={(event) => setOrder(event.target.value)}
            />
            <button className="api-primary">{busy ? 'Creando…' : 'Agregar'}</button>
          </fieldset>
          <Feedback error={error} notice={notice} />
        </form>
        {categories.length ? (
          <ul className="divide-y divide-line">
            {categories.map((category) => (
              <CategoryRow
                key={`${category.id}-${category.nombre}-${category.orden}-${category.servicios_count}`}
                category={category}
                onChanged={(message) => {
                  setNotice(message)
                  onChanged()
                }}
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-stone">Aún no hay categorías.</p>
        )}
      </div>
    </Drawer>
  )
}

function ServiceEditor({
  record,
  categories,
  onClose,
  onSaved,
  onDeleted,
}: {
  record: ServiceDto | null
  categories: ServiceCategoryDto[]
  onClose: () => void
  onSaved: () => void
  onDeleted?: () => void
}) {
  const [name, setName] = useState(record?.nombre ?? '')
  const [categoryId, setCategoryId] = useState(String(record?.id_categoria ?? ''))
  const [description, setDescription] = useState(record?.descripcion ?? '')
  const [image, setImage] = useState<File | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [preview, setPreview] = useState('')
  const imageInput = useRef<HTMLInputElement>(null)
  const [price, setPrice] = useState(record?.precio ?? '')
  const [duration, setDuration] = useState(String(record?.duracion_minutos ?? 30))
  const [active, setActive] = useState(record?.activo ?? true)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const saving = useRef(false)
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving.current) return
    saving.current = true
    setBusy(true)
    setError('')
    try {
      const data = new FormData()
      data.set('nombre', name.trim())
      data.set('id_categoria', categoryId)
      data.set('descripcion', description.trim())
      data.set('precio', price)
      data.set('duracion_minutos', duration)
      data.set('activo', active ? '1' : '0')
      if (image) data.set('imagen', image)
      if (removeImage) data.set('eliminar_imagen', '1')
      if (record) data.set('_method', 'PATCH')
      await resource(`/administracion/servicios${record ? `/${record.id}` : ''}`, 'POST', data)
      onSaved()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar el servicio.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  async function deleteService() {
    if (!record || saving.current) return
    saving.current = true
    setBusy(true)
    setDeleting(true)
    setError('')
    try {
      await request(`/administracion/servicios/${record.id}`, 'DELETE')
      onDeleted?.()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo eliminar el servicio.')
      setConfirmDelete(false)
    } finally {
      saving.current = false
      setBusy(false)
      setDeleting(false)
    }
  }
  return (
    <Drawer
      title={record ? 'Editar servicio' : 'Nuevo servicio'}
      busy={busy}
      onClose={onClose}
    >
      <form onSubmit={submit} aria-busy={busy}>
        <fieldset disabled={busy} className="space-y-5">
          <Field
            label="Nombre"
            maxLength={255}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <label className="block text-sm font-semibold">
            Categoría
            <select
              className="api-input mt-2"
              value={categoryId}
              disabled={busy}
              onChange={(event) => setCategoryId(event.target.value)}
            >
              <option value="">Sin categoría</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.nombre}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold">
            Descripción
            <textarea
              className="api-input mt-2 min-h-28"
              maxLength={5000}
              value={description}
              disabled={busy}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <section className="space-y-4 rounded-card border border-line bg-sand/70 p-4">
            <label className="block text-sm font-semibold">
              Imagen del servicio
              <input
                ref={imageInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={busy}
                className="peer sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null
                  if (
                    file &&
                    (file.size > 2 * 1024 * 1024 ||
                      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
                  ) {
                    setError('Selecciona una imagen JPG, PNG o WebP de hasta 2 MB.')
                    setImage(null)
                    setPreview('')
                    setRemoveImage(false)
                    event.target.value = ''
                    return
                  }
                  setImage(file)
                  setPreview(file ? URL.createObjectURL(file) : '')
                  setRemoveImage(false)
                  setError('')
                }}
              />
              <span
                aria-hidden="true"
                className={`mt-2 flex flex-wrap items-center gap-3 rounded-[12px] border border-dashed border-gold/60 bg-white px-3 py-2.5 font-normal peer-focus-visible:outline-2 peer-focus-visible:outline-gold ${busy ? 'opacity-60' : 'cursor-pointer hover:border-gold'}`}
              >
                <span className="rounded-full bg-graphite px-4 py-1.5 text-sm font-semibold text-white">
                  Seleccionar imagen
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-stone">
                  {image ? image.name : 'Ningún archivo seleccionado'}
                </span>
              </span>
            </label>
            <p className="text-sm text-stone">JPG, PNG o WebP. Máximo 2 MB.</p>
            {(image
              ? preview
              : !removeImage && record?.imagen_url
                ? apiAssetUrl(record.imagen_url)
                : '') && (
              <img
                src={image ? preview : apiAssetUrl(record!.imagen_url!)}
                alt="Vista previa del servicio"
                className="aspect-video w-full rounded-card object-cover"
              />
            )}
            {(image || record?.imagen_url) && (
              <button
                type="button"
                disabled={busy}
                className="api-secondary"
                onClick={() => {
                  setImage(null)
                  setPreview('')
                  setRemoveImage(!removeImage)
                  if (imageInput.current) imageInput.current.value = ''
                }}
              >
                {removeImage ? 'Conservar imagen actual' : 'Quitar imagen'}
              </button>
            )}
          </section>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Precio en soles"
              type="number"
              min="0"
              max="9999999999.99"
              step="0.01"
              required
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
            <Field
              label="Duración en minutos"
              type="number"
              min="1"
              max="720"
              step="1"
              required
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
            />
          </div>
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={active}
              onChange={(event) => setActive(event.target.checked)}
            />
            Servicio activo
          </label>
          <Feedback error={error} />
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button className="api-primary" disabled={busy}>
              {busy && !deleting ? 'Guardando…' : 'Guardar servicio'}
            </button>
            {record && !confirmDelete && (
              <button
                type="button"
                className="api-secondary text-caramel-dark"
                disabled={busy}
                onClick={() => {
                  setConfirmDelete(true)
                  setError('')
                }}
              >
                Eliminar servicio
              </button>
            )}
          </div>
          {record && confirmDelete && (
            <div className="rounded-card border border-[#E8CFC0] bg-[#FAF0EA] p-4 text-sm">
              <p className="font-semibold text-caramel-dark">
                ¿Eliminar «{record.nombre}»? Esta acción no se puede deshacer.
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void deleteService()}
                  className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-full bg-caramel-dark px-5 py-2 text-sm font-semibold text-white transition hover:bg-caramel disabled:cursor-wait disabled:opacity-60"
                >
                  {deleting ? 'Eliminando…' : 'Confirmar eliminación'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="api-secondary"
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </fieldset>
      </form>
    </Drawer>
  )
}

export function CatalogPage() {
  const services = useApi<ServiceDto[]>('/administracion/servicios', true)
  const [query, setQuery] = useState('')
  const categoryList = useApi<ServiceCategoryDto[]>('/administracion/categorias-servicio')
  const categories = categoryList.data ?? []
  const [categoryFilter, setCategoryFilter] = useState('')
  const [serviceEditor, setServiceEditor] = useState<ServiceDto | 'new' | null>(null)
  const [managingCategories, setManagingCategories] = useState(false)
  const [notice, setNotice] = useState('')
  const known = new Set(categories.map((category) => category.id))
  const groupOf = (item: ServiceDto) =>
    item.id_categoria && known.has(item.id_categoria) ? String(item.id_categoria) : UNCATEGORIZED
  const visible = (services.data ?? []).filter(
    (item) =>
      item.nombre.toLowerCase().includes(query.toLowerCase()) &&
      (!categoryFilter || groupOf(item) === categoryFilter),
  )
  const groups = [
    ...categories.map((category) => ({
      key: String(category.id),
      title: category.nombre,
    })),
    { key: UNCATEGORIZED, title: 'Sin categoría' },
  ]
    .map((group) => ({
      ...group,
      items: visible.filter((item) => groupOf(item) === group.key),
    }))
    .filter((group) => group.items.length)
  return (
    <main className="mx-auto max-w-6xl space-y-8 px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-5">
        <div>
          <h1 className="font-display text-3xl">Servicios</h1>
          <p className="mt-2 text-sm text-stone">Catálogo y condiciones para nuevas reservas.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button className="api-secondary" onClick={() => setManagingCategories(true)}>
            Categorías
          </button>
          <button className="api-primary" onClick={() => setServiceEditor('new')}>
            Nuevo servicio
          </button>
        </div>
      </div>
      <Feedback
        loading={services.loading || categoryList.loading}
        error={services.error || categoryList.error}
        onRetry={() => {
          services.reload()
          categoryList.reload()
        }}
        notice={notice}
      />
      <section className="api-panel">
        <div className="grid gap-4 sm:grid-cols-[1fr_16rem]">
          <Field
            label="Buscar servicio"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <label className="block text-sm font-semibold">
            Categoría
            <select
              className="api-input mt-2"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="">Todas</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.nombre}
                </option>
              ))}
              <option value={UNCATEGORIZED}>Sin categoría</option>
            </select>
          </label>
        </div>
        {groups.map((group) => (
          <div key={group.key} className="mt-8">
            <h2 className="border-b border-line pb-2 text-xs font-semibold tracking-wide text-stone uppercase">
              {group.title} <span className="font-normal">· {group.items.length}</span>
            </h2>
            <div className="divide-y divide-line">
              {group.items.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-5 py-5"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="h-20 w-32 shrink-0 overflow-hidden rounded-card bg-sand">
                      {item.imagen_url ? (
                        <img
                          src={apiAssetUrl(item.imagen_url)}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="grid h-full w-full place-items-center text-xs font-medium text-stone">
                          Sin imagen
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold">{item.nombre}</h3>
                      {item.descripcion && (
                        <p className="mt-1 line-clamp-2 max-w-2xl text-sm text-stone">
                          {item.descripcion}
                        </p>
                      )}
                      <p className="mt-2 text-sm text-stone">
                        {item.duracion_minutos} min · S/ {item.precio}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                        item.activo
                          ? 'bg-status-active-bg text-status-active-text'
                          : 'bg-status-inactive-bg text-status-inactive-text'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`size-2 rounded-full ${item.activo ? 'bg-status-active-dot' : 'bg-status-inactive-dot'}`}
                      />
                      {item.activo ? 'Activo' : 'Inactivo'}
                    </span>
                    <button
                      className="api-secondary shrink-0"
                      onClick={() => setServiceEditor(item)}
                    >
                      Editar
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ))}
        {!services.loading && !visible.length && (
          <p className="mt-6 text-sm text-stone">No hay servicios para mostrar.</p>
        )}
      </section>
      {serviceEditor && (
        <ServiceEditor
          record={serviceEditor === 'new' ? null : serviceEditor}
          categories={categories}
          onClose={() => setServiceEditor(null)}
          onSaved={() => {
            setServiceEditor(null)
            services.reload()
            categoryList.reload()
            setNotice('Servicio guardado correctamente.')
          }}
          onDeleted={() => {
            setServiceEditor(null)
            services.reload()
            categoryList.reload()
            setNotice('Servicio eliminado correctamente.')
          }}
        />
      )}
      {managingCategories && (
        <CategoryManager
          categories={categories}
          onClose={() => setManagingCategories(false)}
          onChanged={() => {
            categoryList.reload()
            services.reload()
          }}
        />
      )}
    </main>
  )
}
