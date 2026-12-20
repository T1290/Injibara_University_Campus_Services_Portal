import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Info,
  Loader2,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Search,
  UsersRound,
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
import Button from '@/components/ui/Button';

const teamSchema = z.object({
  name: z.string().trim().min(2, 'Team name is required').max(120),
  description: z.string().trim().max(255).optional(),
  categoryId: z.string().optional(),
  isActive: z.boolean(),
});

function getInitials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'ST';
}

export function AdminTeamsPage() {
  const [teams, setTeams] = useState([]);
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
  const [membersTeam, setMembersTeam] = useState(null);
  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggling, setToggling] = useState(false);
  const loadSeqRef = useRef(0);

  const form = useForm({
    resolver: zodResolver(teamSchema),
    defaultValues: { name: '', description: '', categoryId: '', isActive: true },
  });

  const load = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setError('');
    try {
      const [teamList, categoryList] = await Promise.all([
        adminApi.listTeams(),
        adminApi.listCategories(),
      ]);
      if (seq !== loadSeqRef.current) return;
      setTeams(Array.isArray(teamList) ? teamList : []);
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

    Promise.all([adminApi.listTeams(), adminApi.listCategories()])
      .then(([teamList, categoryList]) => {
        if (!current || seq !== loadSeqRef.current) return;
        setTeams(Array.isArray(teamList) ? teamList : []);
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

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teams.filter((team) => {
      if (categoryFilter && team.categoryId !== categoryFilter) return false;
      if (statusFilter === 'ACTIVE' && !team.isActive) return false;
      if (statusFilter === 'INACTIVE' && team.isActive) return false;
      if (!q) return true;
      const haystack = `${team.name ?? ''} ${team.description ?? ''} ${
        team.category?.name ?? ''
      }`.toLowerCase();
      return haystack.includes(q);
    });
  }, [teams, search, categoryFilter, statusFilter]);

  const hasFilters = Boolean(search.trim() || categoryFilter || statusFilter !== 'ALL');

  const closeModal = () => {
    setFormError('');
    setModalMode(null);
    setEditing(null);
  };

  const openCreate = () => {
    setFormError('');
    setEditing(null);
    form.reset({ name: '', description: '', categoryId: '', isActive: true });
    setModalMode('create');
  };

  const openEdit = (team) => {
    setFormError('');
    setEditing(team);
    form.reset({
      name: team.name,
      description: team.description ?? '',
      categoryId: team.categoryId ?? '',
      isActive: team.isActive,
    });
    setModalMode('edit');
  };

  const submitTeam = async (values) => {
    setFormError('');
    try {
      const payload = {
        name: values.name,
        description: values.description || null,
        categoryId: values.categoryId || null,
        isActive: values.isActive,
      };
      if (modalMode === 'create') {
        await adminApi.createTeam(payload);
        setBanner(`Service team "${values.name}" created.`);
      } else if (editing) {
        await adminApi.updateTeam(editing.id, payload);
        setBanner(`Service team "${values.name}" updated.`);
      }
      closeModal();
      await load();
    } catch (err) {
      setFormError(getApiErrorMessage(err));
    }
  };

  const onSubmit = (event) => form.handleSubmit(submitTeam)(event);

  const confirmToggle = async () => {
    if (!toggleTarget) return;
    setToggling(true);
    setError('');
    try {
      await adminApi.updateTeam(toggleTarget.id, {
        name: toggleTarget.name,
        description: toggleTarget.description,
        categoryId: toggleTarget.categoryId,
        isActive: !toggleTarget.isActive,
      });
      setBanner(
        `Team "${toggleTarget.name}" ${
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
        title="Service Teams"
        description="Manage campus service teams, linked categories, and assignment activity."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="btn-press inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#EAB308] px-4 py-2.5 text-sm font-bold text-[#10233F] shadow-sm transition hover:bg-[#F0C22A] active:bg-[#CA8A04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#043F30]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Service Team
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

      <div className="flex items-start gap-2.5 rounded-xl border border-[#d6e9dd] bg-[#f4faf6] px-4 py-3 text-xs text-[#234d3d]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0b533b]" aria-hidden="true" />
        <span>
          Team members shown below reflect technicians currently or historically linked to each
          team via request assignments. Direct static team-roster membership is deferred to a future
          schema extension.
        </span>
      </div>

      {teams.length > 0 && (
        <section
          aria-label="Service team filters"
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
              placeholder="Search teams, categories, or descriptions…"
              aria-label="Search service teams"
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
            aria-label="Filter by availability"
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

      {loading && teams.length === 0 ? (
        <LoadingState label="Loading service teams…" />
      ) : teams.length === 0 ? (
        <div className="inu-notif-enter">
          <EmptyState
            icon={<UsersRound className="h-6 w-6" />}
            title="No service teams configured"
            description="Create operational service teams and link them to service categories."
          />
        </div>
      ) : filteredTeams.length === 0 ? (
        <div className="inu-notif-enter">
          <EmptyState
            icon={<UsersRound className="h-6 w-6" />}
            title="No matching service teams"
            description="Adjust or reset your search and filter criteria to inspect service teams."
          />
        </div>
      ) : (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredTeams.map((team, idx) => (
            <article
              key={team.id}
              style={{ animationDelay: `${Math.min(idx, 8) * 35}ms` }}
              className={`surface-card-interactive inu-notif-enter flex flex-col justify-between p-5 ${
                team.isActive ? '' : 'opacity-80'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-[#0f233a]">{team.name}</h3>
                    <span className="mt-1 inline-flex rounded-md bg-[#e3f1e9] px-2 py-0.5 text-[11px] font-semibold text-[#0b533b]">
                      {team.category?.name || 'General / Unlinked category'}
                    </span>
                  </div>
                  <StatusBadge value={team.isActive ? 'ACTIVE' : 'INACTIVE'} />
                </div>

                <p className="mt-3 text-xs leading-5 text-[#4f6272]">
                  {team.description || 'No description provided.'}
                </p>

                <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#eef3f1] bg-[#f8fbf9] p-3 text-xs">
                  <div>
                    <dt className="text-[#5d7080]">Active Assignments</dt>
                    <dd className="mt-0.5 text-lg font-extrabold text-[#0f233a] tabular-nums">
                      {team.activeAssignments}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5d7080]">Assigned Staff</dt>
                    <dd className="mt-0.5 text-lg font-extrabold text-[#0f233a] tabular-nums">
                      {team.assignedMembers?.length ?? 0}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#eaf1ed] pt-3.5">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  icon={UsersRound}
                  onClick={() => setMembersTeam(team)}
                  className="btn-press"
                >
                  View Assigned Members ({team.assignedMembers?.length ?? 0})
                </Button>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(team)}
                    title="Edit team"
                    aria-label={`Edit ${team.name}`}
                    className="btn-press inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#dce8e1] bg-white text-[#0f233a] transition hover:border-[#0b533b]/40 hover:bg-[#edf6f1] hover:text-[#0b533b]"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setToggleTarget(team)}
                    title={team.isActive ? 'Deactivate team' : 'Activate team'}
                    aria-label={`${team.isActive ? 'Deactivate' : 'Activate'} ${team.name}`}
                    className={`btn-press inline-flex h-9 w-9 items-center justify-center rounded-xl border bg-white transition ${
                      team.isActive
                        ? 'border-amber-200 text-amber-700 hover:bg-amber-50'
                        : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                    }`}
                  >
                    <Power className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      <Modal
        open={modalMode !== null}
        title={modalMode === 'create' ? 'Create Service Team' : 'Edit Service Team'}
        onClose={closeModal}
      >
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="team-name" className="field-label mb-1.5 block text-xs">
              Team Name *
            </label>
            <input
              id="team-name"
              {...form.register('name')}
              placeholder="ICT / Network Services"
              className={`${controlClass} w-full bg-white`}
            />
            {form.formState.errors.name && (
              <p className="mt-1 text-xs font-medium text-red-600">
                {form.formState.errors.name.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="team-category" className="field-label mb-1.5 block text-xs">
              Primary Service Category
            </label>
            <select
              id="team-category"
              {...form.register('categoryId')}
              className={`${controlClass} w-full bg-white`}
            >
              <option value="">None / Multi-category</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="team-description" className="field-label mb-1.5 block text-xs">
              Description
            </label>
            <textarea
              id="team-description"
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
            Team is active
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
              {form.formState.isSubmitting ? 'Saving…' : 'Save Team'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(membersTeam)}
        title={
          membersTeam ? `${membersTeam.name} — Assigned Staff` : 'Assigned Staff'
        }
        onClose={() => setMembersTeam(null)}
      >
        {membersTeam && (membersTeam.assignedMembers?.length ?? 0) === 0 ? (
          <p className="text-sm text-[#5d7080]">
            No staff members have been assigned to requests under this team yet.
          </p>
        ) : (
          <ul className="divide-y divide-[#eaf1ed]">
            {membersTeam?.assignedMembers?.map((member) => (
              <li
                key={member.id}
                className="flex items-center justify-between gap-3 py-3 text-sm"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e6f3ec] text-xs font-bold text-[#0b533b]">
                    {getInitials(member.fullName)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#0f233a]">
                      {member.fullName}
                    </p>
                    <p className="truncate text-xs text-[#5d7080]">{member.email}</p>
                  </div>
                </div>
                <StatusBadge value={member.status} />
              </li>
            ))}
          </ul>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? 'Deactivate Team' : 'Activate Team'}
        description={`Change operational availability for "${toggleTarget?.name}"?`}
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
        variant={toggleTarget?.isActive ? 'danger' : 'primary'}
        loading={toggling}
        onConfirm={() => void confirmToggle()}
        onCancel={() => setToggleTarget(null)}
      />
    </div>
  );
}