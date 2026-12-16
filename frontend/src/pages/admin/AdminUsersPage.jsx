import { useCallback, useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, Copy, Eye, KeyRound, Pencil, Plus, Search, Shield, UserCheck, UserPlus, UserX, Users, } from 'lucide-react';
import { useAuth } from '@/contexts/useAuth';
import { adminApi } from '@/services/adminApi';
import { getApiErrorMessage } from '@/services/api';
import { ROLE_CODES } from '@/types/auth';
import { ConfirmDialog, EmptyState, ErrorAlert, LoadingState, Modal, PageHeader, PaginationControls, StatusBadge, SuccessBanner, } from '@/components/admin/AdminUi';
import { formatDateTime, formatEnumLabel } from '@/components/admin/adminFormatters';
const createUserFormSchema = z.object({
    fullName: z.string().trim().min(2, 'Full name is required').max(150),
    email: z.string().trim().email('Enter a valid university email address').max(255),
    password: z
        .string()
        .min(8, 'Use at least 8 characters')
        .max(72)
        .regex(/[A-Za-z]/, 'Include at least one letter')
        .regex(/[0-9]/, 'Include at least one number'),
    universityId: z.string().trim().max(50).optional(),
    phoneNumber: z.string().trim().max(30).optional(),
    department: z.string().trim().max(150).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']),
    roleCodes: z.array(z.enum(ROLE_CODES)).min(1, 'Select at least one role'),
});
const editUserFormSchema = z.object({
    fullName: z.string().trim().min(2, 'Full name is required').max(150),
    email: z.string().trim().email('Enter a valid university email address').max(255),
    universityId: z.string().trim().max(50).optional(),
    phoneNumber: z.string().trim().max(30).optional(),
    department: z.string().trim().max(150).optional(),
});
export function AdminUsersPage() {
    const { user: currentAdmin } = useAuth();
    const [users, setUsers] = useState([]);
    const [roles, setRoles] = useState([]);
    const [pagination, setPagination] = useState({
        page: 1,
        pageSize: 15,
        total: 0,
        totalPages: 1,
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [banner, setBanner] = useState('');
    // Filters
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [page, setPage] = useState(1);
    // Modals
    const [createOpen, setCreateOpen] = useState(false);
    const [editingUser, setEditingUser] = useState(null);
    const [rolesUser, setRolesUser] = useState(null);
    const [selectedRoleCodes, setSelectedRoleCodes] = useState([]);
    const [rolesSaving, setRolesSaving] = useState(false);
    const [rolesError, setRolesError] = useState('');
    const [detailData, setDetailData] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [issuedCode, setIssuedCode] = useState(null);
    const [copiedCode, setCopiedCode] = useState(false);
    const [statusTarget, setStatusTarget] = useState(null);
    const [statusSaving, setStatusSaving] = useState(false);
    const [formServerError, setFormServerError] = useState('');
    const createForm = useForm({
        resolver: zodResolver(createUserFormSchema),
        defaultValues: {
            fullName: '',
            email: '',
            password: '',
            universityId: '',
            phoneNumber: '',
            department: '',
            status: 'ACTIVE',
            roleCodes: ['STUDENT'],
        },
    });
    const editForm = useForm({
        resolver: zodResolver(editUserFormSchema),
    });
    const watchedCreateRoleCodes = useWatch({
        control: createForm.control,
        name: 'roleCodes',
    });
    const loadUsers = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const data = await adminApi.listUsers({
                page,
                pageSize: 15,
                q: search.trim() || undefined,
                role: roleFilter || undefined,
                status: statusFilter || undefined,
            });
            setUsers(data.items);
            setPagination(data.pagination);
        }
        catch (err) {
            setError(getApiErrorMessage(err));
        }
        finally {
            setLoading(false);
        }
    }, [page, search, roleFilter, statusFilter]);
    useEffect(() => {
        let current = true;
        adminApi.listRoles()
            .then((list) => {
            if (current)
                setRoles(list);
        })
            .catch(() => {
            // Handled by main error if needed
        });
        return () => {
            current = false;
        };
    }, []);
    useEffect(() => {
        let current = true;
        adminApi.listUsers({
            page,
            pageSize: 15,
            q: search.trim() || undefined,
            role: roleFilter || undefined,
            status: statusFilter || undefined,
        })
            .then((data) => {
            if (current) {
                setError('');
                setUsers(data.items);
                setPagination(data.pagination);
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
    }, [page, search, roleFilter, statusFilter]);
    const openDetail = async (userId) => {
        setDetailLoading(true);
        setIssuedCode(null);
        setCopiedCode(false);
        setError('');
        try {
            const detail = await adminApi.getUserDetail(userId);
            setDetailData(detail);
        }
        catch (err) {
            setError(getApiErrorMessage(err));
        }
        finally {
            setDetailLoading(false);
        }
    };
    const handleCreateSubmit = createForm.handleSubmit(async (values) => {
        setFormServerError('');
        try {
            await adminApi.createUser({
                fullName: values.fullName,
                email: values.email,
                password: values.password,
                universityId: values.universityId || null,
                phoneNumber: values.phoneNumber || null,
                department: values.department || null,
                status: values.status,
                roleCodes: values.roleCodes,
            });
            setCreateOpen(false);
            createForm.reset();
            setBanner(`User account created for ${values.email}.`);
            await loadUsers();
        }
        catch (err) {
            setFormServerError(getApiErrorMessage(err));
        }
    });
    const openEditModal = (u) => {
        setFormServerError('');
        setEditingUser(u);
        editForm.reset({
            fullName: u.fullName,
            email: u.email,
            universityId: u.universityId ?? '',
            phoneNumber: u.phoneNumber ?? '',
            department: u.department ?? '',
        });
    };
    const handleEditSubmit = editForm.handleSubmit(async (values) => {
        if (!editingUser)
            return;
        setFormServerError('');
        try {
            await adminApi.updateUser(editingUser.id, {
                fullName: values.fullName,
                email: values.email,
                universityId: values.universityId || null,
                phoneNumber: values.phoneNumber || null,
                department: values.department || null,
            });
            setEditingUser(null);
            setBanner(`Updated profile for ${values.fullName}.`);
            await loadUsers();
        }
        catch (err) {
            setFormServerError(getApiErrorMessage(err));
        }
    });
    const openRolesModal = (u) => {
        setRolesError('');
        setRolesUser(u);
        setSelectedRoleCodes(u.roles.map((r) => r.code));
    };
    const toggleSelectedRole = (code) => {
        setSelectedRoleCodes((prev) => prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]);
    };
    const handleSaveRoles = async () => {
        if (!rolesUser)
            return;
        if (selectedRoleCodes.length === 0) {
            setRolesError('At least one role must remain assigned.');
            return;
        }
        setRolesSaving(true);
        setRolesError('');
        try {
            await adminApi.updateUserRoles(rolesUser.id, selectedRoleCodes);
            setRolesUser(null);
            setBanner(`Updated role assignments for ${rolesUser.fullName}.`);
            await loadUsers();
        }
        catch (err) {
            setRolesError(getApiErrorMessage(err));
        }
        finally {
            setRolesSaving(false);
        }
    };
    const handleConfirmStatus = async () => {
        if (!statusTarget)
            return;
        setStatusSaving(true);
        setError('');
        try {
            await adminApi.updateUserStatus(statusTarget.user.id, statusTarget.nextStatus);
            setBanner(`Changed status for ${statusTarget.user.fullName} to ${statusTarget.nextStatus}.`);
            setStatusTarget(null);
            await loadUsers();
        }
        catch (err) {
            setError(getApiErrorMessage(err));
            setStatusTarget(null);
        }
        finally {
            setStatusSaving(false);
        }
    };
    const handleIssueResetCode = async (userId) => {
        setError('');
        try {
            const issued = await adminApi.issuePasswordReset(userId);
            setIssuedCode(issued);
            setCopiedCode(false);
            await openDetail(userId);
            setIssuedCode(issued);
        }
        catch (err) {
            setError(getApiErrorMessage(err));
        }
    };
    const handleInvalidateCode = async (userId, resetCodeId) => {
        try {
            await adminApi.invalidatePasswordReset(resetCodeId, 'Invalidated by System Administrator');
            await openDetail(userId);
            setBanner('Active password reset code invalidated.');
        }
        catch (err) {
            setError(getApiErrorMessage(err));
        }
    };
    const handleCopyCode = async (code) => {
        try {
            await navigator.clipboard.writeText(code);
            setCopiedCode(true);
        }
        catch {
            setCopiedCode(false);
        }
    };
    return (<div className="space-y-6">
      <PageHeader title="User Management" description="Manage campus accounts, role assignments, account status, and admin-assisted password resets." actions={<button type="button" onClick={() => {
                setFormServerError('');
                createForm.reset({
                    fullName: '',
                    email: '',
                    password: '',
                    universityId: '',
                    phoneNumber: '',
                    department: '',
                    status: 'ACTIVE',
                    roleCodes: ['STUDENT'],
                });
                setCreateOpen(true);
            }} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#EAB308] px-4 py-2.5 text-sm font-bold text-[#10233F] shadow-sm transition hover:bg-[#F0C22A] active:bg-[#CA8A04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#043F30]">
            <UserPlus className="h-4 w-4"/>
            Create User
          </button>}/>

      {banner && <SuccessBanner message={banner} onDismiss={() => setBanner('')}/>}
      {error && <ErrorAlert message={error}/>}

      {/* Search & Filters */}
      <section className="rounded-2xl border border-[#e0ebe5] bg-white p-4 shadow-xs">
        <div className="grid gap-3 md:grid-cols-[1fr_200px_180px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7f92a3]"/>
            <input type="search" value={search} onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
        }} placeholder="Search by name, email, university ID, or department…" aria-label="Search users" className="h-10 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] pl-10 pr-3 text-sm outline-none focus:border-[#0b533b] focus:bg-white"/>
          </div>

          <select value={roleFilter} onChange={(e) => {
            setRoleFilter(e.target.value);
            setPage(1);
        }} aria-label="Filter by role" className="h-10 rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-3 text-sm outline-none focus:border-[#0b533b]">
            <option value="">All roles</option>
            {roles.map((r) => (<option key={r.code} value={r.code}>
                {r.name}
              </option>))}
          </select>

          <select value={statusFilter} onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
        }} aria-label="Filter by status" className="h-10 rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-3 text-sm outline-none focus:border-[#0b533b]">
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>
      </section>

      {/* Users Table */}
      {loading && users.length === 0 ? (<LoadingState label="Loading user directory…"/>) : users.length === 0 ? (<EmptyState icon={<Users className="h-6 w-6"/>} title="No matching users found" description="Try clearing your search or role/status filters, or create a new user account."/>) : (<section className="overflow-hidden rounded-2xl border border-[#e0ebe5] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-[#e5eeea] bg-[#f8fbf9] text-xs font-bold uppercase tracking-wider text-[#4f6272]">
                <tr>
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-5 py-3.5">University ID / Dept</th>
                  <th className="px-5 py-3.5">Assigned Roles</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Last Login</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eaf1ed]">
                {users.map((item) => {
                const isSelf = item.id === currentAdmin?.id;
                const isActive = item.status === 'ACTIVE';
                return (<tr key={item.id} className="hover:bg-[#f9fcfa]">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#0f233a]">
                          {item.fullName}{' '}
                          {isSelf && (<span className="ml-1 rounded-md bg-[#eef6f1] px-1.5 py-0.5 text-[10px] font-bold text-[#0b533b]">
                              You
                            </span>)}
                        </p>
                        <p className="text-xs text-[#5d7080]">{item.email}</p>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#3e5263]">
                        <p className="font-medium text-[#0f233a]">
                          {item.universityId || '—'}
                        </p>
                        <p className="text-[#5d7080]">{item.department || 'No department'}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          {item.roles.map((r) => (<span key={r.code} className="rounded-md border border-[#d7e6de] bg-[#f1f8f4] px-2 py-0.5 text-[11px] font-semibold text-[#0b533b]">
                              {r.name}
                            </span>))}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge value={item.status}/>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#5d7080]">
                        {formatDateTime(item.lastLoginAt)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button type="button" onClick={() => void openDetail(item.id)} title="View details & password reset" className="rounded-lg border border-[#dce8e1] p-1.5 text-[#0f233a] hover:bg-slate-50">
                            <Eye className="h-4 w-4"/>
                          </button>
                          <button type="button" onClick={() => openEditModal(item)} title="Edit user" className="rounded-lg border border-[#dce8e1] p-1.5 text-[#0f233a] hover:bg-slate-50">
                            <Pencil className="h-4 w-4"/>
                          </button>
                          <button type="button" onClick={() => openRolesModal(item)} title="Manage roles" className="rounded-lg border border-[#dce8e1] p-1.5 text-[#0b533b] hover:bg-emerald-50">
                            <Shield className="h-4 w-4"/>
                          </button>
                          {!isSelf && (<button type="button" onClick={() => setStatusTarget({
                            user: item,
                            nextStatus: isActive ? 'INACTIVE' : 'ACTIVE',
                        })} title={isActive ? 'Deactivate user' : 'Activate user'} className={`rounded-lg border p-1.5 ${isActive
                            ? 'border-red-200 text-red-700 hover:bg-red-50'
                            : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'}`}>
                              {isActive ? (<UserX className="h-4 w-4"/>) : (<UserCheck className="h-4 w-4"/>)}
                            </button>)}
                        </div>
                      </td>
                    </tr>);
            })}
              </tbody>
            </table>
          </div>
          <PaginationControls pagination={pagination} onPageChange={setPage}/>
        </section>)}

      {/* Create User Modal */}
      <Modal open={createOpen} title="Create User Account" subtitle="Provision a new campus account with initial password and role assignments." onClose={() => setCreateOpen(false)} maxWidth="max-w-xl">
        <form onSubmit={handleCreateSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                Full Name *
              </label>
              <input {...createForm.register('fullName')} placeholder="Abebe Kebede" className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
              {createForm.formState.errors.fullName && (<p className="mt-1 text-xs text-red-600">
                  {createForm.formState.errors.fullName.message}
                </p>)}
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                University Email *
              </label>
              <input type="email" {...createForm.register('email')} placeholder="name@inu.edu.et" className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
              {createForm.formState.errors.email && (<p className="mt-1 text-xs text-red-600">
                  {createForm.formState.errors.email.message}
                </p>)}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                Initial Password *
              </label>
              <input type="password" {...createForm.register('password')} placeholder="Min 8 chars, letters & numbers" className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
              {createForm.formState.errors.password && (<p className="mt-1 text-xs text-red-600">
                  {createForm.formState.errors.password.message}
                </p>)}
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                Account Status
              </label>
              <select {...createForm.register('status')} className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]">
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                University ID
              </label>
              <input {...createForm.register('universityId')} placeholder="INU-0001" className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                Phone Number
              </label>
              <input {...createForm.register('phoneNumber')} placeholder="+251..." className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                Department
              </label>
              <input {...createForm.register('department')} placeholder="ICT / Academic" className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-[#0f233a]">
              Assigned Roles *
            </label>
            <div className="grid gap-2 sm:grid-cols-2">
              {roles.map((r) => {
            const selected = watchedCreateRoleCodes.includes(r.code);
            return (<label key={r.code} className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium ${selected
                    ? 'border-[#0b533b] bg-[#eef6f1] text-[#0b533b]'
                    : 'border-[#dce8e1] bg-white text-[#3e5263]'}`}>
                    <input type="checkbox" checked={selected} onChange={() => {
                    const current = createForm.getValues('roleCodes');
                    const next = current.includes(r.code)
                        ? current.filter((c) => c !== r.code)
                        : [...current, r.code];
                    createForm.setValue('roleCodes', next, { shouldValidate: true });
                }} className="accent-[#0b533b]"/>
                    <span>{r.name}</span>
                  </label>);
        })}
            </div>
            {createForm.formState.errors.roleCodes && (<p className="mt-1 text-xs text-red-600">
                {createForm.formState.errors.roleCodes.message}
              </p>)}
          </div>

          {formServerError && <ErrorAlert message={formServerError}/>}

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border border-[#d6e0e6] px-4 py-2 text-sm font-semibold text-[#0f233a] hover:bg-slate-50">
              Cancel
            </button>
            <button type="submit" disabled={createForm.formState.isSubmitting} className="inline-flex items-center gap-2 rounded-xl bg-[#0b533b] px-4 py-2 text-sm font-bold text-white hover:bg-[#08422f] disabled:opacity-60">
              <Plus className="h-4 w-4"/>
              {createForm.formState.isSubmitting ? 'Creating…' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal open={Boolean(editingUser)} title="Edit User Profile" subtitle={editingUser?.email} onClose={() => setEditingUser(null)}>
        <form onSubmit={handleEditSubmit} className="space-y-4" noValidate>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
              Full Name *
            </label>
            <input {...editForm.register('fullName')} className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
            {editForm.formState.errors.fullName && (<p className="mt-1 text-xs text-red-600">
                {editForm.formState.errors.fullName.message}
              </p>)}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
              University Email *
            </label>
            <input type="email" {...editForm.register('email')} className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
            {editForm.formState.errors.email && (<p className="mt-1 text-xs text-red-600">
                {editForm.formState.errors.email.message}
              </p>)}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                University ID
              </label>
              <input {...editForm.register('universityId')} className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                Phone Number
              </label>
              <input {...editForm.register('phoneNumber')} className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
              Department
            </label>
            <input {...editForm.register('department')} className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
          </div>

          {formServerError && <ErrorAlert message={formServerError}/>}

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setEditingUser(null)} className="rounded-xl border border-[#d6e0e6] px-4 py-2 text-sm font-semibold text-[#0f233a]">
              Cancel
            </button>
            <button type="submit" disabled={editForm.formState.isSubmitting} className="rounded-xl bg-[#0b533b] px-4 py-2 text-sm font-bold text-white hover:bg-[#08422f] disabled:opacity-60">
              {editForm.formState.isSubmitting ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Manage Roles Modal */}
      <Modal open={Boolean(rolesUser)} title="Manage Role Assignments" subtitle={rolesUser ? `${rolesUser.fullName} (${rolesUser.email})` : undefined} onClose={() => setRolesUser(null)}>
        <div className="space-y-4">
          <p className="text-xs leading-5 text-[#4f6272]">
            Select the roles authorized for this account. Changes are recorded in the
            system audit log.
          </p>
          <div className="space-y-2">
            {roles.map((role) => {
            const checked = selectedRoleCodes.includes(role.code);
            const lockSelfAdmin = rolesUser?.id === currentAdmin?.id && role.code === 'SYSTEM_ADMIN';
            return (<label key={role.code} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${checked
                    ? 'border-[#0b533b] bg-[#eef6f1]'
                    : 'border-[#dce8e1] bg-white'} ${lockSelfAdmin ? 'opacity-75' : ''}`}>
                  <input type="checkbox" checked={checked} disabled={lockSelfAdmin} onChange={() => toggleSelectedRole(role.code)} className="mt-1 accent-[#0b533b]"/>
                  <div>
                    <p className="font-semibold text-[#0f233a]">{role.name}</p>
                    {role.description && (<p className="text-xs text-[#5d7080]">{role.description}</p>)}
                    {lockSelfAdmin && (<p className="mt-1 text-[11px] font-medium text-[#0b533b]">
                        Your active System Administrator role cannot be self-removed.
                      </p>)}
                  </div>
                </label>);
        })}
          </div>
          {rolesError && <ErrorAlert message={rolesError}/>}
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setRolesUser(null)} className="rounded-xl border border-[#d6e0e6] px-4 py-2 text-sm font-semibold text-[#0f233a]">
              Cancel
            </button>
            <button type="button" disabled={rolesSaving} onClick={() => void handleSaveRoles()} className="rounded-xl bg-[#0b533b] px-4 py-2 text-sm font-bold text-white hover:bg-[#08422f] disabled:opacity-60">
              {rolesSaving ? 'Updating…' : 'Save Roles'}
            </button>
          </div>
        </div>
      </Modal>

      {/* User Detail + Admin-Assisted Password Reset Modal */}
      <Modal open={Boolean(detailData) || detailLoading} title="User Account Details" subtitle={detailData?.user.email} onClose={() => {
            setDetailData(null);
            setIssuedCode(null);
        }} maxWidth="max-w-2xl">
        {detailLoading && !detailData ? (<LoadingState label="Loading account details…"/>) : detailData ? (<div className="space-y-6">
            <div className="grid gap-4 rounded-xl border border-[#e5eeea] bg-[#f8fbf9] p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-[#5d7080]">Full Name</p>
                <p className="font-semibold text-[#0f233a]">{detailData.user.fullName}</p>
              </div>
              <div>
                <p className="text-xs text-[#5d7080]">Status</p>
                <div className="mt-0.5">
                  <StatusBadge value={detailData.user.status}/>
                </div>
              </div>
              <div>
                <p className="text-xs text-[#5d7080]">University ID</p>
                <p className="font-medium text-[#0f233a]">
                  {detailData.user.universityId || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5d7080]">Department</p>
                <p className="font-medium text-[#0f233a]">
                  {detailData.user.department || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5d7080]">Phone</p>
                <p className="font-medium text-[#0f233a]">
                  {detailData.user.phoneNumber || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5d7080]">Last Login</p>
                <p className="font-medium text-[#0f233a]">
                  {formatDateTime(detailData.user.lastLoginAt)}
                </p>
              </div>
            </div>

            {/* Admin-Assisted Password Reset */}
            <div className="rounded-xl border border-[#d6e9dd] bg-[#f4faf6] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="flex items-center gap-2 text-sm font-bold text-[#0f233a]">
                    <KeyRound className="h-4 w-4 text-[#0b533b]"/>
                    Admin-Assisted Password Reset
                  </h4>
                  <p className="mt-0.5 text-xs text-[#4f6272]">
                    Issue a single-use, 15-minute reset code after verifying user identity.
                  </p>
                </div>
                <button type="button" onClick={() => void handleIssueResetCode(detailData.user.id)} className="rounded-xl bg-[#0b533b] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#08422f]">
                  Issue Reset Code
                </button>
              </div>

              {issuedCode && (<div className="mt-4 rounded-xl border border-[#0b533b]/30 bg-white p-3.5">
                  <p className="text-xs font-semibold text-[#0b533b]">
                    One-Time Reset Code (shown once — share securely with user):
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <code className="text-xl font-extrabold tracking-[0.2em] text-[#0f233a]">
                      {issuedCode.resetCode}
                    </code>
                    <button type="button" onClick={() => void handleCopyCode(issuedCode.resetCode)} className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce8e1] px-2.5 py-1.5 text-xs font-semibold text-[#0f233a] hover:bg-slate-50">
                      {copiedCode ? (<>
                          <Check className="h-3.5 w-3.5 text-emerald-700"/> Copied
                        </>) : (<>
                          <Copy className="h-3.5 w-3.5"/> Copy
                        </>)}
                    </button>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#5d7080]">
                    Expires at {formatDateTime(issuedCode.expiresAt)}
                  </p>
                </div>)}

              {detailData.activeResetCodes.length > 0 && (<div className="mt-3 space-y-2">
                  <p className="text-xs font-semibold text-[#0f233a]">
                    Active Unused Reset Codes
                  </p>
                  {detailData.activeResetCodes.map((code) => (<div key={code.id} className="flex items-center justify-between gap-2 rounded-lg border border-[#dce8e1] bg-white px-3 py-2 text-xs">
                      <span>
                        Issued {formatDateTime(code.createdAt)} · Expires{' '}
                        {formatDateTime(code.expiresAt)}
                      </span>
                      <button type="button" onClick={() => void handleInvalidateCode(detailData.user.id, code.id)} className="font-semibold text-red-700 hover:underline">
                        Invalidate
                      </button>
                    </div>))}
                </div>)}
            </div>

            {/* Recent Audit Trail */}
            <div>
              <h4 className="mb-2 text-sm font-bold text-[#0f233a]">
                Recent Account Activity
              </h4>
              {detailData.recentAudits.length === 0 ? (<p className="text-xs text-[#5d7080]">No recent audit logs.</p>) : (<ul className="divide-y divide-[#eaf1ed] rounded-xl border border-[#e5eeea]">
                  {detailData.recentAudits.map((log) => (<li key={log.id} className="px-3.5 py-2.5 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="font-semibold text-[#0b533b]">
                          {formatEnumLabel(log.action)}
                        </span>
                        <span className="text-[#6d7f8e]">
                          {formatDateTime(log.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[#3e5263]">{log.description}</p>
                    </li>))}
                </ul>)}
            </div>
          </div>) : null}
      </Modal>

      {/* Activate / Deactivate Confirmation */}
      <ConfirmDialog open={Boolean(statusTarget)} title={statusTarget?.nextStatus === 'ACTIVE'
            ? 'Activate User Account'
            : 'Deactivate User Account'} description={statusTarget?.nextStatus === 'ACTIVE'
            ? `Restore portal login access for ${statusTarget?.user.fullName}?`
            : `Deactivating ${statusTarget?.user.fullName} will immediately revoke any active sessions and block future logins.`} confirmLabel={statusTarget?.nextStatus === 'ACTIVE' ? 'Activate Account' : 'Deactivate Account'} variant={statusTarget?.nextStatus === 'ACTIVE' ? 'primary' : 'danger'} loading={statusSaving} onConfirm={() => void handleConfirmStatus()} onCancel={() => setStatusTarget(null)}/>
    </div>);
}
