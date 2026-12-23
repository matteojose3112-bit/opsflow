import { useEffect, useMemo, useState, type FormEvent } from 'react';

type Trigger = 'task.status_changed' | 'exception.created' | 'exception.status_changed' | 'account.health_changed';
type ActionType = 'create_task' | 'create_exception';
export type AutomationRule = { id: string; name: string; description: string; trigger_type: Trigger; conditions: Record<string, unknown>; actions: Record<string, unknown>[]; enabled: boolean; created_at: string; updated_at: string };
export type AutomationRun = { id: string; rule_id: string | null; status: string; attempt_count: number; error_message: string | null; result: Record<string, unknown>; created_at: string; finished_at: string | null };
type Props = { rules: AutomationRule[]; runs: AutomationRun[]; canManage: boolean; loading: boolean; loadError: string; onSave: (input: Omit<AutomationRule, 'id' | 'created_at' | 'updated_at'>, id?: string) => Promise<void>; onDelete: (id: string) => Promise<void>; onRefresh: () => void };

const triggerLabels: Record<Trigger, string> = {
  'task.status_changed': 'Task status changes',
  'exception.created': 'An exception is created',
  'exception.status_changed': 'Exception status changes',
  'account.health_changed': 'Account health changes',
};
const conditionFields: Record<Trigger, string[]> = {
  'task.status_changed': ['previous_status', 'new_status', 'title'],
  'exception.created': ['severity', 'status', 'title'],
  'exception.status_changed': ['previous_status', 'new_status', 'severity', 'title'],
  'account.health_changed': ['previous_health', 'new_health', 'name'],
};
const statusLabels: Record<string, string> = { queued: 'Queued', running: 'Running', succeeded: 'Succeeded', failed: 'Failed', skipped: 'Skipped' };

