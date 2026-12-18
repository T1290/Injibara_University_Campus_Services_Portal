import { useCallback, useEffect, useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { MapPin, Pencil, Plus, Power, Search } from 'lucide-react';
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

const locationSchema = z.object({
  name: z.string().trim().min(2, 'Location name is required').max(150),
  building: z.string().trim().max(100).optional(),
  block: z.string().trim().max(100).optional(),
  description: z.string().trim().max(255).optional(),
  isActive: z.boolean(),
});

export function AdminLocationsPage() {
  const nameId = useId();
  const buildingId = useId();
  const blockId = useId();
  const descriptionId = useId();
  const activeId = useId();

  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const [search, setSearch] = useState('');
  const [modalMode, setModalMode] = useState(null);
  const [editing, setEditing] = useState(null);
  const [formError, setFormError] = useState('');
  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggling, setToggling] = useState(false);

  const form = useForm({
    resolver: zodResolver(locationSchema),
    defaultValues: { name: '', building: '', block: '', description: '', isActive: true },
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.listLocations();
      setLocations(data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let current = true;
    adminApi
      .listLocations()
      .then((data) => {
        if (current) setLocations(data);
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

  const trimmedSearch = search.trim().toLowerCase();
  const filtered = locations.filter((loc) => {
    if (!trimmedSearch) return true;
    return (
      loc.name.toLowerCase().includes(trimmedSearch) ||
      (loc.building || '').toLowerCase().includes(trimmedSearch) ||
      (loc.block || '').toLowerCase().includes(trimmedSearch)
    );
  });

  const openCreate = () => {
    setFormError('');
    setEditing(null);
    form.reset({ name: '', building: '', block: '', description: '', isActive: true });
    setModalMode('create');
  };

  const openEdit = (loc) => {
    setFormError('');
    setEditing(loc);
    form.reset({
      name: loc.name,
      building: loc.building ?? '',
      block: loc.block ?? '',
      description: loc.description ?? '',
      isActive: loc.isActive,
    });
    setModalMode('edit');
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError('');
    try {
      const payload = {
        name: values.name,
        building: values.building || null,
        block: values.block || null,
        description: values.description || null,
        isActive: values.isActive,
      };
      if (modalMode === 'create') {
        await adminApi.createLocation(payload);
        setBanner(`Campus location "${values.name}" registered.`);
      } else if (editing) {
        await adminApi.updateLocation(editing.id, payload);
        setBanner(`Campus location "${values.name}" updated.`);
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
      await adminApi.updateLocation(toggleTarget.id, {
        name: toggleTarget.name,
        building: toggleTarget.building,
        block: toggleTarget.block,
        description: toggleTarget.description,
        isActive: !toggleTarget.isActive,
      });
      setBanner(`Location "${toggleTarget.name}" ${toggleTarget.isActive ? 'deactivated' : 'activated'}.`);
      setToggleTarget(null);
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
      setToggleTarget(null);
    } finally {
      setToggling(false);
    }
  };

  const nameError = form.formState.errors.name;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campus Locations"
        description="Register and maintain university buildings, blocks, and campus facility locations."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#EAB308] px-4 py-2.5 text-sm font-bold text-[#10233F] shadow-sm transition-colors duration-150 hover:bg-[#F0C22A] active:bg-[#CA8A04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#043F30] motion-reduce:transition-none"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Location
          </button>
        }
      />

      {banner && <SuccessBanner message={banner} onDismiss={() => setBanner('')} />}
      {error && <ErrorAlert message={error} />}

      <section className="rounded-2xl border border-[#e0ebe5] bg-white p-4 shadow-xs">
        <div className="relative max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7f92a3]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by location name, building, or block…"
            aria-label="Filter campus locations"
            className="h-10 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] pl-10 pr-3 text-sm outline-none transition-colors duration-150 focus:border-[#0b533b] focus:bg-white motion-reduce:transition-none"
          />
        </div>
      </section>

      {loading && locations.length === 0 ? (
        <LoadingState label="Loading campus locations…" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<MapPin className="h-6 w-6" />}
          title={trimmedSearch ? 'No matching locations' : 'No campus locations registered'}
          description={
            trimmedSearch
              ? 'Try a different search term or clear your filter.'
              : 'Add buildings, academic blocks, dormitories, and campus service points so requesters can select standardized locations.'
          }
          action={
            trimmedSearch ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="rounded-xl border border-[#dce8e1] bg-white px-4 py-2 text-sm font-semibold text-[#0f233a] transition-colors duration-150 hover:bg-slate-50 motion-reduce:transition-none"
              >
                Clear search
              </button>
            ) : (
              <button
                type="button"
                onClick={openCreate}
                className="rounded-xl bg-[#0b533b] px-4 py-2 text-sm font-bold text-white transition-colors duration-150 hover:bg-[#08422f] motion-reduce:transition-none"
              >
                Register First Location
              </button>
            )
          }
        />
      ) : (
        <section className="overflow-hidden rounded-2xl border border-[#e0ebe5] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-[#e5eeea] bg-[#f8fbf9] text-xs font-bold uppercase tracking-wider text-[#4f6272]">
                <tr>
                  <th className="px-5 py-3.5">Location Name</th>
                  <th className="px-5 py-3.5">Building / Block</th>
                  <th className="px-5 py-3.5">Requests</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eaf1ed]">
                {filtered.map((loc) => (
                  <tr
                    key={loc.id}
                    className="transition-colors duration-150 hover:bg-[#f9fcfa] motion-reduce:transition-none"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#0f233a]">{loc.name}</p>
                      <p className="text-xs text-[#5d7080]">{loc.description || 'No description'}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#3e5263]">
                      {loc.building || '—'} {loc.block ? `· ${loc.block}` : ''}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium tabular-nums text-[#0f233a]">
                      {loc._count.requests}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={loc.isActive ? 'ACTIVE' : 'INACTIVE'} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(loc)}
                          title="Edit location"
                          aria-label={`Edit ${loc.name}`}
                          className="rounded-lg border border-[#dce8e1] p-1.5 text-[#0f233a] transition-colors duration-150 hover:bg-slate-50 motion-reduce:transition-none"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setToggleTarget(loc)}
                          title={loc.isActive ? 'Deactivate location' : 'Activate location'}
                          aria-label={`${loc.isActive ? 'Deactivate' : 'Activate'} ${loc.name}`}
                          className={`rounded-lg border p-1.5 transition-colors duration-150 motion-reduce:transition-none ${
                            loc.isActive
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
        title={modalMode === 'create' ? 'Add Campus Location' : 'Edit Campus Location'}
        onClose={() => setModalMode(null)}
      >
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor={nameId} className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
              Location Name *
            </label>
            <input
              id={nameId}
              {...form.register('name')}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? `${nameId}-error` : undefined}
              placeholder="Science Block A"
              className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none transition-colors duration-150 focus:border-[#0b533b] motion-reduce:transition-none"
            />
            {nameError && (
              <p id={`${nameId}-error`} role="alert" className="mt-1 text-xs text-red-600">
                {nameError.message}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={buildingId} className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                Building
              </label>
              <input
                id={buildingId}
                {...form.register('building')}
                placeholder="Natural Sciences Complex"
                className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none transition-colors duration-150 focus:border-[#0b533b] motion-reduce:transition-none"
              />
            </div>
            <div>
              <label htmlFor={blockId} className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                Block / Wing
              </label>
              <input
                id={blockId}
                {...form.register('block')}
                placeholder="Block A"
                className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none transition-colors duration-150 focus:border-[#0b533b] motion-reduce:transition-none"
              />
            </div>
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
            Location is active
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
              {form.formState.isSubmitting ? 'Saving…' : 'Save Location'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? 'Deactivate Location' : 'Activate Location'}
        description={`Change active status for "${toggleTarget?.name}"?`}
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
        variant={toggleTarget?.isActive ? 'danger' : 'primary'}
        loading={toggling}
        onConfirm={() => void confirmToggle()}
        onCancel={() => setToggleTarget(null)}
      />
    </div>
  );
}