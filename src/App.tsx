import { useEffect, useMemo, useState } from 'react';
import MouseEffects from './components/layout/MouseEffects';
import AutomationCenter, { type AutomationRule, type AutomationRun } from './components/automation/AutomationCenter';
import { filterAndSortExceptions, filterTasksByDueDate, getDashboardSummary, getExceptionAgeDays, getOperationalMetrics, getOperationalReport, isOverdue } from './lib/metrics';
import type { Account, AccountActivity, OperationalException, Task, TaskPriority, TaskStatus } from './types';
import './App.css';

const priorityLabels: Record<TaskPriority, string> = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};
const statusOrder: TaskStatus[] = ['in_progress', 'todo', 'blocked', 'done'];
function initials(name: string) {
  return name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase();
}

function describeAccountChanges(changes: Record<string, unknown>) {
  const labels: Record<string, string> = { name: 'Name', title: 'Title', industry: 'Industry', status: 'Status', priority: 'Priority', severity: 'Severity', owner: 'Owner', health: 'Health', due_date: 'Due date', account_id: 'Linked account', resolution_note: 'Resolution note' };
  return Object.entries(changes).slice(0, 3).map(([field, value]) => {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const transition = value as Record<string, unknown>;
      const formatValue = (item: unknown) => String(item ?? '—').replaceAll('_', ' ');
      if ('old' in transition && 'new' in transition) {
        return `${labels[field] ?? field}: ${formatValue(transition.old)} → ${formatValue(transition.new)}`;
      }
      if ('new' in transition) {
        return `${labels[field] ?? field}: ${formatValue(transition.new)}`;
      }
    }
    return `${labels[field] ?? field}: ${String(value ?? '—')}`;
  }).join(' · ');
}

function formatDate(value: string) {
  const date = new Date(value.includes('T') ? value : `${value}T12:00:00`);
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(date);
}

