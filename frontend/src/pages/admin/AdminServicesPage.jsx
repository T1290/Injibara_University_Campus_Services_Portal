import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Loader2,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Search,
  Wrench,
} from 'lucide-react';
import { adminApi } from '@/services/adminApi';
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

const serviceSchema = z.object({
  categoryId: z.string().min(1, 'Select a service category'),
  name: z.string().trim().min(2, 'Service name is required').max(120),
  description: z.string().trim().max(255).optional(),
  sortOrder: z.coerce.number().int().min(0).max(999),
  isActive: z.boolean(),
});

export function AdminServicesPage() {
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalMode, setModalMode] = useState(null);
  const [editing, setEditing] = useState(null);
  const [formError, setFormError] = useState('');
  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggling, setToggling] = useState(false);
  const loadSeqRef = useRef(0);

  const form = useForm({
    resolver: zodResolver(serviceSchema),
    defaultValues: {
      categoryId: '',
      name: '',
      description: '',
      sortOrder: 0,
      isActive: true,
    },
  });

  const load = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setError('');
    try {
      const [serviceList, categoryList] = await Promise.all([
        adminApi.listServices(),
        adminApi.listCategories(),
      ]);
      if (seq !== loadSeqRef.current) return;
      setServices(Array.isArray(serviceList) ? serviceList : []);
      setCategories(Array.isArray(categoryList) ? categoryList : []);
    } catch (err) {
      if (seq !== loadSeqRef.current) return;
      setError(getApiErrorMessage(err));
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let current = true;
    const seq = ++loadSeqRef.current;

    Promise.all([adminApi.listServices(), adminApi.listCategories()])
      .then(([serviceList, categoryList]) => {
        if (!current || seq !== loadSeqRef.current) return;
        setServices(Array.isArray(serviceList) ? serviceList : []);
        setCategories(Array.isArray(categoryList) ? categoryList : []);
      })
      .catch((err) => {
        if (!current || seq !== loadSeqRef.current) return;
        setError(getApiErrorMessage(err));
      })
      .finally(() => {
        if (current && seq === loadSeqRef.current) {
          setLoading(false);
        }
      });

    return () => {
      current = false;
      loadSeqRef.current += 1;
    };
  }, []);

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((service) => {
      if (categoryFilter && service.categoryId !== categoryFilter) return false;
      if (statusFilter === 'ACTIVE' && !service.isActive) return false;
      if (statusFilter === 'INACTIVE' && service.isActive) return false;
      if (!q) return true;
      const haystack = `${service.name ?? ''} ${service.description ?? ''} ${
        service.category?.name ?? ''
      }`.toLowerCase();
      return haystack.includes(q);
    });
  }, [services, search, categoryFilter, statusFilter]);

  const hasFilters = Boolean(search.trim() || categoryFilter || statusFilter !== 'ALL');

  const closeModal = () => {
    setFormError('');
    setModalMode(null);
    setEditing(null);
  };

  const openCreate = () => {
    setFormError('');
    setEditing(null);
    form.reset({
      categoryId: categories[0]?.id ?? '',
      name: '',
      description: '',
      sortOrder: services.length + 1,
      isActive: true,
    });
    setModalMode('create');
  };

  const openEdit = (service) => {
    setFormError('');
    setEditing(service);
    form.reset({
      categoryId: service.categoryId,
      name: service.name,
      description: service.description ?? '',
      sortOrder: service.sortOrder,
      isActive: service.isActive,
    });
    setModalMode('edit');
  };

  const submitService = async (values) => {
    setFormError('');
    try {
      const payload = {
        categoryId: values.categoryId,
        name: values.name,
        description: values.description || null,
        sortOrder: values.sortOrder,
        isActive: values.isActive,
      };
      if (modalMode === 'create') {
        await adminApi.createService(payload);
        setBanner(`Service "${values.name}" created.`);
      } else if (editing) {
        await adminApi.updateService(editing.id, payload);
        setBanner(`Service "${values.name}" updated.`);
      }
      closeModal();
      await load();
    } catch (err) {
      setFormError(getApiErrorMessage(err));
    }
  };

  const onSubmit = (event) => form.handleSubmit(submitService)(event);

  const confirmToggle = async () => {
    if (!toggleTarget) return;
    setToggling(true);
    setError('');
    try {
      await adminApi.updateService(toggleTarget.id, {
        isActive: !toggleTarget.isActive,
      });
      setBanner(
        `Service "${toggleTarget.name}" ${
          toggleTarget.isActive ? 'deactivated' : 'activated'
        }.`,
      );
      setToggleTarget(null);
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
      setToggleTarget(null);
    } finally {
      setToggling(false);
    }
  };

  const controlClass =
    'h-10 rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-3 text-sm text-[#10233F] outline-none transition focus:border-[#0b533b] focus:bg-white focus:ring-2 focus:ring-[#0b533b]/15';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Services"
        description="Manage the specific services offered under each campus service category."
        actions={
          <button
            type="button"
            onClick={openCreate}
            disabled={categories.length === 0}
            className="btn-press inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#EAB308] px-4 py-2.5 text-sm font-bold text-[#10233F] shadow-sm transition hover:bg-[#F0C22A] active:bg-[#CA8A04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#043F30] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Service
          </button>
        }
      />

      {banner && (
        <div className="inu-notif-enter">
          <SuccessBanner message={banner} onDismiss={() => setBanner('')} />
        </div>
      )}
      {error && (
        <div className="inu-notif-enter">
          <ErrorAlert message={error} />
        </div>
      )}

      {services.length > 0 && (
        <section
          aria-label="Service filters"
          className="surface-card flex flex-wrap items-center gap-3 p-4"
        >
          <div className="relative min-w-[220px] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7f92a3]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search services or descriptions…"
              aria-label="Search services"
              className={`${controlClass} w-full pl-10 pr-3`}
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className={controlClass}
          >
            <option value="">All categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Filter by status"
            className="inline-flex rounded-xl bg-[#f4f7f6] p-1 ring-1 ring-[#dde7e2]"
          >
            {[
              { value: 'ALL', label: 'All' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'INACTIVE', label: 'Inactive' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={statusFilter === opt.value}
                onClick={() => setStatusFilter(opt.value)}
                className={`btn-press rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  statusFilter === opt.value
                    ? 'bg-[#0b533b] text-white shadow-xs'
                    : 'text-[#4f6272] hover:bg-white hover:text-[#10233F]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategoryFilter('');
                setStatusFilter('ALL');
              }}
              className="btn-press inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[#0b533b] transition hover:bg-[#edf6f1]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          )}
        </section>
      )}

      {loading && services.length === 0 ? (
        <LoadingState label="Loading services…" />
      ) : services.length === 0 ? (
        <div className="inu-notif-enter">
          <EmptyState
            icon={<Wrench className="h-6 w-6" />}
            title="No services configured"
            description="Create a service under a category so requesters can choose the exact service they need."
          />
        </div>
      ) : filteredServices.length === 0 ? (
        <div className="inu-notif-enter">
          <EmptyState
            icon={<Wrench className="h-6 w-6" />}
            title="No matching services"
            description="Adjust or reset your search and filter criteria to view configured services."
          />
        </div>
      ) : (
        <section className="surface-card inu-notif-enter overflow-hidden">
          <div className="overflow-x-auto">
            <table className="table-shell min-w-[740px]">
              <thead>
                <tr>
                  <th className="px-5 py-3.5">Order</th>
                  <th className="px-5 py-3.5">Service</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Requests</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredServices.map((service) => (
                  <tr key={service.id}>
                    <td className="px-5 py-3.5 text-xs font-semibold text-[#5d7080] tabular-nums">
                      #{service.sortOrder}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#0f233a]">{service.name}</p>
                      <p className="mt-0.5 text-xs text-[#5d7080]">
                        {service.description || 'No description'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex rounded-md bg-[#e3f1e9] px-2.5 py-1 text-xs font-semibold text-[#0b533b]">
                        {service.category?.name || 'Uncategorised'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium text-[#4f6272] tabular-nums">
                      {service._count?.requests ?? 0}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={service.isActive ? 'ACTIVE' : 'INACTIVE'} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(service)}
                          title="Edit service"
                          aria-label={`Edit ${service.name}`}
                          className="btn-press rounded-lg border border-[#dce8e1] bg-white p-1.5 text-[#0f233a] transition hover:border-[#0b533b]/40 hover:bg-[#edf6f1] hover:text-[#0b533b]"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setToggleTarget(service)}
                          title={
                            service.isActive ? 'Deactivate service' : 'Activate service'
                          }
                          aria-label={`${
                            service.isActive ? 'Deactivate' : 'Activate'
                          } ${service.name}`}
                          className={`btn-press rounded-lg border p-1.5 transition ${
                            service.isActive
                              ? 'border-amber-200 bg-white text-amber-700 hover:bg-amber-50'
                              : 'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50'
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
        title={modalMode === 'create' ? 'Create Service' : 'Edit Service'}
        onClose={closeModal}
      >
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="service-category" className="field-label mb-1.5 block text-xs">
              Service Category *
            </label>
            <select
              id="service-category"
              {...form.register('categoryId')}
              className={`${controlClass} w-full bg-white`}
            >
              <option value="">Select a category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            {form.formState.errors.categoryId && (
              <p className="mt-1 text-xs font-medium text-red-600">
                {form.formState.errors.categoryId.message}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
            <div>
              <label htmlFor="service-name" className="field-label mb-1.5 block text-xs">
                Service Name *
              </label>
              <input
                id="service-name"
                {...form.register('name')}
                placeholder="Lighting and power sockets"
                className={`${controlClass} w-full bg-white`}
              />
              {form.formState.errors.name && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {form.formState.errors.name.message}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="service-sort-order" className="field-label mb-1.5 block text-xs">
                Sort Order
              </label>
              <input
                id="service-sort-order"
                type="number"
                {...form.register('sortOrder')}
                className={`${controlClass} w-full bg-white tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="service-description" className="field-label mb-1.5 block text-xs">
              Description
            </label>
            <textarea
              id="service-description"
              rows={3}
              {...form.register('description')}
              className="w-full rounded-xl border border-[#d6e0e6] bg-white p-3 text-sm text-[#10233F] outline-none transition focus:border-[#0b533b] focus:ring-2 focus:ring-[#0b533b]/15"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#e5eeea] bg-[#f8fbf9] px-3.5 py-2.5 text-sm font-medium text-[#0f233a]">
            <input
              type="checkbox"
              {...form.register('isActive')}
              className="h-4 w-4 rounded accent-[#0b533b]"
            />
            Service is active and selectable in new requests
          </label>

          {formError && <ErrorAlert message={formError} />}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={closeModal}
              className="btn-press rounded-xl border border-[#d6e0e6] bg-white px-4 py-2 text-sm font-semibold text-[#0f233a] transition hover:bg-[#f4f7f6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="btn-press inline-flex items-center gap-2 rounded-xl bg-[#0b533b] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#08422f] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {form.formState.isSubmitting && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {form.formState.isSubmitting ? 'Saving…' : 'Save Service'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? 'Deactivate Service' : 'Activate Service'}
        description={
          toggleTarget?.isActive
            ? `Deactivating "${toggleTarget.name}" removes it from new request forms while preserving existing requests.`
            : `Reactivating "${toggleTarget?.name}" makes it selectable in new requests again.`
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