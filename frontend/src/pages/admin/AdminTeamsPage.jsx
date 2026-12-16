import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Info, Pencil, Plus, Power, UsersRound } from 'lucide-react';
import { adminApi } from '@/services/adminApi';
import { getApiErrorMessage } from '@/services/api';
import { ConfirmDialog, EmptyState, ErrorAlert, LoadingState, Modal, PageHeader, StatusBadge, SuccessBanner, } from '@/components/admin/AdminUi';
import Button from '@/components/ui/Button';
const teamSchema = z.object({
    name: z.string().trim().min(2, 'Team name is required').max(120),
    description: z.string().trim().max(255).optional(),
    categoryId: z.string().optional(),
    isActive: z.boolean(),
});
export function AdminTeamsPage() {
    const [teams, setTeams] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [banner, setBanner] = useState('');
    const [modalMode, setModalMode] = useState(null);
    const [editing, setEditing] = useState(null);
    const [formError, setFormError] = useState('');
    const [membersTeam, setMembersTeam] = useState(null);
    const [toggleTarget, setToggleTarget] = useState(null);
    const [toggling, setToggling] = useState(false);
    const form = useForm({
        resolver: zodResolver(teamSchema),
        defaultValues: { name: '', description: '', categoryId: '', isActive: true },
    });
    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [teamList, categoryList] = await Promise.all([
                adminApi.listTeams(),
                adminApi.listCategories(),
            ]);
            setTeams(teamList);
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
        Promise.all([adminApi.listTeams(), adminApi.listCategories()])
            .then(([teamList, categoryList]) => {
            if (current) {
                setTeams(teamList);
                setCategories(categoryList);
            }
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
    const onSubmit = form.handleSubmit(async (values) => {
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
            }
            else if (editing) {
                await adminApi.updateTeam(editing.id, payload);
                setBanner(`Service team "${values.name}" updated.`);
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
            await adminApi.updateTeam(toggleTarget.id, {
                name: toggleTarget.name,
                description: toggleTarget.description,
                categoryId: toggleTarget.categoryId,
                isActive: !toggleTarget.isActive,
            });
            setBanner(`Team "${toggleTarget.name}" ${toggleTarget.isActive ? 'deactivated' : 'activated'}.`);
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
      <PageHeader title="Service Teams" description="Manage campus service teams, linked categories, and assignment activity." actions={<button type="button" onClick={openCreate} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#EAB308] px-4 py-2.5 text-sm font-bold text-[#10233F] shadow-sm transition hover:bg-[#F0C22A] active:bg-[#CA8A04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#043F30]">
            <Plus className="h-4 w-4"/>
            Add Service Team
          </button>}/>

      {banner && <SuccessBanner message={banner} onDismiss={() => setBanner('')}/>}
      {error && <ErrorAlert message={error}/>}

      <div className="flex items-start gap-2.5 rounded-xl border border-[#d6e9dd] bg-[#f4faf6] px-4 py-3 text-xs text-[#234d3d]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0b533b]"/>
        <span>
          Team members shown below reflect technicians currently or historically linked to each
          team via request assignments. Direct static team-roster membership is deferred to a future
          schema extension.
        </span>
      </div>

      {loading && teams.length === 0 ? (<LoadingState label="Loading service teams…"/>) : teams.length === 0 ? (<EmptyState icon={<UsersRound className="h-6 w-6"/>} title="No service teams configured" description="Create operational service teams and link them to service categories."/>) : (<section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {teams.map((team) => (<article key={team.id} className="flex flex-col justify-between rounded-2xl border border-[#e0ebe5] bg-white p-5 shadow-xs">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[#0f233a]">{team.name}</h3>
                    <p className="mt-0.5 text-xs font-medium text-[#0b533b]">
                      {team.category?.name || 'General / Unlinked category'}
                    </p>
                  </div>
                  <StatusBadge value={team.isActive ? 'ACTIVE' : 'INACTIVE'}/>
                </div>

                <p className="mt-3 text-xs leading-5 text-[#4f6272]">
                  {team.description || 'No description provided.'}
                </p>

                <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[#f8fbf9] p-3 text-xs">
                  <div>
                    <dt className="text-[#5d7080]">Active Assignments</dt>
                    <dd className="mt-0.5 text-base font-bold text-[#0f233a]">
                      {team.activeAssignments}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5d7080]">Assigned Staff</dt>
                    <dd className="mt-0.5 text-base font-bold text-[#0f233a]">
                      {team.assignedMembers.length}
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
                  className="active:translate-y-px"
                >
                  View Assigned Members ({team.assignedMembers.length})
                </Button>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button type="button" onClick={() => openEdit(team)} title="Edit team" aria-label={`Edit ${team.name}`} className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#dce8e1] text-[#0f233a] transition hover:bg-slate-50">
                    <Pencil className="h-4 w-4"/>
                  </button>
                  <button type="button" onClick={() => setToggleTarget(team)} title={team.isActive ? 'Deactivate team' : 'Activate team'} aria-label={`${team.isActive ? 'Deactivate' : 'Activate'} ${team.name}`} className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition ${team.isActive
                    ? 'border-amber-200 text-amber-700 hover:bg-amber-50'
                    : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'}`}>
                    <Power className="h-4 w-4"/>
                  </button>
                </div>
              </div>
            </article>))}
        </section>)}

      <Modal open={modalMode !== null} title={modalMode === 'create' ? 'Create Service Team' : 'Edit Service Team'} onClose={() => setModalMode(null)}>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
              Team Name *
            </label>
            <input {...form.register('name')} placeholder="ICT / Network Services" className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
            {form.formState.errors.name && (<p className="mt-1 text-xs text-red-600">{form.formState.errors.name.message}</p>)}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
              Primary Service Category
            </label>
            <select {...form.register('categoryId')} className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]">
              <option value="">None / Multi-category</option>
              {categories.map((cat) => (<option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
              Description
            </label>
            <textarea rows={3} {...form.register('description')} className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]"/>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#0f233a]">
            <input type="checkbox" {...form.register('isActive')} className="accent-[#0b533b]"/>
            Team is active
          </label>

          {formError && <ErrorAlert message={formError}/>}

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalMode(null)} className="rounded-xl border border-[#d6e0e6] px-4 py-2 text-sm font-semibold text-[#0f233a]">
              Cancel
            </button>
            <button type="submit" disabled={form.formState.isSubmitting} className="rounded-xl bg-[#0b533b] px-4 py-2 text-sm font-bold text-white hover:bg-[#08422f] disabled:opacity-60">
              {form.formState.isSubmitting ? 'Saving…' : 'Save Team'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(membersTeam)} title={membersTeam ? `${membersTeam.name} — Assigned Staff` : 'Assigned Staff'} onClose={() => setMembersTeam(null)}>
        {membersTeam && membersTeam.assignedMembers.length === 0 ? (<p className="text-sm text-[#5d7080]">
            No staff members have been assigned to requests under this team yet.
          </p>) : (<ul className="divide-y divide-[#eaf1ed]">
            {membersTeam?.assignedMembers.map((member) => (<li key={member.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <p className="font-semibold text-[#0f233a]">{member.fullName}</p>
                  <p className="text-xs text-[#5d7080]">{member.email}</p>
                </div>
                <StatusBadge value={member.status}/>
              </li>))}
          </ul>)}
      </Modal>

      <ConfirmDialog open={Boolean(toggleTarget)} title={toggleTarget?.isActive ? 'Deactivate Team' : 'Activate Team'} description={`Change operational availability for "${toggleTarget?.name}"?`} confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'} variant={toggleTarget?.isActive ? 'danger' : 'primary'} loading={toggling} onConfirm={() => void confirmToggle()} onCancel={() => setToggleTarget(null)}/>
    </div>);
}