function relativeTime(value: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function TaskRow({ task, accounts, onStatusChange, canEdit }: { task: Task; accounts: Account[]; onStatusChange: (taskId: string, status: TaskStatus) => void; canEdit: boolean }) {
  const account = accounts.find((item) => item.id === task.accountId);
  return (
    <article className="task-row">
      <span className={`task-status-dot ${task.status}`} aria-hidden="true" />
      <div className="task-main">
        <div className="task-title-line">
          <strong>{task.title}</strong>
          <select className={`task-status-select ${task.status}`} value={task.status} aria-label={`Update status for ${task.title}`} disabled={!canEdit} onChange={(event) => onStatusChange(task.id, event.target.value as TaskStatus)}>
            <option value="todo">To do</option><option value="in_progress">In progress</option><option value="blocked">Blocked</option><option value="done">Completed</option>
          </select>
          {isOverdue(task) && <span className="overdue-label">Overdue</span>}
        </div>
        <p>{account?.name ?? 'Internal operations'} <span className="muted-separator">/</span> {task.owner}</p>
      </div>
      <span className={`priority-pill priority-${task.priority}`}>{priorityLabels[task.priority]}</span>
      <span className="task-due">{formatDate(task.dueDate)}</span>
    </article>
  );
}

interface AppProps {
  initialAccounts: Account[];
  initialTasks: Task[];
  initialExceptions: OperationalException[];
  initialAccountActivity: AccountActivity[];
  accountActivityError: string;
  workspaceName: string;
  workspaceId: string;
  workspaces: { id: string; name: string; role: string }[];
  workspaceError: string;
  accountsError: string;
  onWorkspaceChange: (workspaceId: string) => void;
  userEmail: string;
  role: string;
  onTaskStatusChange: (taskId: string, status: TaskStatus) => Promise<void>;
  onCreateAccount: (input: Omit<Account, 'id' | 'updatedAt'>) => Promise<void>;
  onUpdateAccount: (accountId: string, input: Omit<Account, 'id' | 'updatedAt'>) => Promise<void>;
  onDeleteAccount: (accountId: string) => Promise<void>;
  onExceptionStatusChange: (exceptionId: string, status: OperationalException['status'], resolutionNote?: string) => Promise<void>;
  onExceptionOwnerChange: (exceptionId: string, owner: string) => Promise<void>;
  automationRules: AutomationRule[];
  automationRuns: AutomationRun[];
  automationLoading: boolean;
  automationError: string;
  onRefreshAutomations: () => void;
  onSaveAutomation: (input: Omit<AutomationRule, 'id' | 'created_at' | 'updated_at'>, id?: string) => Promise<void>;
  onDeleteAutomation: (id: string) => Promise<void>;
  onSignOut: () => void;
}

function App({ initialAccounts, initialTasks, initialExceptions, initialAccountActivity, accountActivityError, workspaceName, workspaceId, workspaces, workspaceError, accountsError, onWorkspaceChange, userEmail, role, onTaskStatusChange, onExceptionStatusChange, onCreateAccount, onUpdateAccount, onDeleteAccount, onExceptionOwnerChange, automationRules, automationRuns, automationLoading, automationError, onRefreshAutomations, onSaveAutomation, onDeleteAutomation, onSignOut }: AppProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [dueFilter, setDueFilter] = useState<'all' | 'overdue' | 'today' | 'next7'>('all');
  const [exceptionStatusFilter, setExceptionStatusFilter] = useState<'all' | OperationalException['status']>('all');
  const [exceptionSeverityFilter, setExceptionSeverityFilter] = useState<'all' | OperationalException['severity']>('all');
  const [exceptionQuery, setExceptionQuery] = useState('');
  const [activeNav, setActiveNav] = useState('Overview');
  const [accounts, setAccounts] = useState<Account[]>(initialAccounts);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [exceptions, setExceptions] = useState<OperationalException[]>(initialExceptions);
  const [accountActivity, setAccountActivity] = useState<AccountActivity[]>(initialAccountActivity);
  useEffect(() => setAccounts(initialAccounts), [initialAccounts]);
  useEffect(() => setTasks(initialTasks), [initialTasks]);
  useEffect(() => setExceptions(initialExceptions), [initialExceptions]);
  useEffect(() => setAccountActivity(initialAccountActivity), [initialAccountActivity]);
  const summary = useMemo(() => getDashboardSummary({ accounts, tasks, exceptions }), [accounts, tasks, exceptions]);
  const performance = useMemo(() => getOperationalMetrics(tasks, exceptions, accounts), [tasks, exceptions, accounts]);
  const operationalReport = useMemo(() => getOperationalReport(accountActivity), [accountActivity]);
  const updateTaskStatus = (taskId: string, status: TaskStatus) => {
    void onTaskStatusChange(taskId, status).catch((error: unknown) => window.alert(error instanceof Error ? error.message : 'Could not save the task update.'));
  };

  const editAccount = (account?: Account) => {
    if (role === 'viewer') return;
    const name = window.prompt('Account name', account?.name ?? '')?.trim();
    if (!name) return;
    const industry = window.prompt('Industry', account?.industry ?? 'Other')?.trim();
    if (!industry) return;
    const owner = window.prompt('Account owner', account?.owner ?? 'Unassigned')?.trim();
    if (!owner) return;
    const healthValue = window.prompt('Health: healthy, at_risk, or critical', account?.health ?? 'healthy')?.trim();
    if (!healthValue || !['healthy', 'at_risk', 'critical'].includes(healthValue)) {
      if (healthValue !== null && healthValue !== undefined) window.alert('Choose healthy, at_risk, or critical.');
      return;
    }
    const input = { name, industry, owner, health: healthValue as Account['health'] };
    const action = account ? onUpdateAccount(account.id, input) : onCreateAccount(input);
    void action.catch((error: unknown) => window.alert(error instanceof Error ? error.message : 'Could not save the account.'));
  };
  const removeAccount = (account: Account) => {
    if (role !== 'owner' && role !== 'admin') return;
    if (!window.confirm('Delete ' + account.name + '? Linked tasks and exceptions will become unassigned.')) return;
    void onDeleteAccount(account.id).catch((error: unknown) => window.alert(error instanceof Error ? error.message : 'Could not delete the account.'));
  };

  const updateExceptionStatus = (exceptionId: string, status: OperationalException['status']) => {
    let resolutionNote: string | undefined;
    if (status === 'resolved') {
      resolutionNote = window.prompt('Resolution note (required)', '')?.trim();
      if (!resolutionNote) return;
    }
    void onExceptionStatusChange(exceptionId, status, resolutionNote).catch((error: unknown) => window.alert(error instanceof Error ? error.message : 'Could not save the exception update.'));
  };
  const updateExceptionOwner = (item: OperationalException) => {
    const owner = window.prompt('Exception owner / assignee', item.owner)?.trim();
    if (!owner || owner === item.owner) return;
    void onExceptionOwnerChange(item.id, owner).catch((error: unknown) => window.alert(error instanceof Error ? error.message : 'Could not update the exception owner.'));
  };
  const visibleTasks = useMemo(() => filterTasksByDueDate(tasks, dueFilter)
    .filter((task) => statusFilter === 'all' || task.status === statusFilter)
    .filter((task) => `${task.title} ${task.owner} ${accounts.find((account) => account.id === task.accountId)?.name ?? ''}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => Number(isOverdue(b)) - Number(isOverdue(a)) || statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status)), [query, statusFilter, dueFilter, tasks, accounts]);

  const visibleExceptions = useMemo(() => filterAndSortExceptions(exceptions, exceptionStatusFilter, exceptionSeverityFilter, exceptionQuery), [exceptions, exceptionStatusFilter, exceptionSeverityFilter, exceptionQuery]);
  const today = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());

  return (
    <>
      <MouseEffects />
      <div className="app-shell">
        <aside className="sidebar">
          <a className="brand" data-magnetic href="#overview" onClick={() => setActiveNav('Overview')} aria-label="OpsFlow home">
            <span className="brand-mark"><span /></span>
            <span>ops<span className="brand-light">flow</span><small>OPERATIONS OS</small></span>
          </a>
          <div className="workspace-label">WORKSPACE</div>
          <label className="workspace-switcher" aria-label="Switch workspace">
            <span className="workspace-avatar">{initials(workspaceName)}</span>
            <span className="workspace-copy"><strong>{workspaceName}</strong><small>{role} workspace</small></span>
            {workspaces.length > 1 ? <select className="workspace-select" value={workspaceId} onChange={event => onWorkspaceChange(event.target.value)} aria-label="Select workspace"><option value={workspaceId}>{workspaceName}</option>{workspaces.filter(item => item.id !== workspaceId).map(item => <option key={item.id} value={item.id}>{item.name} · {item.role}</option>)}</select> : <span className="switcher-chevron">⌄</span>}
          </label>
          <div className="nav-label">WORKSPACE</div>
          <nav className="primary-nav" aria-label="Main navigation">
            {[
              ['Overview', '◫'],
              ['Tasks', '✓'],
              ['Accounts', '▤'],
              ['Activity', '↗'],
              ['Exceptions', '△'],
              ['Performance', '⌁'],
              ['Automations', '⚡'],
            ].map(([label, glyph]) => (
              <button key={label} className={`nav-item ${activeNav === label ? 'active' : ''}`} type="button" onClick={() => { setActiveNav(label); if (label === 'Tasks') document.getElementById('tasks')?.scrollIntoView({ behavior: 'smooth' }); if (label === 'Exceptions') document.getElementById('exceptions')?.scrollIntoView({ behavior: 'smooth' }); if (label === 'Activity') document.getElementById('activity')?.scrollIntoView({ behavior: 'smooth' }); if (label === 'Performance') document.getElementById('performance')?.scrollIntoView({ behavior: 'smooth' }); if (label === 'Accounts') document.getElementById('accounts')?.scrollIntoView({ behavior: 'smooth' }); if (label === 'Automations') document.getElementById('automations')?.scrollIntoView({ behavior: 'smooth' }); if (label === 'Overview') window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                <span className="nav-glyph">{glyph}</span><span>{label}</span>
                {label === 'Exceptions' && <span className="nav-count">{summary.openExceptions}</span>}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="sidebar-tip"><span className="tip-spark">✳</span><strong>Stay ahead of the work.</strong><p>Your operations at a glance, so nothing important slips through.</p></div>
            <button className="profile-button" type="button" onClick={onSignOut} title="Sign out"><span className="profile-avatar">{initials(userEmail)}</span><span><strong>{userEmail}</strong><small>{role} · Sign out</small></span><span className="profile-menu">↗</span></button>
          </div>
        </aside>

        <main className="main-area" id="overview">
          <header className="topbar">
            <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>{activeNav}</strong></div>
            <div className="topbar-actions"><span className="system-status"><i /> Workspace connected</span><button className="icon-button notification-button" type="button" aria-label="Notifications are planned" title="Notifications are planned">♧<i /></button><span className="topbar-avatar">{initials(userEmail)}</span></div>
          </header>

          <div className="page-content">
            {workspaceError && <p className="workspace-error" role="alert">{workspaceError}</p>}
            <section className="welcome-row">
              <div><div className="eyebrow">{today.toUpperCase()} <span>·</span> SHARED WORKSPACE</div><h1>Operational overview <span className="wave">✳</span></h1><p className="page-subtitle">Review priorities, track exceptions, and keep work moving across your workspace.</p></div>
              <div className="welcome-actions"><button className="primary-button" data-magnetic type="button" onClick={() => { setStatusFilter('all'); setDueFilter('all'); document.getElementById('tasks')?.scrollIntoView({ behavior: 'smooth' }); }}><span>＋</span> Review priorities</button></div>
            </section>

            <section className="metric-grid" aria-label="Operational summary">
              <article className="metric-card"><div className="metric-top"><span>Active tasks</span><span className="metric-icon purple">↗</span></div><div className="metric-value">{summary.activeTasks}<span className="metric-total"> / {summary.totalTasks}</span></div><div className="metric-foot"><span className="trend neutral">Snapshot</span><span>current workload</span><div className="mini-bars">{[4,6,5,8,6,10,8,12,9,13,11,15].map((h,i)=><i key={i} style={{height:`${h}px`}} />)}</div></div></article>
              <article className="metric-card"><div className="metric-top"><span>Overdue tasks</span><span className="metric-icon amber">◷</span></div><div className="metric-value">{summary.overdueTasks.toString().padStart(2,'0')}</div><div className="metric-foot"><span className={summary.overdueTasks ? 'trend negative' : 'trend positive'}>{summary.overdueTasks ? 'Needs attention' : 'All clear'}</span><span>past due date</span></div><div className="metric-progress"><i className="progress-amber" style={{width:`${Math.min(100, summary.overdueTasks / Math.max(1,summary.totalTasks)*100)}%`}} /></div></article>
              <article className="metric-card"><div className="metric-top"><span>Open exceptions</span><span className="metric-icon rose">△</span></div><div className="metric-value">{summary.openExceptions.toString().padStart(2,'0')}</div><div className="metric-foot"><span className="trend negative">{summary.criticalExceptions} critical</span><span>requiring attention</span></div><div className="exception-segments"><i /><i /><i /><i /><i /><i /><i /><i /></div></article>
              <article className="metric-card"><div className="metric-top"><span>Accounts tracked</span><span className="metric-icon blue">▤</span></div><div className="metric-value">{accounts.length.toString().padStart(2,'0')}</div><div className="metric-foot"><span className="trend neutral">{accounts.filter(a=>a.health==='healthy').length} healthy</span><span>active accounts</span></div><div className="avatar-stack">{accounts.map((account,i)=><span key={account.id} className={`stack-avatar stack-${i}`} title={account.name}>{initials(account.name)}</span>)}<span className="stack-more">+0</span></div></article>
            </section>

            <section className="content-grid">
              <article className="panel tasks-panel" id="tasks">
                <div className="panel-heading"><div><h2>Task overview</h2><p>Keep the team moving on what matters.</p></div><button className="text-button" type="button" onClick={()=>{setStatusFilter('all');setDueFilter('all');}}>View all tasks <span>↗</span></button></div>
                <div className="task-filters" role="group" aria-label="Filter tasks">
                  {([['all','All tasks'],['in_progress','In progress'],['todo','To do'],['blocked','Blocked']] as const).map(([value,label])=><button key={value} className={statusFilter===value?'selected':''} type="button" onClick={()=>setStatusFilter(value)}>{label}{value==='all'&&<span>{summary.totalTasks}</span>}</button>)}
                </div>
                <div className="task-due-filters" role="group" aria-label="Filter tasks by due date">
                  {([['all','Any date'],['overdue','Overdue'],['today','Due today'],['next7','Next 7 days']] as const).map(([value,label])=><button key={value} className={dueFilter===value?'selected':''} type="button" onClick={()=>setDueFilter(value)}>{label}</button>)}
                </div>
                <label className="search-field"><span>⌕</span><input value={query} onChange={(event)=>setQuery(event.target.value)} placeholder="Search tasks or owners..." aria-label="Search tasks or owners" /><kbd>⌘ K</kbd></label>
                <div className="task-list">{visibleTasks.map(task=><TaskRow key={task.id} task={task} accounts={accounts} onStatusChange={updateTaskStatus} canEdit={role !== 'viewer'} />)}{visibleTasks.length===0&&<div className="empty-state">No tasks match that search. Try another keyword.</div>}</div>
                <div className="panel-footer"><span>Showing {visibleTasks.length} of {tasks.length} tasks</span><div className="task-legend"><i className="legend-done" /> Completed <i className="legend-progress" /> In progress <i className="legend-blocked" /> Blocked</div></div>
              </article>

              <article className="panel performance-panel" id="performance">
                <div className="panel-heading"><div><h2>Operational metrics</h2><p>Current indicators calculated from this workspace.</p></div></div>
                <div className="performance-score"><div className="score-ring"><svg viewBox="0 0 100 100" role="img" aria-label={performance.taskCompletionRate === null ? "No task completion data" : `${performance.taskCompletionRate} percent of workspace tasks completed`}><circle className="ring-track" cx="50" cy="50" r="41" /><circle className="ring-value" cx="50" cy="50" r="41" strokeDasharray={`${2*Math.PI*41*(performance.taskCompletionRate ?? 0)/100} ${2*Math.PI*41}`} /></svg><div><strong>{performance.taskCompletionRate === null ? "—" : performance.taskCompletionRate}<small>{performance.taskCompletionRate === null ? "" : "%"}</small></strong><span>complete</span></div></div><div className="score-copy"><strong>{performance.completedTasks} of {performance.totalTasks} tasks completed</strong><p>Completion rate uses all current workspace tasks; no historical trend is implied.</p><span className="score-trend">Current workspace snapshot</span></div></div>
                <div className="kpi-list">
                  <div className="kpi-row"><div className="kpi-label"><span>Overdue active tasks</span><strong>{performance.overdueTasks}</strong></div><div className="kpi-track"><i className="kpi-warn" style={{width: `${performance.activeTasks ? performance.overdueTasks/performance.activeTasks*100 : 0}%`}} /></div><div className="kpi-meta"><span>{performance.activeTasks} active tasks</span><span>Completed tasks excluded</span></div></div>
                  <div className="kpi-row"><div className="kpi-label"><span>Unresolved exceptions</span><strong>{performance.openExceptions}</strong></div><div className="kpi-track"><i className="kpi-warn" style={{width: `${performance.totalExceptions ? performance.openExceptions/performance.totalExceptions*100 : 0}%`}} /></div><div className="kpi-meta"><span>{performance.criticalExceptions} critical</span><span>{performance.totalExceptions} total exceptions</span></div></div>
                  <div className="kpi-row"><div className="kpi-label"><span>Accounts needing attention</span><strong>{accountsError ? "Unavailable" : performance.accountsNeedingAttention}</strong></div><div className="kpi-track"><i className="kpi-warn" style={{width: `${!accountsError && performance.totalAccounts ? performance.accountsNeedingAttention/performance.totalAccounts*100 : 0}%`}} /></div><div className="kpi-meta"><span>{accountsError ? "Account data could not be loaded" : `${performance.totalAccounts} tracked accounts`}</span><span>At-risk or critical</span></div></div>
                </div>
                <div className="performance-footer"><span>Source: current workspace records</span><span className="live-dot" /> No sample targets</div>
              </article>

              <article className="panel report-panel" id="reporting">
                <div className="panel-heading"><div><h2>Operational reporting</h2><p>Recorded workspace activity over the last 30 days, compared with the preceding 30 days.</p></div><span className="automation-count">{operationalReport.current30Days} events</span></div>
                {accountActivityError
                  ? <div className="empty-state">Reporting is unavailable until operational activity data can be loaded.</div>
                  : <><div className="report-summary">
                    <div><span>Last 30 days</span><strong>{operationalReport.current30Days}</strong><small>recorded changes</small></div>
                    <div><span>Previous 30 days</span><strong>{operationalReport.previous30Days}</strong><small>recorded changes</small></div>
                    <div><span>Change</span><strong className={operationalReport.changeCount > 0 ? 'report-positive' : operationalReport.changeCount < 0 ? 'report-negative' : ''}>{operationalReport.changeCount > 0 ? '+' : ''}{operationalReport.changeCount}</strong><small>{operationalReport.changePercent === null ? 'No prior-period baseline' : (operationalReport.changePercent > 0 ? '+' : '') + operationalReport.changePercent + '% vs prior period'}</small></div>
                  </div>
                  <div className="report-weekly"><div className="report-section-title"><strong>Weekly activity</strong><span>Last 28 days</span></div>
                    <div className="report-bars">{operationalReport.weeklyActivity.map(week => <div className="report-bar-column" key={week.label}><div className="report-bar-stack" title={week.total + ' recorded events'}><i className="report-bar-task" style={{height: (week.total ? week.task / Math.max(1, ...operationalReport.weeklyActivity.map(item => item.total)) * 100 : 0) + '%'}}/><i className="report-bar-exception" style={{height: (week.total ? week.exception / Math.max(1, ...operationalReport.weeklyActivity.map(item => item.total)) * 100 : 0) + '%'}}/><i className="report-bar-account" style={{height: (week.total ? week.account / Math.max(1, ...operationalReport.weeklyActivity.map(item => item.total)) * 100 : 0) + '%'}}/></div><strong>{week.total}</strong><span>{week.label}</span></div>)}</div>
                    <div className="report-legend"><span><i className="report-bar-task"/>Tasks {operationalReport.entityBreakdown.task}</span><span><i className="report-bar-exception"/>Exceptions {operationalReport.entityBreakdown.exception}</span><span><i className="report-bar-account"/>Accounts {operationalReport.entityBreakdown.account}</span></div>
                  </div>
                  <div className="report-actions"><div className="report-section-title"><strong>Change types · last 30 days</strong></div><div className="report-action-grid"><span>Created <strong>{operationalReport.actionBreakdown.created}</strong></span><span>Updated <strong>{operationalReport.actionBreakdown.updated}</strong></span><span>Deleted <strong>{operationalReport.actionBreakdown.deleted}</strong></span></div></div>
                  {operationalReport.current30Days === 0 && <p className="report-empty-note">No changes have been recorded in the last 30 days. Historical reporting begins when the operational activity migration is enabled.</p>}
                  </>}
                <div className="performance-footer"><span>Source: append-only operational activity</span><span>60-day lookback · no sample data</span></div>
              </article>
            </section>

            <section className="bottom-grid">
              <article className="panel exceptions-panel" id="exceptions">
                <div className="panel-heading"><div><div className="heading-with-count"><h2>Exception management</h2><span className="heading-count">{summary.openExceptions} open</span></div><p>Prioritize by severity, review aging, and update resolution status.</p></div></div>
                <div className="exception-summary" aria-label="Exception status summary">
                  <span>{exceptions.filter(item => item.status === 'open').length} open</span>
                  <span>{exceptions.filter(item => item.status === 'investigating').length} investigating</span>
                  <span>{exceptions.filter(item => item.status === 'resolved').length} resolved</span>
                </div>
                <div className="exception-controls">
                  <label className="search-field"><span>⌕</span><input value={exceptionQuery} onChange={event => setExceptionQuery(event.target.value)} placeholder="Search exceptions, owners..." aria-label="Search exceptions and owners" /></label>
                  <div className="exception-filter-row" role="group" aria-label="Filter exceptions by status">
                    {([['all','All'],['open','Open'],['investigating','Investigating'],['resolved','Resolved']] as const).map(([value,label]) => <button key={value} type="button" className={exceptionStatusFilter === value ? 'selected' : ''} onClick={() => setExceptionStatusFilter(value)}>{label}</button>)}
                  </div>
                  <div className="exception-filter-row severity-filter-row" role="group" aria-label="Filter exceptions by severity">
                    {([['all','Any severity'],['critical','Critical'],['high','High'],['medium','Medium'],['low','Low']] as const).map(([value,label]) => <button key={value} type="button" className={exceptionSeverityFilter === value ? 'selected' : ''} onClick={() => setExceptionSeverityFilter(value)}>{label}</button>)}
                  </div>
                </div>
                <div className="exception-list">{visibleExceptions.map(item => <div className="exception-row" key={item.id}>
                  <span className={`severity-icon severity-${item.severity}`}>{item.severity === 'critical' ? '!' : item.severity === 'high' ? '△' : '↗'}</span>
                  <div className="exception-copy"><strong>{item.title}</strong><p>{item.description}</p><span className="exception-owner">Owner: {item.owner} · Opened {getExceptionAgeDays(item.createdAt)}d ago{item.dueDate ? ` · Due ${formatDate(item.dueDate)}` : ''}</span>{item.resolutionNote && <p className="exception-resolution"><strong>Resolution:</strong> {item.resolutionNote}</p>}{item.resolvedAt && <span className="exception-resolved-meta">Resolved {formatDate(item.resolvedAt)}</span>}</div>
                  <span className={`severity-pill severity-text-${item.severity}`}>{item.severity}</span>
                  {role !== 'viewer' && <button className="exception-owner-button" type="button" onClick={() => updateExceptionOwner(item)}>Assign</button>}<select className="exception-status-select" value={item.status} aria-label={`Update status for ${item.title}`} disabled={role === 'viewer'} onChange={event => updateExceptionStatus(item.id, event.target.value as OperationalException['status'])}><option value="open">Open</option><option value="investigating">Investigating</option><option value="resolved">Resolved</option></select>
                </div>)}{visibleExceptions.length === 0 && <div className="empty-state">No exceptions match these filters.</div>}</div>
                <div className="panel-footer"><span>Showing {visibleExceptions.length} of {exceptions.length} exceptions</span><button className="text-button" type="button" onClick={() => { setExceptionStatusFilter('all'); setExceptionSeverityFilter('all'); setExceptionQuery(''); }}>Clear filters</button></div>
              </article>

              <article className="panel activity-panel" id="activity">
                <div className="panel-heading"><div><h2>Operational activity</h2><p>A chronological audit trail of task, exception, and account changes.</p></div><span className="automation-count">{accountActivity.length}</span></div>
                {accountActivityError
                  ? <div className="empty-state">{accountActivityError}</div>
                  : accountActivity.length === 0
                    ? <div className="empty-state">No operational changes recorded yet. Task, exception, and account activity will appear here.</div>
                    : <div className="activity-list">{accountActivity.slice(0, 8).map((activity,index)=><div className="activity-row" key={activity.id}>
                      <span className={`activity-marker activity-marker-${index % 4}`}>{activity.action==='created'?'＋':activity.action==='deleted'?'×':'↻'}</span>
                      <div className="activity-copy">
                        <strong>{activity.entityType.charAt(0).toUpperCase() + activity.entityType.slice(1)} {activity.action}: {activity.entityName}</strong>
                        <p>{describeAccountChanges(activity.changedFields)}</p>
                        <span>{activity.actorId ? 'Workspace member' : 'System'} <i>·</i> {relativeTime(activity.createdAt)}</span>
                      </div>
                    </div>)}</div>}
              </article>
            </section>

            <section className="accounts-section" id="accounts">{accountsError&&<p className="workspace-error" role="alert">Account data could not be loaded: {accountsError}</p>}<div className="accounts-heading"><div><h2>Account health</h2><p>A quick read on the teams and customers you support.</p></div><div className="accounts-heading-actions"><span className="accounts-total">{accounts.length} accounts</span>{role !== 'viewer' && <button className="secondary-button" type="button" onClick={() => editAccount()}>＋ Add account</button>}</div></div><div className="account-grid">{accounts.map(account=><article className="account-card" key={account.id}><div className="account-card-top"><span className="account-monogram">{initials(account.name)}</span><span className={`health-pill health-${account.health}`}><i />{account.health.replace('_',' ')}</span></div><strong>{account.name}</strong><span className="account-industry">{account.industry}</span><div className="account-card-footer"><span>{account.owner}</span><span>Updated {formatDate(account.updatedAt)}</span></div>{role !== 'viewer' && <div className="account-actions"><button type="button" onClick={() => editAccount(account)}>Edit</button>{(role === 'owner' || role === 'admin') && <button type="button" className="danger-action" onClick={() => removeAccount(account)}>Delete</button>}</div>}</article>)}{accounts.length===0&&<div className="empty-state">{accountsError?'Account records are unavailable until the data connection is restored.':'No accounts in this workspace yet.'}</div>}</div></section>
            <AutomationCenter rules={automationRules} runs={automationRuns} canManage={role === 'owner' || role === 'admin'} loading={automationLoading} loadError={automationError} onSave={onSaveAutomation} onDelete={onDeleteAutomation} onRefresh={onRefreshAutomations} />
            <footer className="app-footer"><span><span className="footer-mark">◈</span> OpsFlow <span className="footer-divider">/</span> Operational clarity, every day.</span><span>SHARED WORKSPACE · MVP <i /></span></footer>
          </div>
        </main>
      </div>
    </>
  );
}

export default App;
