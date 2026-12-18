import { useCallback, useEffect, useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FolderKanban, Pencil, Plus, Power } from 'lucide-react';
import { adminApi } from '@/services/adminApi';
import { formatCategoryUsage } from '@/utils/categoryUsage';
import { getApiErrorMessage } from '@/services/api';
import {
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  LoadingState,
  Modal,
  PageHeader,
  StatusBadge,
  SuccessBanner,
} from '@/components/admin/AdminUi';

const categorySchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Code is required')
    .max(50)
    .regex(/^[A-Za-z0-9_]+$/, 'Letters, numbers, and underscores only'),
  name: z.string().trim().min(2, 'Name is required').max(100),
  description: z.string().trim().max(255).optional(),
  sortOrder: z.coerce.number().int().min(0).max(999),
  isActive: z.boolean(),
});

export function AdminCategoriesPage() {
  const codeId = useId();
  const sortOrderId = useId();
  const nameId = useId();
  const descriptionId = useId();
  const activeId = useId();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const [modalMode, setModalMode] = useState(null);
  const [editing, setEditing] = useState(null);
  const [formError, setFormError] = useState('');
  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggling, setToggling] = useState(false);

  const form = useForm({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      code: '',
      name: '',
      description: '',
      sortOrder: 0,
      isActive: true,
    },
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await adminApi.listCategories();
      setCategories(list);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let current = true;
    adminApi
      .listCategories()
      .then((list) => {
        if (current) setCategories(list);
      })
      .catch((err) => {
        if (current) setError(getApiErrorMessage(err));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, []);

  const openCreate = () => {
    setFormError('');
    setEditing(null);
    form.reset({
      code: '',
      name: '',
      description: '',
      sortOrder: categories.length + 1,
      isActive: true,
    });
    setModalMode('create');
  };

  const openEdit = (cat) => {
    setFormError('');
    setEditing(cat);
    form.reset({
      code: cat.code,
      name: cat.name,
      description: cat.description ?? '',
      sortOrder: cat.sortOrder,
      isActive: cat.isActive,
    });
    setModalMode('edit');
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError('');
    try {
      if (modalMode === 'create') {
        await adminApi.createCategory({
          code: values.code.toUpperCase(),
          name: values.name,
          description: values.description || null,
          sortOrder: values.sortOrder,
          isActive: values.isActive,
        });
        setBanner(`Service category "${values.name}" created.`);
      } else if (editing) {
        await adminApi.updateCategory(editing.id, {
          name: values.name,
          description: values.description || null,
          sortOrder: values.sortOrder,
          isActive: values.isActive,
        });
        setBanner(`Service category "${values.name}" updated.`);
      }
      setModalMode(null);
      await load();
    } catch (err) {
      setFormError(getApiErrorMessage(err));
    }
  });

  const confirmToggle = async () => {
    if (!toggleTarget) return;
    setToggling(true);
    setError('');
    try {
      await adminApi.updateCategory(toggleTarget.id, {
        name: toggleTarget.name,
        description: toggleTarget.description,
        sortOrder: toggleTarget.sortOrder,
        isActive: !toggleTarget.isActive,
      });
      setBanner(`Category "${toggleTarget.name}" ${toggleTarget.isActive ? 'deactivated' : 'activated'}.`);
      setToggleTarget(null);
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
      setToggleTarget(null);
    } finally {
      setToggling(false);
    }
  };

  const codeError = form.formState.errors.code;
  const sortOrderError = form.formState.errors.sortOrder;
  const nameError = form.formState.errors.name;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service Categories"
        description="Configure campus service areas, display order, and active availability."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#EAB308] px-4 py-2.5 text-sm font-bold text-[#10233F] shadow-sm transition-colors duration-150 hover:bg-[#F0C22A] active:bg-[#CA8A04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#043F30] motion-reduce:transition-none"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Category
          </button>
        }
      />

      {banner && <SuccessBanner message={banner} onDismiss={() => setBanner('')} />}
      {error && <ErrorAlert message={error} />}

      {loading && categories.length === 0 ? (
        <LoadingState label="Loading service categories…" />
      ) : categories.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" />}
          title="No service categories found"
          description="Create a campus service category so requesters and teams can organize requests."
        />
      ) : (
        <section className="overflow-hidden rounded-2xl border border-[#e0ebe5] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-[#e5eeea] bg-[#f8fbf9] text-xs font-bold uppercase tracking-wider text-[#4f6272]">
                <tr>
                  <th className="px-5 py-3.5">Order</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Code</th>
                  <th className="px-5 py-3.5">Usage</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eaf1ed]">
                {categories.map((cat) => (
                  <tr
                    key={cat.id}
                    className="transition-colors duration-150 hover:bg-[#f9fcfa] motion-reduce:transition-none"
                  >
                    <td className="px-5 py-3.5 text-xs font-semibold tabular-nums text-[#5d7080]">
                      #{cat.sortOrder}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#0f233a]">{cat.name}</p>
                      <p className="text-xs text-[#5d7080]">{cat.description || 'No description'}</p>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#0b533b]">
                      {cat.code}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#4f6272]">
                      {formatCategoryUsage(cat._count)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={cat.isActive ? 'ACTIVE' : 'INACTIVE'} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          title="Edit category"
                          aria-label={`Edit ${cat.name}`}
                          className="rounded-lg border border-[#dce8e1] p-1.5 text-[#0f233a] transition-colors duration-150 hover:bg-slate-50 motion-reduce:transition-none"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setToggleTarget(cat)}
                          title={cat.isActive ? 'Deactivate category' : 'Activate category'}
                          aria-label={`${cat.isActive ? 'Deactivate' : 'Activate'} ${cat.name}`}
                          className={`rounded-lg border p-1.5 transition-colors duration-150 motion-reduce:transition-none ${
                            cat.isActive
                              ? 'border-amber-200 text-amber-700 hover:bg-amber-50'
                              : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          <Power className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <Modal
        open={modalMode !== null}
        title={modalMode === 'create' ? 'Create Service Category' : 'Edit Service Category'}
        onClose={() => setModalMode(null)}
      >
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={codeId} className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                Category Code *
              </label>
              <input
                id={codeId}
                {...form.register('code')}
                disabled={modalMode === 'edit'}
                aria-invalid={codeError ? true : undefined}
                aria-describedby={codeError ? `${codeId}-error` : undefined}
                placeholder="ELECTRICAL"
                className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 font-mono text-sm uppercase outline-none transition-colors duration-150 focus:border-[#0b533b] disabled:bg-slate-100 motion-reduce:transition-none"
              />
              {codeError && (
                <p id={`${codeId}-error`} role="alert" className="mt-1 text-xs text-red-600">
                  {codeError.message}
                </p>
              )}
            </div>
            <div>
              <label htmlFor={sortOrderId} className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                Sort Order
              </label>
              <input
                id={sortOrderId}
                type="number"
                {...form.register('sortOrder')}
                aria-invalid={sortOrderError ? true : undefined}
                aria-describedby={sortOrderError ? `${sortOrderId}-error` : undefined}
                className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none transition-colors duration-150 focus:border-[#0b533b] motion-reduce:transition-none"
              />
              {sortOrderError && (
                <p id={`${sortOrderId}-error`} role="alert" className="mt-1 text-xs text-red-600">
                  {sortOrderError.message}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor={nameId} className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
              Category Name *
            </label>
            <input
              id={nameId}
              {...form.register('name')}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? `${nameId}-error` : undefined}
              placeholder="Electrical Services"
              className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none transition-colors duration-150 focus:border-[#0b533b] motion-reduce:transition-none"
            />
            {nameError && (
              <p id={`${nameId}-error`} role="alert" className="mt-1 text-xs text-red-600">
                {nameError.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor={descriptionId} className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
              Description
            </label>
            <textarea
              id={descriptionId}
              rows={3}
              {...form.register('description')}
              className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none transition-colors duration-150 focus:border-[#0b533b] motion-reduce:transition-none"
            />
          </div>

          <label
            htmlFor={activeId}
            className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#0f233a]"
          >
            <input
              id={activeId}
              type="checkbox"
              {...form.register('isActive')}
              className="accent-[#0b533b]"
            />
            Category is active and available for new requests
          </label>

          {formError && <ErrorAlert message={formError} />}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalMode(null)}
              className="rounded-xl border border-[#d6e0e6] px-4 py-2 text-sm font-semibold text-[#0f233a] transition-colors duration-150 hover:bg-slate-50 motion-reduce:transition-none"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="rounded-xl bg-[#0b533b] px-4 py-2 text-sm font-bold text-white transition-colors duration-150 hover:bg-[#08422f] disabled:opacity-60 motion-reduce:transition-none"
            >
              {form.formState.isSubmitting ? 'Saving…' : 'Save Category'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? 'Deactivate Category' : 'Activate Category'}
        description={
          toggleTarget?.isActive
            ? `Deactivating "${toggleTarget.name}" hides it from new request submissions while preserving historical records.`
            : `Reactivating "${toggleTarget?.name}" makes it available for service requests again.`
        }
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
        variant={toggleTarget?.isActive ? 'danger' : 'primary'}
        loading={toggling}
        onConfirm={() => void confirmToggle()}
        onCancel={() => setToggleTarget(null)}
      />
    </div>
  );
}