export default function AutomationCenter({ rules, runs, canManage, loading, loadError, onSave, onDelete, onRefresh }: Props) {
  const [editingId, setEditingId] = useState<string | undefined>();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [trigger, setTrigger] = useState<Trigger>('task.status_changed');
  const [conditionField, setConditionField] = useState('');
  const [conditionValue, setConditionValue] = useState('');
  const [actionType, setActionType] = useState<ActionType>('create_task');
  const [actionTitle, setActionTitle] = useState('');
  const [actionDescription, setActionDescription] = useState('');
  const [actionOwner, setActionOwner] = useState('Automation');
  const [actionPriority, setActionPriority] = useState('medium');
  const [actionSeverity, setActionSeverity] = useState('medium');
  const [isEnabled, setIsEnabled] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const fields = useMemo(() => conditionFields[trigger], [trigger]);

  useEffect(() => { if (conditionField && !fields.includes(conditionField)) setConditionField(''); }, [conditionField, fields]);

  function resetForm() {
    setEditingId(undefined); setName(''); setDescription(''); setTrigger('task.status_changed'); setConditionField(''); setConditionValue('');
    setActionType('create_task'); setActionTitle(''); setActionDescription(''); setActionOwner('Automation'); setActionPriority('medium'); setActionSeverity('medium'); setIsEnabled(true);
  }
  function editRule(rule: AutomationRule) {
    const action = rule.actions[0] ?? {};
    const condition = Object.entries(rule.conditions)[0] ?? ['', ''];
    setEditingId(rule.id); setName(rule.name); setDescription(rule.description); setTrigger(rule.trigger_type); setIsEnabled(rule.enabled);
    setConditionField(condition[0]); setConditionValue(String(condition[1] ?? ''));
    setActionType(action.type === 'create_exception' ? 'create_exception' : 'create_task');
    setActionTitle(String(action.title ?? '')); setActionDescription(String(action.description ?? '')); setActionOwner(String(action.owner ?? 'Automation'));
    setActionPriority(String(action.priority ?? 'medium')); setActionSeverity(String(action.severity ?? 'medium'));
    setError(''); setNotice('');
    document.getElementById('automation-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const action: Record<string, unknown> = { type: actionType, title: actionTitle.trim(), description: actionDescription, owner: actionOwner.trim() || 'Automation' };
      if (actionType === 'create_task') action.priority = actionPriority;
      else action.severity = actionSeverity;
      const conditions: Record<string, unknown> = {};
      if (conditionField && conditionValue.trim()) conditions[conditionField] = conditionValue.trim();
      const existingActions = editingId ? rules.find((rule) => rule.id === editingId)?.actions ?? [] : [];
      await onSave({ name: name.trim(), description: description.trim(), trigger_type: trigger, conditions, actions: [action, ...existingActions.slice(1)], enabled: isEnabled }, editingId);
      setNotice(editingId ? 'Automation rule updated.' : 'Automation rule created.'); resetForm();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save the automation rule.'); }
    finally { setBusy(false); }
  }
  async function toggle(rule: AutomationRule) {
    setBusy(true); setError(''); setNotice('');
    try { await onSave({ name: rule.name, description: rule.description, trigger_type: rule.trigger_type, conditions: rule.conditions, actions: rule.actions, enabled: !rule.enabled }, rule.id); setNotice(rule.enabled ? 'Rule paused.' : 'Rule enabled.'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update the rule.'); }
    finally { setBusy(false); }
  }
  async function remove(rule: AutomationRule) {
    if (!window.confirm('Delete the automation rule "' + rule.name + '"? Existing run history will remain.')) return;
    setBusy(true); setError(''); setNotice('');
    try { await onDelete(rule.id); if (editingId === rule.id) resetForm(); setNotice('Rule deleted.'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not delete the rule.'); }
    finally { setBusy(false); }
  }

  return <section className="automation-center" id="automations">
    <div className="automation-heading"><div><span className="eyebrow">WORKFLOW AUTOMATION</span><h2>Automation center</h2><p>Turn operational events into consistent follow-up work.</p></div><button className="secondary-button" type="button" onClick={onRefresh} disabled={loading}>↻ Refresh</button></div>
    {loadError && <p className="automation-alert" role="alert">{loadError}</p>}
    {error && <p className="automation-alert" role="alert">{error}</p>}
    {notice && <p className="automation-notice" role="status">{notice}</p>}
    <div className="automation-layout">
      <article className="panel automation-rules-panel">
        <div className="panel-heading"><div><h3>Rules</h3><p>{rules.length} configured · {rules.filter(rule => rule.enabled).length} active</p></div><span className="automation-count">{rules.length}</span></div>
        {loading ? <div className="empty-state">Loading automation rules…</div> : rules.length === 0 ? <div className="empty-state">No rules yet. Create one to automate a repeatable follow-up.</div> : <div className="automation-rule-list">{rules.map(rule => <article className="automation-rule" key={rule.id}>
          <div className="automation-rule-top"><div><strong>{rule.name}</strong><span className={rule.enabled ? 'automation-state enabled' : 'automation-state'}>{rule.enabled ? 'Active' : 'Paused'}</span></div><span className="automation-trigger">{triggerLabels[rule.trigger_type]}</span></div>
          {rule.description && <p>{rule.description}</p>}
          <div className="automation-action-summary"><span>THEN</span>{rule.actions.map((action, index) => <strong key={index}>{action.type === 'create_exception' ? 'Create exception' : 'Create task'} · {String(action.title ?? 'Untitled')}</strong>)}</div>
          <div className="automation-rule-actions">{canManage && <><button type="button" onClick={() => editRule(rule)}>Edit</button><button type="button" onClick={() => void toggle(rule)} disabled={busy}>{rule.enabled ? 'Pause' : 'Enable'}</button><button type="button" className="danger-action" onClick={() => void remove(rule)} disabled={busy}>Delete</button></>}</div>
        </article>)}</div>}
        {!canManage && <p className="automation-permission">Only workspace owners and admins can create or change automation rules.</p>}
      </article>
      {canManage && <article className="panel automation-editor" id="automation-editor">
        <div className="panel-heading"><div><h3>{editingId ? 'Edit rule' : 'New automation rule'}</h3><p>One trigger, an optional condition, and an approved action.</p>{editingId && (rules.find((rule) => rule.id === editingId)?.actions.length ?? 0) > 1 && <p className="automation-footnote">The first action is editable here; additional actions are preserved when you save.</p>}</div>{editingId && <button className="text-button" type="button" onClick={resetForm}>Cancel</button>}</div>
        <form onSubmit={submit} className="automation-form">
          <label>Rule name<input value={name} onChange={event => setName(event.target.value)} maxLength={120} required placeholder="Escalate blocked tasks" /></label>
          <label>Description <span className="field-optional">Optional</span><input value={description} onChange={event => setDescription(event.target.value)} maxLength={500} placeholder="Explain when this rule should run" /></label>
          <label>When this happens<select value={trigger} onChange={event => setTrigger(event.target.value as Trigger)}>{Object.entries(triggerLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <div className="automation-condition"><div><strong>Only when</strong><span className="field-optional">Optional condition</span></div><div className="automation-fields"><select aria-label="Condition field" value={conditionField} onChange={event => setConditionField(event.target.value)}><option value="">Any matching event</option>{fields.map(field => <option key={field} value={field}>{field.replaceAll('_', ' ')}</option>)}</select><input aria-label="Condition value" value={conditionValue} onChange={event => setConditionValue(event.target.value)} disabled={!conditionField} placeholder="Exact value" /></div></div>
          <label>Then do this<select value={actionType} onChange={event => setActionType(event.target.value as ActionType)}><option value="create_task">Create a task</option><option value="create_exception">Create an exception</option></select></label>
          <label>New {actionType === 'create_task' ? 'task' : 'exception'} title<input value={actionTitle} onChange={event => setActionTitle(event.target.value)} maxLength={240} required placeholder={actionType === 'create_task' ? 'Review the blocked task' : 'Investigate the new exception'} /></label>
          <label>Description <span className="field-optional">Optional</span><textarea value={actionDescription} onChange={event => setActionDescription(event.target.value)} maxLength={2000} rows={3} placeholder="Add context for the person handling this" /></label>
          <label>Owner<input value={actionOwner} onChange={event => setActionOwner(event.target.value)} maxLength={120} required /></label>
          {actionType === 'create_task' ? <label>Priority<select value={actionPriority} onChange={event => setActionPriority(event.target.value)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option></select></label> : <label>Severity<select value={actionSeverity} onChange={event => setActionSeverity(event.target.value)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></label>}
          <button className="primary-button" type="submit" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Create automation'}</button>
          <p className="automation-footnote">Rules are workspace-scoped. Actions are limited to creating tasks or exceptions; external integrations are not enabled.</p>
        </form>
      </article>}
    </div>
    <article className="panel automation-history">
      <div className="panel-heading"><div><h3>Execution history</h3><p>Recent runs for this workspace.</p></div><span className="automation-count">{runs.length}</span></div>
      {runs.length === 0 ? <div className="empty-state">No automation runs recorded yet. History will appear when the trusted worker is deployed and processing events.</div> : <div className="automation-run-list">{runs.map(run => <div className="automation-run" key={run.id}><div><strong>{rules.find(rule => rule.id === run.rule_id)?.name ?? 'Deleted or unavailable rule'}</strong><span>{new Date(run.created_at).toLocaleString()}</span></div><span className={'run-status run-' + run.status}>{statusLabels[run.status] ?? run.status}</span><span>{run.attempt_count} {run.attempt_count === 1 ? 'attempt' : 'attempts'}</span><span>{run.error_message ?? (run.finished_at ? 'Completed' : 'Awaiting processing')}</span></div>)}</div>}
    </article>
  </section>;
}
