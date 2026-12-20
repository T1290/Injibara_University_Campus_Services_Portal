import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Check,
  Copy,
  Eye,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Shield,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import { useAuth } from '@/contexts/useAuth';
import { adminApi } from '@/services/adminApi';
import { getApiErrorMessage } from '@/services/api';
import { ROLE_CODES } from '@/types/auth';
import {
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  LoadingState,
  Modal,
  PageHeader,
  PaginationControls,
  StatusBadge,
  SuccessBanner,
} from '@/components/admin/AdminUi';
import { formatDateTime } from '@/components/admin/adminFormatters';

const createUserFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(150),
  email: z
    .string()
    .trim()
    .email('Enter a valid university email address')
    .max(255)
    .refine(
      (value) => value.toLowerCase().endsWith('@inu.edu.et'),
      'Use a university email ending with @inu.edu.et',
    ),
  universityId: z.string().trim().min(3, 'University ID is required').max(50),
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

function getInitials(name = '') {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'U'
  );
}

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
  const [debouncedSearch, setDebouncedSearch] = useState('');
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
  const [issuedLink, setIssuedLink] = useState(null);
  const [issuingLink, setIssuingLink] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [copiedField, setCopiedField] = useState('');
  const [statusTarget, setStatusTarget] = useState(null);
  const [statusSaving, setStatusSaving] = useState(false);
  const [formServerError, setFormServerError] = useState('');

  const listSeqRef = useRef(0);
  const detailSeqRef = useRef(0);

  const createForm = useForm({
    resolver: zodResolver(createUserFormSchema),
    defaultValues: {
      fullName: '',
      email: '',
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

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadUsers = useCallback(async () => {
    const seq = ++listSeqRef.current;
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.listUsers({
        page,
        pageSize: 15,
        q: debouncedSearch || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
      });
      if (seq !== listSeqRef.current) return;
      setUsers(Array.isArray(data?.items) ? data.items : []);
      if (data?.pagination) setPagination(data.pagination);
    } catch (err) {
      if (seq !== listSeqRef.current) return;
      setError(getApiErrorMessage(err));
    } finally {
      if (seq === listSeqRef.current) {
        setLoading(false);
      }
    }
  }, [page, debouncedSearch, roleFilter, statusFilter]);

  useEffect(() => {
    let current = true;
    adminApi
      .listRoles()
      .then((list) => {
        if (current) setRoles(Array.isArray(list) ? list : []);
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
    const seq = ++listSeqRef.current;

    adminApi
      .listUsers({
        page,
        pageSize: 15,
        q: debouncedSearch || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
      })
      .then((data) => {
        if (!current || seq !== listSeqRef.current) return;
        setUsers(Array.isArray(data?.items) ? data.items : []);
        if (data?.pagination) setPagination(data.pagination);
      })
      .catch((err) => {
        if (!current || seq !== listSeqRef.current) return;
        setError(getApiErrorMessage(err));
      })
      .finally(() => {
        if (current && seq === listSeqRef.current) {
          setLoading(false);
        }
      });

    return () => {
      current = false;
      listSeqRef.current += 1;
    };
  }, [page, debouncedSearch, roleFilter, statusFilter]);

  const hasFilters = Boolean(search.trim() || roleFilter || statusFilter);

  const openDetail = async (userId) => {
    const seq = ++detailSeqRef.current;
    setDetailLoading(true);
    setIssuedLink(null);
    setCopiedLink(false);
    setError('');
    try {
      const detail = await adminApi.getUserDetail(userId);
      if (seq === detailSeqRef.current) {
        setDetailData(detail);
      }
    } catch (err) {
      if (seq === detailSeqRef.current) {
        setError(getApiErrorMessage(err));
      }
    } finally {
      if (seq === detailSeqRef.current) {
        setDetailLoading(false);
      }
    }
  };

  const submitCreateUser = async (values) => {
    setFormServerError('');
    try {
      const created = await adminApi.createUser({
        fullName: values.fullName,
        email: values.email,
        universityId: values.universityId || null,
        phoneNumber: values.phoneNumber || null,
        department: values.department || null,
        status: values.status,
        roleCodes: values.roleCodes,
      });
      setCreateOpen(false);
      createForm.reset();
      setCopiedField('');
      setCreatedCredentials(created);
      setBanner(`User account created for ${values.email}.`);
      await loadUsers();
    } catch (err) {
      setFormServerError(getApiErrorMessage(err));
    }
  };

  const handleCreateSubmit = (event) =>
    createForm.handleSubmit(submitCreateUser)(event);

  const copyCredential = async (label, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
    } catch {
      setCopiedField('');
    }
  };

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

  const submitEditUser = async (values) => {
    if (!editingUser) return;
    setFormServerError('');
    try {
      // Official identity fields (full name, university email) are read-only:
      // only the account holder may change their own email (System Admin).
      await adminApi.updateUser(editingUser.id, {
        universityId: values.universityId || null,
        phoneNumber: values.phoneNumber || null,
        department: values.department || null,
      });
      setEditingUser(null);
      setBanner(`Updated profile for ${editingUser.fullName}.`);
      await loadUsers();
    } catch (err) {
      setFormServerError(getApiErrorMessage(err));
    }
  };

  const handleEditSubmit = (event) => editForm.handleSubmit(submitEditUser)(event);

  const openRolesModal = (u) => {
    setRolesError('');
    setRolesUser(u);
    setSelectedRoleCodes(u.roles.map((r) => r.code));
  };

  const toggleSelectedRole = (code) => {
    setSelectedRoleCodes((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    );
  };

  const handleSaveRoles = async () => {
    if (!rolesUser) return;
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
    } catch (err) {
      setRolesError(getApiErrorMessage(err));
    } finally {
      setRolesSaving(false);
    }
  };

  const handleConfirmStatus = async () => {
    if (!statusTarget) return;
    setStatusSaving(true);
    setError('');
    try {
      await adminApi.updateUserStatus(statusTarget.user.id, statusTarget.nextStatus);
      setBanner(
        `Changed status for ${statusTarget.user.fullName} to ${statusTarget.nextStatus}.`,
      );
      setStatusTarget(null);
      await loadUsers();
    } catch (err) {
      setError(getApiErrorMessage(err));
      setStatusTarget(null);
    } finally {
      setStatusSaving(false);
    }
  };

  const handleIssueResetLink = async (userId) => {
    setError('');
    setIssuingLink(true);
    try {
      const issued = await adminApi.createResetLink(userId);
      setIssuedLink(issued);
      setCopiedLink(false);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIssuingLink(false);
    }
  };

  const handleCopyLink = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
    } catch {
      setCopiedLink(false);
    }
  };

  const controlClass =
    'h-10 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-3 text-sm text-[#10233F] outline-none transition focus:border-[#0b533b] focus:bg-white focus:ring-2 focus:ring-[#0b533b]/15';

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        description="Manage campus accounts, role assignments, account status, and admin-assisted password resets."
        actions={
          <button
            type="button"
            onClick={() => {
              setFormServerError('');
              createForm.reset({
                fullName: '',
                email: '',
                universityId: '',
                phoneNumber: '',
                department: '',
                status: 'ACTIVE',
                roleCodes: ['STUDENT'],
              });
              setCreateOpen(true);
            }}
            className="btn-press inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#EAB308] px-4 py-2.5 text-sm font-bold text-[#10233F] shadow-sm transition hover:bg-[#F0C22A] active:bg-[#CA8A04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#043F30]"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Create User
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

      {/* Search & Filters */}
      <section aria-label="User filters" className="surface-card p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_200px_180px_auto]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7f92a3]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setLoading(true);
                setError('');
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name, email, university ID, or departmentâ€¦"
              aria-label="Search users"
              className={`${controlClass} pl-10 pr-3`}
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => {
              setLoading(true);
              setError('');
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by role"
            className={controlClass}
          >
            <option value="">All roles</option>
            {roles.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setLoading(true);
              setError('');
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
            className={controlClass}
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="SUSPENDED">Suspended</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setError('');
                setSearch('');
                setDebouncedSearch('');
                setRoleFilter('');
                setStatusFilter('');
                setPage(1);
              }}
              className="btn-press inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[#0b533b] transition hover:bg-[#edf6f1]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>
      </section>

      {/* Users Table */}
      {loading && users.length === 0 ? (
        <LoadingState label="Loading user directoryâ€¦" />
      ) : users.length === 0 ? (
        <div className="inu-notif-enter">
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="No matching users found"
            description="Try clearing your search or role/status filters, or create a new user account."
          />
        </div>
      ) : (
        <section className="surface-card inu-notif-enter overflow-hidden">
          {loading && <div className="inu-skeleton h-1 w-full" aria-hidden="true" />}
          <div
            className={`overflow-x-auto transition-opacity duration-150 ${
              loading ? 'opacity-70' : 'opacity-100'
            }`}
          >
            <table className="table-shell min-w-[860px]">
              <thead>
                <tr>
                  <th className="px-5 py-3.5">ID / Department</th>
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-5 py-3.5">Assigned Roles</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Last Login</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((item) => {
                  const isSelf = item.id === currentAdmin?.id;
                  const isActive = item.status === 'ACTIVE';
                  return (
                    <tr key={item.id}>
                      <td className="px-5 py-3.5 text-xs">
                        <p className="font-mono text-sm font-semibold whitespace-nowrap text-[#0f233a]">
                          {item.universityId || 'University ID unavailable'}
                        </p>
                        <p className="mt-0.5 text-[#5d7080]">
                          {item.department || 'Not assigned'}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e6f3ec] text-xs font-bold text-[#0b533b]">
                            {getInitials(item.fullName)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#0f233a]">
                              {item.fullName}{' '}
                              {isSelf && (
                                <span className="ml-1 rounded-md bg-[#eef6f1] px-1.5 py-0.5 text-[10px] font-bold text-[#0b533b]">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="truncate text-xs text-[#5d7080]">{item.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          {item.roles?.map((r) => (
                            <span
                              key={r.code}
                              className="rounded-md border border-[#d7e6de] bg-[#f1f8f4] px-2 py-0.5 text-[11px] font-semibold text-[#0b533b]"
                            >
                              {r.name}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge value={item.status} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-[#5d7080] tabular-nums">
                        {item.lastLoginAt ? formatDateTime(item.lastLoginAt) : 'Never logged in'}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void openDetail(item.id)}
                            title="View details & password reset"
                            aria-label={`Inspect ${item.fullName}`}
                            className="btn-press rounded-lg border border-[#dce8e1] bg-white p-1.5 text-[#0f233a] transition hover:border-[#0b533b]/40 hover:bg-[#edf6f1]"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            title="Edit user"
                            aria-label={`Edit ${item.fullName}`}
                            className="btn-press rounded-lg border border-[#dce8e1] bg-white p-1.5 text-[#0f233a] transition hover:border-[#0b533b]/40 hover:bg-[#edf6f1]"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openRolesModal(item)}
                            title="Manage roles"
                            aria-label={`Manage roles for ${item.fullName}`}
                            className="btn-press rounded-lg border border-[#dce8e1] bg-white p-1.5 text-[#0b533b] transition hover:bg-emerald-50"
                          >
                            <Shield className="h-4 w-4" aria-hidden="true" />
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() =>
                                setStatusTarget({
                                  user: item,
                                  nextStatus: isActive ? 'INACTIVE' : 'ACTIVE',
                                })
                              }
                              title={isActive ? 'Deactivate user' : 'Activate user'}
                              aria-label={`${isActive ? 'Deactivate' : 'Activate'} ${
                                item.fullName
                              }`}
                              className={`btn-press rounded-lg border bg-white p-1.5 transition ${
                                isActive
                                  ? 'border-red-200 text-red-700 hover:bg-red-50'
                                  : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                              }`}
                            >
                              {isActive ? (
                                <UserX className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <UserCheck className="h-4 w-4" aria-hidden="true" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PaginationControls
            pagination={pagination}
            onPageChange={(nextPage) => {
              setLoading(true);
              setError('');
              setPage(nextPage);
            }}
          />
        </section>
      )}

      {/* Create User Modal */}
      <Modal
        open={createOpen}
        title="Create User Account"
        subtitle="Provision a new campus account with initial password and role assignments."
        onClose={() => setCreateOpen(false)}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="create-fullname" className="field-label mb-1.5 block text-xs">
                Full Name *
              </label>
              <input
                id="create-fullname"
                {...createForm.register('fullName')}
                placeholder="Abebe Kebede"
                className={controlClass}
              />
              {createForm.formState.errors.fullName && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {createForm.formState.errors.fullName.message}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="create-email" className="field-label mb-1.5 block text-xs">
                University Email *
              </label>
              <input
                id="create-email"
                type="email"
                {...createForm.register('email')}
                placeholder="name@inu.edu.et"
                className={controlClass}
              />
              {createForm.formState.errors.email && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {createForm.formState.errors.email.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="create-status" className="field-label mb-1.5 block text-xs">
                Account Status
              </label>
              <select
                id="create-status"
                {...createForm.register('status')}
                className={controlClass}
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="create-uni-id" className="field-label mb-1.5 block text-xs">
                University ID
              </label>
              <input
                id="create-uni-id"
                {...createForm.register('universityId')}
                placeholder="INU-0001"
                className={controlClass}
              />
            </div>
            <div>
              <label htmlFor="create-phone" className="field-label mb-1.5 block text-xs">
                Phone Number
              </label>
              <input
                id="create-phone"
                {...createForm.register('phoneNumber')}
                placeholder="+251..."
                className={controlClass}
              />
            </div>
            <div>
              <label htmlFor="create-dept" className="field-label mb-1.5 block text-xs">
                Department
              </label>
              <input
                id="create-dept"
                {...createForm.register('department')}
                placeholder="ICT / Academic"
                className={controlClass}
              />
            </div>
          </div>

          <div>
            <span className="field-label mb-2 block text-xs">Assigned Roles *</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {roles.map((r) => {
                const selected = (watchedCreateRoleCodes ?? []).includes(r.code);
                return (
                  <label
                    key={r.code}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                      selected
                        ? 'border-[#0b533b] bg-[#eef6f1] text-[#0b533b]'
                        : 'border-[#dce8e1] bg-white text-[#3e5263] hover:bg-[#f8fbf9]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => {
                        const current = createForm.getValues('roleCodes');
                        const next = current.includes(r.code)
                          ? current.filter((c) => c !== r.code)
                          : [...current, r.code];
                        createForm.setValue('roleCodes', next, { shouldValidate: true });
                      }}
                      className="accent-[#0b533b]"
                    />
                    <span>{r.name}</span>
                  </label>
                );
              })}
            </div>
            {createForm.formState.errors.roleCodes && (
              <p className="mt-1 text-xs font-medium text-red-600">
                {createForm.formState.errors.roleCodes.message}
              </p>
            )}
          </div>

          {formServerError && <ErrorAlert message={formServerError} />}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="btn-press rounded-xl border border-[#d6e0e6] bg-white px-4 py-2 text-sm font-semibold text-[#0f233a] transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createForm.formState.isSubmitting}
              className="btn-press inline-flex items-center gap-2 rounded-xl bg-[#0b533b] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#08422f] disabled:opacity-60"
            >
              {createForm.formState.isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )}
              {createForm.formState.isSubmitting ? 'Creatingâ€¦' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        open={Boolean(editingUser)}
        title="Edit User Profile"
        subtitle={editingUser?.email}
        onClose={() => setEditingUser(null)}
      >
        <form onSubmit={handleEditSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="edit-fullname" className="field-label mb-1.5 block text-xs">
              Full Name
            </label>
            <input
              id="edit-fullname"
              readOnly
              {...editForm.register('fullName')}
              className={`${controlClass} bg-slate-50 text-slate-500`}
            />
          </div>

          <div>
            <label htmlFor="edit-email" className="field-label mb-1.5 block text-xs">
              University Email
            </label>
            <input
              id="edit-email"
              type="email"
              readOnly
              {...editForm.register('email')}
              className={`${controlClass} bg-slate-50 text-slate-500`}
            />
            <p className="mt-1 text-xs text-[#5d7080]">
              Official identity fields cannot be changed by an administrator.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-uni-id" className="field-label mb-1.5 block text-xs">
                University ID
              </label>
              <input
                id="edit-uni-id"
                {...editForm.register('universityId')}
                className={controlClass}
              />
            </div>
            <div>
              <label htmlFor="edit-phone" className="field-label mb-1.5 block text-xs">
                Phone Number
              </label>
              <input
                id="edit-phone"
                {...editForm.register('phoneNumber')}
                className={controlClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-dept" className="field-label mb-1.5 block text-xs">
              Department
            </label>
            <input
              id="edit-dept"
              {...editForm.register('department')}
              className={controlClass}
            />
          </div>

          {formServerError && <ErrorAlert message={formServerError} />}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              className="btn-press rounded-xl border border-[#d6e0e6] bg-white px-4 py-2 text-sm font-semibold text-[#0f233a] transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={editForm.formState.isSubmitting}
              className="btn-press inline-flex items-center gap-2 rounded-xl bg-[#0b533b] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#08422f] disabled:opacity-60"
            >
              {editForm.formState.isSubmitting && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {editForm.formState.isSubmitting ? 'Savingâ€¦' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Manage Roles Modal */}
      <Modal
        open={Boolean(rolesUser)}
        title="Manage Role Assignments"
        subtitle={rolesUser ? `${rolesUser.fullName} (${rolesUser.email})` : undefined}
        onClose={() => setRolesUser(null)}
      >
        <div className="space-y-4">
          <p className="text-xs leading-5 text-[#4f6272]">
            Select the roles authorized for this account. Changes are recorded in the system
            audit log.
          </p>
          <div className="space-y-2">
            {roles.map((role) => {
              const checked = selectedRoleCodes.includes(role.code);
              const lockSelfAdmin =
                rolesUser?.id === currentAdmin?.id && role.code === 'SYSTEM_ADMIN';
              return (
                <label
                  key={role.code}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition ${
                    checked ? 'border-[#0b533b] bg-[#eef6f1]' : 'border-[#dce8e1] bg-white'
                  } ${lockSelfAdmin ? 'opacity-75' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={lockSelfAdmin}
                    onChange={() => toggleSelectedRole(role.code)}
                    className="mt-1 accent-[#0b533b]"
                  />
                  <div>
                    <p className="font-semibold text-[#0f233a]">{role.name}</p>
                    {role.description && (
                      <p className="text-xs text-[#5d7080]">{role.description}</p>
                    )}
                    {lockSelfAdmin && (
                      <p className="mt-1 text-[11px] font-medium text-[#0b533b]">
                        Your active System Administrator role cannot be self-removed.
                      </p>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
          {rolesError && <ErrorAlert message={rolesError} />}
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setRolesUser(null)}
              className="btn-press rounded-xl border border-[#d6e0e6] bg-white px-4 py-2 text-sm font-semibold text-[#0f233a]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={rolesSaving}
              onClick={() => void handleSaveRoles()}
              className="btn-press inline-flex items-center gap-2 rounded-xl bg-[#0b533b] px-4 py-2 text-sm font-bold text-white hover:bg-[#08422f] disabled:opacity-60"
            >
              {rolesSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {rolesSaving ? 'Updatingâ€¦' : 'Save Roles'}
            </button>
          </div>
        </div>
      </Modal>

      {/* User Detail + Admin-Assisted Password Reset Modal */}
      <Modal
        open={Boolean(detailData) || detailLoading}
        title="User Account Details"
        subtitle={detailData?.user?.email}
        onClose={() => {
          detailSeqRef.current += 1;
          setDetailLoading(false);
          setDetailData(null);
          setIssuedLink(null);
        }}
        maxWidth="max-w-2xl"
      >
        {detailLoading && !detailData ? (
          <LoadingState label="Loading account detailsâ€¦" />
        ) : detailData ? (
          <div className="inu-notif-enter space-y-6">
            <div className="grid gap-4 rounded-xl border border-[#e5eeea] bg-[#f8fbf9] p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-[#5d7080]">Full Name</p>
                <p className="font-semibold text-[#0f233a]">{detailData.user.fullName}</p>
              </div>
              <div>
                <p className="text-xs text-[#5d7080]">Status</p>
                <div className="mt-0.5">
                  <StatusBadge value={detailData.user.status} />
                </div>
              </div>
              <div>
                <p className="text-xs text-[#5d7080]">University ID</p>
                <p className="font-medium text-[#0f233a] tabular-nums">
                  {detailData.user.universityId || 'â€”'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5d7080]">Department</p>
                <p className="font-medium text-[#0f233a]">
                  {detailData.user.department || 'â€”'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5d7080]">Phone</p>
                <p className="font-medium text-[#0f233a] tabular-nums">
                  {detailData.user.phoneNumber || 'â€”'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5d7080]">Last Login</p>
                <p className="font-medium text-[#0f233a] tabular-nums">
                  {formatDateTime(detailData.user.lastLoginAt)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5d7080]">First Login</p>
                <p className={`font-medium ${detailData.user.mustChangePassword ? 'text-amber-700' : 'text-[#0f233a]'}`}>
                  {detailData.user.mustChangePassword ? 'Password change pending' : 'Completed'}
                </p>
              </div>
            </div>

            {/* Administrator-issued password reset link */}
            <div className="rounded-xl border border-[#d6e9dd] bg-[#f4faf6] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[#0b533b]" aria-hidden="true" />
                  <h4 className="text-sm font-bold text-[#0f233a]">
                    Password Reset Link
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => void handleIssueResetLink(detailData.user.id)}
                  disabled={issuingLink || detailData.user.status !== 'ACTIVE'}
                  className="btn-press rounded-xl bg-[#0b533b] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#08422f] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {issuingLink ? 'Generatingâ€¦' : 'Generate Reset Link'}
                </button>
              </div>

              <p className="mt-2 text-xs leading-5 text-[#5d7080]">
                Verify the account owner's identity first. The link is shown once and
                expires after 20 minutes; earlier links stop working when a new one is
                generated.
              </p>

              {detailData.user.status !== 'ACTIVE' && (
                <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Reset links can only be issued for active accounts.
                </p>
              )}

              {issuedLink && (
                <div className="mt-3 space-y-2 rounded-lg border border-[#0b533b]/25 bg-white px-3 py-2.5 text-xs">
                  <p className="break-all font-mono text-[#0b533b]">{issuedLink.resetUrl}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[#5d7080] tabular-nums">
                      Expires: {formatDateTime(issuedLink.expiresAt)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyLink(issuedLink.resetUrl)}
                      className="inline-flex items-center gap-1 font-semibold text-[#0b533b] hover:underline"
                    >
                      {copiedLink ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {copiedLink ? 'Copied' : 'Copy Link'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(createdCredentials)}
        title="Account Created"
        subtitle={createdCredentials?.user?.email}
        onClose={() => {
          setCreatedCredentials(null);
          setCopiedField('');
        }}
        maxWidth="max-w-lg"
      >
        {createdCredentials && (
          <div className="space-y-4 text-sm">
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-5 text-amber-900">
              Share these credentials securely with the account owner. The temporary
              password is shown <strong>once</strong> and must be replaced at first login.
            </p>

            {[
              ['University ID', createdCredentials.user?.universityId],
              ['University Email', createdCredentials.user?.email],
              ['Temporary Password', createdCredentials.temporaryPassword],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-[#e5eeea] px-3.5 py-2.5">
                <p className="text-[11px] font-bold tracking-wider text-[#5d7080] uppercase">
                  {label}
                </p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="truncate font-mono text-sm text-[#0f233a]">{value || 'â€”'}</p>
                  {value && (
                    <button
                      type="button"
                      onClick={() => void copyCredential(label, value)}
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#0b533b] hover:underline"
                    >
                      {copiedField === label ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {copiedField === label ? 'Copied' : 'Copy'}
                    </button>
                  )}
                </div>
              </div>
            ))}

            <p className="text-xs leading-5 text-[#5d7080]">
              The owner signs in with their university email and can change this
              password from Settings at any time.
            </p>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setCreatedCredentials(null);
                  setCopiedField('');
                }}
                className="rounded-xl bg-[#0b533b] px-4 py-2 text-sm font-bold text-white hover:bg-[#08422f]"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        title={
          statusTarget?.nextStatus === 'ACTIVE' ? 'Activate User Account' : 'Deactivate User Account'
        }
        description={
          statusTarget
            ? `Change account status for ${statusTarget.user.fullName} to ${statusTarget.nextStatus}?`
            : ''
        }
        confirmLabel={statusTarget?.nextStatus === 'ACTIVE' ? 'Activate' : 'Deactivate'}
        variant={statusTarget?.nextStatus === 'ACTIVE' ? 'primary' : 'danger'}
        loading={statusSaving}
        onConfirm={() => void handleConfirmStatus()}
        onCancel={() => setStatusTarget(null)}
      />
    </div>
  );
}