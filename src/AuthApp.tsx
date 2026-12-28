import { useCallback, useEffect, useState, type FormEvent } from 'react';
import App from './App';
import type { AutomationRule, AutomationRun } from './components/automation/AutomationCenter';
import type { Account, AccountActivity, OperationalException, Task, TaskStatus } from './types';
import './AuthApp.css';
import { confirmSingleUpdatedRow } from './lib/mutationResponse.js';
import { loadSession, saveSession, type Session } from './lib/sessionStorage.js';
import { createSessionRefresher } from './lib/sessionRefresh.js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

type Workspace = { id: string; name: string; role: string };
type ApiError = { message?: string; msg?: string; error_description?: string };

function getError(payload: unknown, fallback: string) {
  if (payload && typeof payload === 'object') {
    const error = payload as ApiError;
    return error.message || error.msg || error.error_description || fallback;
  }
  return fallback;
}

async function authRequest(path: string, body: unknown): Promise<Session> {
  const response = await fetch(supabaseUrl + '/auth/v1/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: publishableKey! },
    body: JSON.stringify(body),
  });
  const payload: unknown = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(getError(payload, 'Authentication request failed.'));
  return payload as Session;
}

const refreshSupabaseSession = createSessionRefresher({
  refreshToken: (refreshToken: string) =>
    authRequest('token?grant_type=refresh_token', { refresh_token: refreshToken }),
});

async function request<T>(session: Session, path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('apikey', publishableKey!);
  headers.set('Authorization', 'Bearer ' + session.access_token);
  if (options.body) headers.set('Content-Type', 'application/json');
  const response = await fetch(supabaseUrl + '/rest/v1/' + path, { ...options, headers });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(getError(payload, 'Database request failed (' + response.status + ').'));
  return payload as T;
}

function toAccount(row: Record<string, unknown>): Account {
  return {
    id: String(row.id), name: String(row.name), industry: String(row.industry ?? 'Other'),
    owner: String(row.owner ?? 'Unassigned'), health: row.health as Account['health'],
    updatedAt: String(row.updated_at),
  };
}

function toAccountActivity(row: Record<string, unknown>): AccountActivity {
  return {
    id: String(row.id),
    entityType: row.entity_type as AccountActivity['entityType'],
    entityId: String(row.entity_id),
    entityName: String(row.entity_name),
    action: row.action as AccountActivity['action'],
    actorId: row.actor_id ? String(row.actor_id) : undefined,
    changedFields: row.changed_fields && typeof row.changed_fields === 'object'
      ? row.changed_fields as Record<string, unknown>
      : {},
    createdAt: String(row.created_at),
  };
}

function toTask(row: Record<string, unknown>): Task {
  return {
    id: String(row.id), title: String(row.title), description: String(row.description ?? ''),
    status: row.status as Task['status'], priority: row.priority as Task['priority'],
    owner: String(row.owner), dueDate: String(row.due_date), accountId: row.account_id ? String(row.account_id) : undefined,
    createdAt: String(row.created_at),
  };
}
function toException(row: Record<string, unknown>): OperationalException {
  return {
    id: String(row.id), title: String(row.title), description: String(row.description ?? ''),
    severity: row.severity as OperationalException['severity'], status: row.status as OperationalException['status'],
    owner: String(row.owner), createdAt: String(row.created_at), dueDate: row.due_date ? String(row.due_date) : undefined,
    accountId: row.account_id ? String(row.account_id) : undefined, taskId: row.task_id ? String(row.task_id) : undefined,
    resolutionNote: row.resolution_note ? String(row.resolution_note) : undefined,
    resolvedAt: row.resolved_at ? String(row.resolved_at) : undefined,
    resolvedBy: row.resolved_by ? String(row.resolved_by) : undefined,
  };
}

