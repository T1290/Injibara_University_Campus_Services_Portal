import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Pencil, Plus, Power, Wrench } from 'lucide-react';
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
    const [modalMode, setModalMode] = useState(null);
    const [editing, setEditing] = useState(null);
    const [formError, setFormError] = useState('');
    const [toggleTarget, setToggleTarget] = useState(null);
    const [toggling, setToggling] = useState(false);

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
        setLoading(true);
        setError('');
        try {
            const [serviceList, categoryList] = await Promise.all([
                adminApi.listServices(),
                adminApi.listCategories(),
            ]);
            setServices(serviceList);
            setCategories(categoryList);
        }
        catch (err) {
            setError(getApiErrorMessage(err));
        }
        finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let current = true;
        Promise.all([adminApi.listServices(), adminApi.listCategories()])
            .then(([serviceList, categoryList]) => {
                if (!current)
                    return;
                setServices(serviceList);
                setCategories(categoryList);
            })
            .catch((err) => {
                if (current)
                    setError(getApiErrorMessage(err));
            })
            .finally(() => {
                if (current)
                    setLoading(false);
            });
        return () => {
            current = false;
        };
    }, []);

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

    const onSubmit = form.handleSubmit(async (values) => {
        setFormError('');
        try {
            if (modalMode === 'create') {
                await adminApi.createService({
                    categoryId: values.categoryId,
                    name: values.name,
                    description: values.description || null,
                    sortOrder: values.sortOrder,
                    isActive: values.isActive,
                });
                setBanner(`Service "${values.name}" created.`);
            }
            else if (editing) {
                await adminApi.updateService(editing.id, {
                    categoryId: values.categoryId,
                    name: values.name,
                    description: values.description || null,
                    sortOrder: values.sortOrder,
                    isActive: values.isActive,
                });
                setBanner(`Service "${values.name}" updated.`);
            }
            setModalMode(null);
            await load();
        }
        catch (err) {
            setFormError(getApiErrorMessage(err));
        }
    });

    const confirmToggle = async () => {
        if (!toggleTarget)
            return;
        setToggling(true);
        setError('');
        try {
            await adminApi.updateService(toggleTarget.id, { isActive: !toggleTarget.isActive });
            setBanner(`Service "${toggleTarget.name}" ${toggleTarget.isActive ? 'deactivated' : 'activated'}.`);
            setToggleTarget(null);
            await load();
        }
        catch (err) {
            setError(getApiErrorMessage(err));
            setToggleTarget(null);
        }
        finally {
            setToggling(false);
        }
    };

    return (<div className="space-y-6">
      <PageHeader title="Services" description="Manage the specific services offered under each campus service category." actions={<button type="button" onClick={openCreate} disabled={categories.length === 0} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#EAB308] px-4 py-2.5 text-sm font-bold text-[#10233F] shadow-sm transition hover:bg-[#F0C22A] active:bg-[#CA8A04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#043F30] disabled:cursor-not-allowed disabled:opacity-60">
            <Plus className="h-4 w-4"/>
            Add Service
          </button>}/>

      {banner && <SuccessBanner message={banner} onDismiss={() => setBanner('')}/>}
      {error && <ErrorAlert message={error}/>}

      {loading && services.length === 0 ? (<LoadingState label="Loading services…"/>) : services.length === 0 ? (<EmptyState icon={<Wrench className="h-6 w-6"/>} title="No services configured" description="Create a service under a category so requesters can choose the exact service they need."/>) : (<section className="overflow-hidden rounded-2xl border border-[#e0ebe5] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-[#e5eeea] bg-[#f8fbf9] text-xs font-bold uppercase tracking-wider text-[#4f6272]">
                <tr>
                  <th className="px-5 py-3.5">Order</th>
                  <th className="px-5 py-3.5">Service</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Requests</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eaf1ed]">
                {services.map((service) => (<tr key={service.id} className="hover:bg-[#f9fcfa]">
                    <td className="px-5 py-3.5 text-xs font-semibold text-[#5d7080]">
                      #{service.sortOrder}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#0f233a]">{service.name}</p>
                      <p className="text-xs text-[#5d7080]">
                        {service.description || 'No description'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold text-[#0b533b]">
                      {service.category?.name || 'Uncategorised'}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#4f6272]">
                      {service._count?.requests ?? 0}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={service.isActive ? 'ACTIVE' : 'INACTIVE'}/>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1.5">
                        <button type="button" onClick={() => openEdit(service)} title="Edit service" className="rounded-lg border border-[#dce8e1] p-1.5 text-[#0f233a] hover:bg-slate-50">
                          <Pencil className="h-4 w-4"/>
                        </button>
                        <button type="button" onClick={() => setToggleTarget(service)} title={service.isActive ? 'Deactivate service' : 'Activate service'} className={`rounded-lg border p-1.5 ${service.isActive
            ? 'border-amber-200 text-amber-700 hover:bg-amber-50'
            : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'}`}>
                          <Power className="h-4 w-4"/>
                        </button>
                      </div>
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>
        </section>)}

      <Modal open={modalMode !== null} title={modalMode === 'create' ? 'Create Service' : 'Edit Service'} onClose={() => setModalMode(null)}>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
              Service Category *
            </label>
            <select {...form.register('categoryId')} className="h-10 w-full rounded-xl border border-[#d6e0e6] bg-white px-3 text-sm outline-none focus:border-[#0b533b]">
              <option value="">Select a category</option>
              {categories.map((category) => (<option key={category.id} value={category.id}>{category.name}</option>))}
            </select>
            {form.formState.errors.categoryId && (<p className="mt-1 text-xs text-red-600">
                {form.formState.errors.categoryId.message}
              </p>)}
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                Service Name *
              </label>
              <input {...form.register('name')} placeholder="Lighting and power sockets" className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
              {form.formState.errors.name && (<p className="mt-1 text-xs text-red-600">
                  {form.formState.errors.name.message}
                </p>)}
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                Sort Order
              </label>
              <input type="number" {...form.register('sortOrder')} className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
              Description
            </label>
            <textarea rows={3} {...form.register('description')} className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]"/>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#0f233a]">
            <input type="checkbox" {...form.register('isActive')} className="accent-[#0b533b]"/>
            Service is active and selectable in new requests
          </label>

          {formError && <ErrorAlert message={formError}/>}

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalMode(null)} className="rounded-xl border border-[#d6e0e6] px-4 py-2 text-sm font-semibold text-[#0f233a]">
              Cancel
            </button>
            <button type="submit" disabled={form.formState.isSubmitting} className="rounded-xl bg-[#0b533b] px-4 py-2 text-sm font-bold text-white hover:bg-[#08422f] disabled:opacity-60">
              {form.formState.isSubmitting ? 'Saving…' : 'Save Service'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={Boolean(toggleTarget)} title={toggleTarget?.isActive ? 'Deactivate Service' : 'Activate Service'} description={toggleTarget?.isActive
            ? `Deactivating "${toggleTarget.name}" removes it from new request forms while preserving existing requests.`
            : `Reactivating "${toggleTarget?.name}" makes it selectable in new requests again.`} confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'} variant={toggleTarget?.isActive ? 'danger' : 'primary'} loading={toggling} onConfirm={() => void confirmToggle()} onCancel={() => setToggleTarget(null)}/>
    </div>);
}