export default function AuthApp() {
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignup, setIsSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountsError, setAccountsError] = useState('');
  const [accountActivity, setAccountActivity] = useState<AccountActivity[]>([]);
  const [accountActivityError, setAccountActivityError] = useState('');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [exceptions, setExceptions] = useState<OperationalException[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [automationRules, setAutomationRules] = useState<AutomationRule[]>([]);
  const [automationRuns, setAutomationRuns] = useState<AutomationRun[]>([]);
  const [automationLoading, setAutomationLoading] = useState(false);
  const [automationError, setAutomationError] = useState('');

  const signOut = useCallback(async () => {
    if (session && supabaseUrl && publishableKey) {
      try {
        await fetch(supabaseUrl + '/auth/v1/logout', { method: 'POST', headers: { apikey: publishableKey, Authorization: 'Bearer ' + session.access_token } });
      } catch { /* Clear local session even if the network is unavailable. */ }
    }
    saveSession(null); setSession(null); setWorkspace(null); setWorkspaces([]); setAccounts([]); setAccountsError(''); setAccountActivity([]); setAccountActivityError(''); setTasks([]); setExceptions([]);
  }, [session]);

  const refreshSession = useCallback(async (current: Session) => {
    const refreshed = await refreshSupabaseSession(current);
    if (refreshed !== current) {
      // Do not restore a session if the user signed out while refresh was pending.
      const stored = loadSession();
      if (stored?.refresh_token === current.refresh_token) {
        saveSession(refreshed);
        setSession(existing =>
          existing?.refresh_token === current.refresh_token ? refreshed : existing,
        );
      }
    }
    return refreshed;
  }, []);

  useEffect(() => {
    if (!session || !supabaseUrl || !publishableKey) return;
    let cancelled = false;
    setLoadingWorkspace(true); setError(''); setAccountsError('');
    void (async () => {
      const active = await refreshSession(session);
      const memberships = await request<Array<{ workspace_id: string; role: string }>>(active,
        'workspace_members?select=workspace_id,role&user_id=eq.' + encodeURIComponent(active.user.id) + '&order=created_at.asc');
      if (!memberships.length) throw new Error('This account is not assigned to a workspace yet. Ask a workspace owner to add your membership.');
      const rows = await request<Array<{ id: string; name: string }>>(active, 'workspaces?select=id,name&order=name.asc');
      const roleByWorkspace = new Map(memberships.map(item => [item.workspace_id, item.role]));
      const available = rows.filter(row => roleByWorkspace.has(row.id)).map(row => ({ ...row, role: roleByWorkspace.get(row.id)! }));
      if (!available.length) throw new Error('No accessible workspace was found for this account.');
      const selected = available[0];
      if (cancelled) return;
      setWorkspaces(available);
      const results = await Promise.all([
        request<Record<string, unknown>[]>(active, 'tasks?select=*&workspace_id=eq.' + encodeURIComponent(selected.id) + '&order=due_date.asc'),
        request<Record<string, unknown>[]>(active, 'operational_exceptions?select=*&workspace_id=eq.' + encodeURIComponent(selected.id) + '&order=created_at.desc'),
      ]);
      let accountRows: Record<string, unknown>[] = [];
      let accountLoadError = '';
      try {
        accountRows = await request<Record<string, unknown>[]>(active, 'accounts?select=id,name,industry,owner,health,updated_at&workspace_id=eq.' + encodeURIComponent(selected.id) + '&order=name.asc');
      } catch (cause) {
        accountLoadError = cause instanceof Error ? cause.message : 'Could not load workspace accounts.';
      }
      let activityRows: Record<string, unknown>[] = [];
      let activityLoadError = '';
      try {
        activityRows = await request<Record<string, unknown>[]>(active, 'operational_activity?select=id,entity_type,entity_id,entity_name,action,actor_id,changed_fields,created_at&workspace_id=eq.' + encodeURIComponent(selected.id) + '&created_at=gte.' + encodeURIComponent(new Date(Date.now() - 60 * 86_400_000).toISOString()) + '&order=created_at.desc&limit=500');
      } catch {
        activityLoadError = 'Operational activity is unavailable until the unified activity migration is applied to this environment.';
      }
      if (cancelled) return;
      setWorkspace(selected); setTasks(results[0].map(toTask)); setExceptions(results[1].map(toException));
      setAccounts(accountRows.map(toAccount)); setAccountsError(accountLoadError);
      setAccountActivity(activityRows.map(toAccountActivity)); setAccountActivityError(activityLoadError);
    })().catch((cause: unknown) => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : 'Could not load your shared workspace.');
    }).finally(() => { if (!cancelled) setLoadingWorkspace(false); });
    return () => { cancelled = true; };
  }, [session, refreshSession]);

  const selectWorkspace = useCallback(async (workspaceId: string) => {
    if (!session) return;
    const selected = workspaces.find(item => item.id === workspaceId);
    if (!selected || selected.id === workspace?.id) return;
    setLoadingWorkspace(true); setError(''); setAccountsError('');
    try {
      const active = await refreshSession(session);
      const results = await Promise.all([
        request<Record<string, unknown>[]>(active, 'tasks?select=*&workspace_id=eq.' + encodeURIComponent(selected.id) + '&order=due_date.asc'),
        request<Record<string, unknown>[]>(active, 'operational_exceptions?select=*&workspace_id=eq.' + encodeURIComponent(selected.id) + '&order=created_at.desc'),
      ]);
      let accountRows: Record<string, unknown>[] = [];
      let accountLoadError = '';
      try {
        accountRows = await request<Record<string, unknown>[]>(active, 'accounts?select=id,name,industry,owner,health,updated_at&workspace_id=eq.' + encodeURIComponent(selected.id) + '&order=name.asc');
      } catch (cause) {
        accountLoadError = cause instanceof Error ? cause.message : 'Could not load workspace accounts.';
      }
      let activityRows: Record<string, unknown>[] = [];
      let activityLoadError = '';
      try {
        activityRows = await request<Record<string, unknown>[]>(active, 'operational_activity?select=id,entity_type,entity_id,entity_name,action,actor_id,changed_fields,created_at&workspace_id=eq.' + encodeURIComponent(selected.id) + '&order=created_at.desc&limit=8');
      } catch {
        activityLoadError = 'Operational activity is unavailable until the unified activity migration is applied to this environment.';
      }
      setTasks(results[0].map(toTask)); setExceptions(results[1].map(toException));
      setAccounts(accountRows.map(toAccount)); setAccountsError(accountLoadError);
      setAccountActivity(activityRows.map(toAccountActivity)); setAccountActivityError(activityLoadError); setWorkspace(selected);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not switch workspaces.');
    } finally { setLoadingWorkspace(false); }
  }, [session, workspaces, workspace, refreshSession]);


  const loadAutomations = useCallback(async () => {
    if (!session || !workspace) return;
    setAutomationLoading(true); setAutomationError('');
    try {
      const active = await refreshSession(session);
      const [ruleRows, runRows] = await Promise.all([
        request<AutomationRule[]>(active, 'automation_rules?select=id,name,description,trigger_type,conditions,actions,enabled,created_at,updated_at&workspace_id=eq.' + encodeURIComponent(workspace.id) + '&order=created_at.desc'),
        request<AutomationRun[]>(active, 'automation_runs?select=id,rule_id,status,attempt_count,error_message,result,created_at,finished_at&workspace_id=eq.' + encodeURIComponent(workspace.id) + '&order=created_at.desc&limit=30'),
      ]);
      setAutomationRules(ruleRows); setAutomationRuns(runRows);
    } catch (cause) {
      setAutomationError(cause instanceof Error ? cause.message : 'Automation data could not be loaded. Apply the automation migrations before using this area.');
      setAutomationRules([]); setAutomationRuns([]);
    } finally { setAutomationLoading(false); }
  }, [session, workspace, refreshSession]);

  const refreshAccountActivity = useCallback(async () => {
    if (!session || !workspace) return;
    try {
      const active = await refreshSession(session);
      const rows = await request<Record<string, unknown>[]>(active,
        'operational_activity?select=id,entity_type,entity_id,entity_name,action,actor_id,changed_fields,created_at&workspace_id=eq.' + encodeURIComponent(workspace.id) + '&created_at=gte.' + encodeURIComponent(new Date(Date.now() - 60 * 86_400_000).toISOString()) + '&order=created_at.desc&limit=500');
      setAccountActivity(rows.map(toAccountActivity));
      setAccountActivityError('');
    } catch {
      setAccountActivityError('Operational activity could not be refreshed.');
    }
  }, [session, workspace, refreshSession]);

  useEffect(() => { void loadAutomations(); }, [loadAutomations]);

  const saveAutomation = useCallback(async (input: Omit<AutomationRule, 'id' | 'created_at' | 'updated_at'>, id?: string) => {
    if (!session || !workspace || workspace.role !== 'owner' && workspace.role !== 'admin') throw new Error('Only workspace owners and admins can manage automation rules.');
    const active = await refreshSession(session);
    const path = id
      ? 'automation_rules?workspace_id=eq.' + encodeURIComponent(workspace.id) + '&id=eq.' + encodeURIComponent(id) + '&select=id,name,description,trigger_type,conditions,actions,enabled,created_at,updated_at'
      : 'automation_rules?select=id,name,description,trigger_type,conditions,actions,enabled,created_at,updated_at';
    const rows = await request<AutomationRule[]>(active, path, {
      method: id ? 'PATCH' : 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(id ? input : { ...input, workspace_id: workspace.id, created_by: active.user.id }),
    });
    if (rows.length !== 1) throw new Error('The automation rule was not saved. Refresh and try again.');
    setAutomationRules(current => id ? current.map(rule => rule.id === id ? rows[0] : rule) : [rows[0], ...current]);
  }, [session, workspace, refreshSession]);

  const deleteAutomation = useCallback(async (id: string) => {
    if (!session || !workspace || workspace.role !== 'owner' && workspace.role !== 'admin') throw new Error('Only workspace owners and admins can delete automation rules.');
    const active = await refreshSession(session);
    const rows = await request<Array<{ id: string }>>(active,
      'automation_rules?workspace_id=eq.' + encodeURIComponent(workspace.id) + '&id=eq.' + encodeURIComponent(id) + '&select=id',
      { method: 'DELETE', headers: { Prefer: 'return=representation' } });
    if (rows.length !== 1) throw new Error('The automation rule was not deleted. It may have changed or already been removed.');
    setAutomationRules(current => current.filter(rule => rule.id !== id));
  }, [session, workspace, refreshSession]);

  const createAccount = useCallback(async (input: Omit<Account, 'id' | 'updatedAt'>) => {
    if (!session || !workspace || workspace.role === 'viewer') throw new Error('Your workspace role is read-only.');
    const active = await refreshSession(session);
    const rows = await request<Record<string, unknown>[]>(active,
      'accounts?select=id,name,industry,owner,health,updated_at',
      { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ ...input, workspace_id: workspace.id }) });
    if (rows.length !== 1) throw new Error('The account was not saved. Please refresh and try again.');
    setAccounts(current => [...current, toAccount(rows[0])].sort((x, y) => x.name.localeCompare(y.name)));
    await refreshAccountActivity();
  }, [session, workspace, refreshSession, refreshAccountActivity]);

  const updateAccount = useCallback(async (accountId: string, input: Omit<Account, 'id' | 'updatedAt'>) => {
    if (!session || !workspace || workspace.role === 'viewer') throw new Error('Your workspace role is read-only.');
    const active = await refreshSession(session);
    const rows = await request<Record<string, unknown>[]>(active,
      'accounts?workspace_id=eq.' + encodeURIComponent(workspace.id) + '&id=eq.' + encodeURIComponent(accountId) + '&select=id,name,industry,owner,health,updated_at',
      { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(input) });
    if (rows.length !== 1) throw new Error('The account could not be updated. It may have changed or been removed.');
    const updated = toAccount(rows[0]);
    setAccounts(current => current.map(item => item.id === accountId ? updated : item).sort((x, y) => x.name.localeCompare(y.name)));
    await refreshAccountActivity();
  }, [session, workspace, refreshSession, refreshAccountActivity]);

  const deleteAccount = useCallback(async (accountId: string) => {
    if (!session || !workspace || workspace.role !== 'owner' && workspace.role !== 'admin') throw new Error('Only workspace owners and admins can delete accounts.');
    const active = await refreshSession(session);
    const rows = await request<Array<{ id: string }>>(active,
      'accounts?workspace_id=eq.' + encodeURIComponent(workspace.id) + '&id=eq.' + encodeURIComponent(accountId) + '&select=id',
      { method: 'DELETE', headers: { Prefer: 'return=representation' } });
    if (rows.length !== 1) throw new Error('The account was not deleted. It may have changed or already been removed.');
    setAccounts(current => current.filter(item => item.id !== accountId));
    await refreshAccountActivity();
  }, [session, workspace, refreshSession, refreshAccountActivity]);

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const payload = await authRequest(isSignup ? 'signup' : 'token?grant_type=password', { email: email.trim(), password });
      if (!payload.access_token) {
        setNotice('Account created. Check your email to confirm it, then sign in here.'); setIsSignup(false);
      } else {
        payload.expires_at = Math.floor(Date.now() / 1000) + (payload.expires_in ?? 3600);
        if (!saveSession(payload)) throw new Error('Sign-in succeeded, but browser storage is unavailable. Enable site storage and try again.');
        setSession(payload);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not authenticate.');
    } finally { setBusy(false); }
  }

  const updateTask = useCallback(async (taskId: string, status: TaskStatus) => {
    if (!session || !workspace || workspace.role === 'viewer') throw new Error('Your workspace role is read-only.');
    const active = await refreshSession(session);
    const rows = await request<Array<{ id: string; status: string }>>(active,
      'tasks?workspace_id=eq.' + encodeURIComponent(workspace.id) + '&id=eq.' + encodeURIComponent(taskId) + '&select=id,status',
      { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status }) });
    confirmSingleUpdatedRow(rows, taskId, status, 'Task');
    setTasks(current => current.map(task => task.id === taskId ? { ...task, status } : task));
    await refreshAccountActivity();
  }, [session, workspace, refreshSession, refreshAccountActivity]);

  const updateException = useCallback(async (exceptionId: string, status: OperationalException['status'], resolutionNote?: string) => {
    if (!session || !workspace || workspace.role === 'viewer') throw new Error('Your workspace role is read-only.');
    const active = await refreshSession(session);
    const patch = { status, ...(status === 'resolved' ? { resolution_note: resolutionNote?.trim() } : {}) };
    const rows = await request<Array<Record<string, unknown>>>(active,
      'operational_exceptions?workspace_id=eq.' + encodeURIComponent(workspace.id) + '&id=eq.' + encodeURIComponent(exceptionId) + '&select=*',
      { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(patch) });
    if (rows.length !== 1) throw new Error('The exception could not be updated. Refresh and try again.');
    const updated = toException(rows[0]);
    setExceptions(current => current.map(item => item.id === exceptionId ? updated : item));
    await refreshAccountActivity();
  }, [session, workspace, refreshSession, refreshAccountActivity]);

  const updateExceptionOwner = useCallback(async (exceptionId: string, owner: string) => {
    if (!session || !workspace || workspace.role === 'viewer') throw new Error('Your workspace role is read-only.');
    const active = await refreshSession(session);
    const rows = await request<Array<Record<string, unknown>>>(active,
      'operational_exceptions?workspace_id=eq.' + encodeURIComponent(workspace.id) + '&id=eq.' + encodeURIComponent(exceptionId) + '&select=*',
      { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ owner: owner.trim() }) });
    if (rows.length !== 1) throw new Error('The exception owner could not be updated. Refresh and try again.');
    const updated = toException(rows[0]);
    setExceptions(current => current.map(item => item.id === exceptionId ? updated : item));
    await refreshAccountActivity();
  }, [session, workspace, refreshSession, refreshAccountActivity]);

  if (!supabaseUrl || !publishableKey) return <main className="auth-screen"><section className="auth-card"><h1>OpsFlow setup required</h1><p>Supabase configuration is missing from this build. Check the GitHub Actions repository variables and redeploy.</p></section></main>;

  if (!session) return <main className="auth-screen"><section className="auth-card">
    <div className="auth-brand"><span className="brand-mark"><span /></span><span>ops<span>flow</span><small>OPERATIONS OS</small></span></div>
    <p className="auth-eyebrow">SHARED OPERATIONS WORKSPACE</p><h1>{isSignup ? 'Create your account' : 'Welcome back'}</h1>
    <p className="auth-description">Sign in to access your team's shared tasks and operational exceptions.</p>
    <form onSubmit={submitAuth}>
      <label>Email address<input type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required /></label>
      <label>Password<input type="password" autoComplete={isSignup ? 'new-password' : 'current-password'} minLength={6} value={password} onChange={event => setPassword(event.target.value)} required /></label>
      {error && <p className="auth-error" role="alert">{error}</p>}{notice && <p className="auth-notice" role="status">{notice}</p>}
      <button className="auth-submit" disabled={busy}>{busy ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'}</button>
    </form>
    <button className="auth-toggle" type="button" onClick={() => { setIsSignup(value => !value); setError(''); setNotice(''); }}>{isSignup ? 'Already have an account? Sign in' : 'Need an account? Sign up'}</button>
  </section></main>;

  if (loadingWorkspace) return <main className="auth-screen"><section className="auth-card"><h1>Loading workspace…</h1><p>Connecting to your shared OpsFlow data.</p></section></main>;
  if (error && !workspace) return <main className="auth-screen"><section className="auth-card"><h1>Workspace unavailable</h1><p className="auth-error">{error}</p><button className="auth-submit" onClick={() => { setError(''); setSession(current => current ? { ...current } : null); }}>Retry</button><button className="auth-toggle" onClick={() => void signOut()}>Sign out</button></section></main>;
  if (!workspace) return <main className="auth-screen"><section className="auth-card"><h1>Loading OpsFlow…</h1><p>Preparing your workspace.</p></section></main>;

  return <App initialAccountActivity={accountActivity} accountActivityError={accountActivityError} automationRules={automationRules} automationRuns={automationRuns} automationLoading={automationLoading} automationError={automationError} onRefreshAutomations={() => void loadAutomations()} onSaveAutomation={saveAutomation} onDeleteAutomation={deleteAutomation} onCreateAccount={createAccount} onUpdateAccount={updateAccount} onDeleteAccount={deleteAccount} initialAccounts={accounts} initialTasks={tasks} initialExceptions={exceptions} workspaceName={workspace.name} workspaceId={workspace.id} workspaces={workspaces} workspaceError={error} accountsError={accountsError} onWorkspaceChange={selectWorkspace} userEmail={session.user.email ?? 'Workspace member'} role={workspace.role} onTaskStatusChange={updateTask} onExceptionStatusChange={updateException} onExceptionOwnerChange={updateExceptionOwner} onSignOut={() => void signOut()} />;
}
