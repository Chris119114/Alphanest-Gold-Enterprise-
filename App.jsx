
import React, { useEffect, useMemo, useState } from 'react';
import { supabase, configured } from './supabase';
import loginBackground from './assets/Your style full logo.png';
const today = new Date().toISOString().slice(0, 10);
const currentMonth = today.slice(0, 7);
const units = ['Carat (C.T.)', 'Grams', 'Ounces', 'Tola', 'Kilograms'];
const gramsPerUnit = {
  'Carat (C.T.)': 0.2,
  Grams: 1,
  Ounces: 31.1034768,
  Tola: 11.6638038,
  Kilograms: 1000
};

function toBusinessPounds(weight, unit) {
  const n = Number(weight || 0);
  return Number.isFinite(n) && n > 0 ? n * (gramsPerUnit[unit] || 0) / 8 : 0;
}

const cash = n => new Intl.NumberFormat('en-GH', {
  style: 'currency',
  currency: 'GHS'
}).format(Number(n || 0));

const pounds = n => `${Number(n || 0).toFixed(3)} lb`;
const locationText = x => x?.trim() || 'Location not set';
const supervisorText = x => x?.trim() || 'Not assigned';

const monthName = m => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-GH', {
  month: 'long',
  year: 'numeric'
});

function dateString(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function weekRange(value) {
  const d = new Date(`${value}T00:00:00`);
  const day = d.getDay();
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day));
  const start = dateString(d);
  d.setDate(d.getDate() + 6);
  return { start, end: dateString(d) };
}

function monthRange(value) {
  const [y, m] = value.split('-').map(Number);
  return { start: `${value}-01`, end: dateString(new Date(y, m, 0)) };
}

function getRange(period, date, month) {
  return period === 'weekly' ? weekRange(date) : monthRange(month);
}

function BranchDetails({ branch }) {
  return <div style={{ display: 'grid', gap: 3 }}>
    <b>{branch?.name || branch?.location || 'Branch Location'}</b>
    <small>Branch Location: {locationText(branch?.location)}</small>
    <small>Branch Supervisor: {supervisorText(branch?.supervisor_name)}</small>
  </div>;
}

function Stat({ label, value, icon = '◆', note = '' }) {
  return <article className="executive-stat">
    <div className="executive-stat-top">
      <small>{label}</small>
      <span aria-hidden="true">{icon}</span>
    </div>
    <strong>{value}</strong>
    {note && <small className="executive-stat-note">{note}</small>}
  </article>;
}

function SalesTrendChart({ rows }) {
  const chartData = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - (5 - i));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const sales = rows.filter(r => r.purchase_date?.slice(0, 7) === key)
      .reduce((sum, r) => sum + Number(r.sales_amount || 0), 0);
    return {
      key,
      label: d.toLocaleDateString('en-GH', { month: 'short' }),
      sales
    };
  }), [rows]);

  const max = Math.max(1, ...chartData.map(x => x.sales));
  const points = chartData.map((x, i) => ({
    ...x,
    x: 35 + i * 106,
    y: 150 - (x.sales / max) * 112
  }));
  const line = points.map(p => `${p.x},${p.y}`).join(' ');

  return <section className="card analytics-card">
    <div className="analytics-heading">
      <div>
        <span className="eyebrow">SALES ANALYSIS</span>
        <h2>Sales Trend — Last 6 Months</h2>
        <p>Monthly sales totals from purchase records available to your account.</p>
      </div>
    </div>
    <div className="chart-wrap">
      <svg viewBox="0 0 600 195" role="img" aria-label="Sales trend over the last six months" className="sales-chart">
        {[38, 94, 150].map(y => <line key={y} x1="25" y1={y} x2="575" y2={y} stroke="currentColor" opacity=".13" strokeDasharray="4 5" />)}
        <polyline points={line} fill="none" stroke="#c69a36" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        {points.map(p => <g key={p.key}>
          <circle cx={p.x} cy={p.y} r="5" fill="#c69a36" />
          <text x={p.x} y="178" textAnchor="middle" fontSize="12" fill="currentColor">{p.label}</text>
          <title>{`${p.label}: ${cash(p.sales)}`}</title>
        </g>)}
      </svg>
    </div>
    <div className="chart-month-values">
      {chartData.map(x => <div key={x.key}>
        <small>{x.label}</small>
        <strong>{cash(x.sales)}</strong>
      </div>)}
    </div>
  </section>;
}

function BranchAnalytics({ items, loading }) {
  const sorted = [...items].sort((a, b) => Number(b.total_sales || 0) - Number(a.total_sales || 0));
  const max = Math.max(1, ...sorted.map(x => Number(x.total_sales || 0)));

  return <section className="card analytics-card">
    <div className="analytics-heading">
      <div>
        <span className="eyebrow">COMPANY-WIDE PERFORMANCE</span>
        <h2>Branch Location Comparison</h2>
        <p>Sales and converted business pounds by location.</p>
      </div>
    </div>
    {loading ? <p>Loading Branch Location comparison...</p> :
      sorted.length ? <div className="branch-analytics-list">
        {sorted.map((item, index) => {
          const sales = Number(item.total_sales || 0);
          return <div className="branch-analytics-item" key={item.branch_id}>
            <div className="branch-analytics-heading">
              <strong>{index + 1}. {item.location || item.branch_name}</strong>
              <strong>{cash(sales)}</strong>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${sales / max * 100}%` }} />
            </div>
            <small>{Number(item.transactions || 0)} transactions · {pounds(item.total_business_pounds)}</small>
          </div>;
        })}
      </div> : <p>No Branch Location comparison data available yet.</p>}
  </section>;
}

function TargetProgress({ targets, title }) {
  return <section className="card analytics-card">
    <div className="analytics-heading">
      <div>
        <span className="eyebrow">PERFORMANCE MANAGEMENT</span>
        <h2>{title}</h2>
        <p>Sales progress against assigned monthly targets.</p>
      </div>
    </div>
    {targets.length ? <div className="target-progress-list">
      {targets.map(t => <div className="target-progress-item" key={t.id || t.branch_id}>
        <div className="branch-analytics-heading">
          <strong>{t.branches?.location || t.branches?.name || 'Branch Location'}</strong>
          <strong>{Number(t.percent || 0).toFixed(1)}%</strong>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${Math.min(100, Math.max(0, t.percent || 0))}%` }} />
        </div>
        <small>Sales: {cash(t.sales)} · Target: {cash(t.target_amount)} · Remaining: {cash(Math.max(0, Number(t.target_amount || 0) - Number(t.sales || 0)))}</small>
      </div>)}
    </div> : <p>No monthly targets have been set.</p>}
  </section>;
}

function Performance({ rows, branches }) {
  const items = branches.map(b => {
    const list = rows.filter(r => r.branch_id === b.id);
    return {
      branch: b,
      sales: list.reduce((s, r) => s + Number(r.sales_amount || 0), 0),
      count: list.length,
      weight: list.reduce((s, r) => s + toBusinessPounds(r.gold_weight, r.weight_unit), 0)
    };
  }).sort((a, b) => b.sales - a.sales);
  const max = Math.max(1, ...items.map(x => x.sales));

  return <div className="scroll"><table><thead><tr>
    <th>Rank</th><th>Branch Location</th><th>Sales</th><th>Transactions</th><th>Business pounds</th>
  </tr></thead><tbody>{items.map((x, i) => <tr key={x.branch.id}>
    <td>{i + 1}</td>
    <td><BranchDetails branch={x.branch} /></td>
    <td>{cash(x.sales)}<div style={{ height: 7, background: '#eee', borderRadius: 8, marginTop: 6 }}>
      <div style={{ width: `${x.sales / max * 100}%`, height: 7, background: '#c69a36', borderRadius: 8 }} /></div></td>
    <td>{x.count}</td>
    <td>{pounds(x.weight)}</td>
  </tr>)}</tbody></table></div>;
}

function PurchaseTable({ rows, canManage, onEdit, onDelete }) {
  if (!rows.length) return <p>No purchase records found.</p>;
  return <div className="scroll"><table><thead><tr>
    <th>Branch Location</th><th>Purchase date</th><th>Submitted</th><th>Value</th>
    <th>Original weight</th><th>Business pounds</th>{canManage && <th>Actions</th>}
  </tr></thead><tbody>{rows.map(r => <tr key={r.id}>
    <td><BranchDetails branch={r.branches} /></td>
    <td>{r.purchase_date}</td><td>{r.submission_date}</td><td>{cash(r.sales_amount)}</td>
    <td>{r.gold_weight} {r.weight_unit}</td>
    <td>{pounds(toBusinessPounds(r.gold_weight, r.weight_unit))}</td>
    {canManage && <td>
      <button type="button" onClick={() => onEdit(r)}>Edit</button>{' '}
      <button type="button" className="light" onClick={() => onDelete(r)}>Delete</button>
    </td>}
  </tr>)}</tbody></table></div>;
}

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [branches, setBranches] = useState([]);
  const [rows, setRows] = useState([]);
  const [pending, setPending] = useState([]);
  const [targets, setTargets] = useState([]);
  const [audit, setAudit] = useState([]);
  const [branchRemovalAudit, setBranchRemovalAudit] = useState([]);
  const [leaderboardItems, setLeaderboardItems] = useState([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('Dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mode, setMode] = useState('welcome');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [registration, setRegistration] = useState({
    full_name: '', phone: '', email: '', password: '', confirm_password: '',
    branch_choice: '', requested_branch_id: '', requested_branch_name: '', requested_location: ''
  });
  const [adminRegistration, setAdminRegistration] = useState({
    full_name: '', email: '', password: '', confirm_password: ''
  });
  const [branchForm, setBranchForm] = useState({ name: '', supervisor_name: '', location: '' });
  const blankPurchase = {
    branch_id: '', purchase_date: today, submission_date: today,
    sales_amount: '', gold_weight: '', weight_unit: units[0], notes: ''
  };
  const [purchase, setPurchase] = useState(blankPurchase);
  const [editingId, setEditingId] = useState(null);
  const [period, setPeriod] = useState('monthly');
  const [filterDate, setFilterDate] = useState(today);
  const [filterMonth, setFilterMonth] = useState(currentMonth);
  const [targetMonth, setTargetMonth] = useState(currentMonth);
  const [targetBranch, setTargetBranch] = useState('');
  const [targetAmount, setTargetAmount] = useState('');

  const isAdmin = profile?.role === 'admin';
  const isManagement = profile?.role === 'management';
  const isSupervisor = profile?.role === 'supervisor';
  const isManager = isAdmin || isManagement;
  const canSeeLeaderboard = isManager || isSupervisor;
  const range = getRange(period, filterDate, filterMonth);

  const visibleBranches = isSupervisor
    ? branches.filter(b => b.id === profile?.branch_id)
    : branches.filter(b => b.active);

  const filteredRows = useMemo(() => rows.filter(r =>
    r.purchase_date >= range.start && r.purchase_date <= range.end
  ), [rows, range.start, range.end]);

  const totalSales = filteredRows.reduce((s, r) => s + Number(r.sales_amount || 0), 0);
  const totalWeight = filteredRows.reduce((s, r) => s + toBusinessPounds(r.gold_weight, r.weight_unit), 0);
  const ownBranch = branches.find(b => b.id === profile?.branch_id);
  const conversion = toBusinessPounds(purchase.gold_weight, purchase.weight_unit);

  useEffect(() => {
    if (!session || !profile || !canSeeLeaderboard || (tab !== 'Leaderboard' && tab !== 'Dashboard')) return;
    let cancelled = false;
    (async () => {
      setLeaderboardLoading(true);
      const { data, error } = await supabase.rpc('get_branch_leaderboard', {
        p_start_date: tab === 'Dashboard' ? `${currentMonth}-01` : range.start,
        p_end_date: tab === 'Dashboard' ? today : range.end
      });
      if (cancelled) return;
      if (error) setMessage(`Leaderboard error: ${error.message}`);
      else setLeaderboardItems(data || []);
      setLeaderboardLoading(false);
    })();
    return () => { cancelled = true; };
  }, [session, profile, tab, range.start, range.end, canSeeLeaderboard]);

  useEffect(() => {
    if (!configured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_, s) => {
      setSession(s);
      setProfile(null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) loadAll();
    else {
      setProfile(null);
      setBranches([]);
      setRows([]);
      setPending([]);
      setTargets([]);
      setAudit([]);
      setBranchRemovalAudit([]);
      setLeaderboardItems([]);
    }
  }, [session]);

  async function loadAll() {
    if (!session) return;
    setBusy(true);
    setMessage('');
    try {
      const [p, b, r] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle(),
        supabase.from('branches').select('*').order('name'),
        supabase.from('purchases').select('*,branches(name,location,supervisor_name)')
          .order('purchase_date', { ascending: false }).limit(5000)
      ]);
      const errors = [p.error, b.error, r.error].filter(Boolean);
      if (errors.length) setMessage(errors.map(e => e.message).join(' · '));
      setProfile(p.data);
      setBranches(b.data || []);
      setRows(r.data || []);

      if (p.data?.role === 'admin') {
        const { data, error } = await supabase.from('profiles').select('*')
          .eq('approval_status', 'pending').order('created_at');
        setPending(data || []);
        if (error) setMessage(error.message);
      } else setPending([]);

      if (p.data?.role === 'admin' || p.data?.role === 'management') {
        const [t, a, removal] = await Promise.all([
          supabase.from('branch_sales_targets').select('*,branches(name,location,supervisor_name)').order('target_month', { ascending: false }),
          supabase.from('purchase_audit_logs').select('*').order('changed_at', { ascending: false }).limit(300),
          supabase.from('branch_management_audit_logs').select('*').order('created_at', { ascending: false }).limit(300)
        ]);

        setTargets(t.data || []);
        setBranchRemovalAudit(removal.data || []);

        const auditRows = a.data || [];
        const staffIds = [...new Set(auditRows.map(row => row.changed_by).filter(Boolean))];
        let staffNames = {};
        if (staffIds.length) {
          const { data: staffProfiles, error: staffError } = await supabase
            .from('profiles').select('id, full_name').in('id', staffIds);
          if (staffError) setMessage(staffError.message);
          else staffNames = Object.fromEntries((staffProfiles || []).map(person => [person.id, person.full_name]));
        }

        setAudit(auditRows.map(row => ({ ...row, staff_name: staffNames[row.changed_by] || 'Unknown staff' })));

        if (t.error) setMessage(t.error.message);
        if (a.error) setMessage(a.error.message);
        if (removal.error) setMessage(`Branch removal history: ${removal.error.message}`);
      } else {
        const { data, error } = await supabase.from('branch_sales_targets')
          .select('*,branches(name,location,supervisor_name)').order('target_month', { ascending: false });
        setTargets(data || []);
        setAudit([]);
        setBranchRemovalAudit([]);
        if (error) setMessage(error.message);
      }
    } catch (e) {
      setMessage(`Could not load records: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function removeBranchLocation(branch) {
    if (!isManager || !branch?.id) return;

    const confirmed = window.confirm(
      `IMPORTANT: You are about to remove this Branch Supervisor and Branch Location.\n\n` +
      `Branch: ${branch.name}\n` +
      `Location: ${locationText(branch.location)}\n` +
      `Supervisor: ${supervisorText(branch.supervisor_name)}\n\n` +
      `The supervisor will lose access to the assigned Branch Location. ` +
      `The Branch Location will be deactivated and hidden from active locations.\n\n` +
      `Historical purchases, sales records, reports, targets and audit records will be preserved.\n\n` +
      `Do you want to continue?`
    );

    if (!confirmed) return;

    setBusy(true);
    setMessage('');

    try {
      const { data, error } = await supabase.rpc('remove_branch_location', {
        p_branch_id: branch.id
      });

      if (error) throw error;

      setMessage(data?.message || 'Branch Supervisor and Branch Location deactivated. Historical records preserved.');
      await loadAll();
    } catch (error) {
      setMessage(`Removal failed: ${error.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function loginWithGoogle() {
    setBusy(true);
    setMessage('');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin, queryParams: { access_type: 'offline', prompt: 'select_account' } }
    });
    if (error) {
      setMessage(error.message);
      setBusy(false);
    }
  }

  async function login(e) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setMessage(error?.message || 'Signed in successfully.');
    setBusy(false);
  }

  async function loadSignupBranches() {
    const { data, error } = await supabase.rpc('get_active_branches_for_signup');
    if (error) setMessage(error.message);
    else setBranches(data || []);
  }

  async function registerAdministrator(e) {
    e.preventDefault();
    setMessage('');
    if (adminRegistration.password !== adminRegistration.confirm_password) {
      setMessage('Passwords do not match.');
      return;
    }
    if (adminRegistration.password.length < 6) {
      setMessage('Password must contain at least 6 characters.');
      return;
    }

    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: adminRegistration.email.trim(),
        password: adminRegistration.password,
        options: {
          data: {
            full_name: adminRegistration.full_name.trim(),
            alpha_nest_account_type: 'administrator'
          }
        }
      });

      if (error) throw error;

      if (data.session) {
        setMessage('Your account was created. The database is checking whether the first Administrator position is still available. Please sign in again if you are returned to the sign-in screen.');
      } else {
        setMessage('Registration started. Please open the confirmation email sent to ' + adminRegistration.email.trim() + '. Once you confirm it, the database will automatically assign the Administrator role if this is the first confirmed Administrator registration.');
      }
      setMode('login');
      setEmail(adminRegistration.email.trim());
      setPassword('');
      setAdminRegistration({ full_name: '', email: '', password: '', confirm_password: '' });
    } catch (error) {
      setMessage(error.message || 'Administrator registration could not be started.');
    } finally {
      setBusy(false);
    }
  }

  async function registerSupervisor(e) {
    e.preventDefault();
    setMessage('');
    if (registration.password !== registration.confirm_password) return setMessage('Passwords do not match.');
    if (registration.password.length < 6) return setMessage('Password must contain at least 6 characters.');
    if (registration.branch_choice === 'existing' && !registration.requested_branch_id) return setMessage('Please select a branch.');
    if (registration.branch_choice === 'new' && !registration.requested_branch_name.trim()) return setMessage('Enter the requested branch name.');
    setBusy(true);
    const metadata = {
      full_name: registration.full_name.trim(),
      phone: registration.phone.trim(),
      requested_branch_id: registration.branch_choice === 'existing' ? registration.requested_branch_id : '',
      requested_branch_name: registration.branch_choice === 'new' ? registration.requested_branch_name.trim() : '',
      requested_location: registration.branch_choice === 'new' ? registration.requested_location.trim() : ''
    };
    const { data, error } = await supabase.auth.signUp({
      email: registration.email.trim(),
      password: registration.password,
      options: { data: metadata }
    });
    setMessage(error?.message || (data.session
      ? 'Registration submitted. Awaiting admin approval.'
      : 'Registration submitted. Check your email to confirm your account.'));
    if (!error) setMode('login');
    setBusy(false);
  }

  async function submitGoogleSupervisorRequest(e) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    const { error } = await supabase.rpc('submit_google_supervisor_request', {
      p_phone: registration.phone.trim(),
      p_requested_branch_id: registration.branch_choice === 'existing' ? registration.requested_branch_id : null,
      p_requested_branch_name: registration.branch_choice === 'new' ? registration.requested_branch_name.trim() : null,
      p_requested_location: registration.branch_choice === 'new' ? registration.requested_location.trim() : null
    });
    if (error) setMessage(error.message);
    else {
      setMessage('Your application has been submitted. Await Administrator approval.');
      await loadAll();
    }
    setBusy(false);
  }

  async function approveSupervisor(applicant) {
    if (!window.confirm(`Approve ${applicant.full_name} as a supervisor?`)) return;
    setBusy(true);
    try {
      let branchId = applicant.requested_branch_id;
      if (!branchId) {
        const { data, error } = await supabase.from('branches').insert({
          name: applicant.requested_branch_name,
          supervisor_name: applicant.full_name,
          location: applicant.requested_location || '',
          active: true
        }).select('id').single();
        if (error) throw error;
        branchId = data.id;
      } else {
        const { error } = await supabase.from('branches')
          .update({ supervisor_name: applicant.full_name }).eq('id', branchId);
        if (error) throw error;
      }
      const { error } = await supabase.from('profiles').update({
        role: 'supervisor', branch_id: branchId, approval_status: 'approved'
      }).eq('id', applicant.id);
      if (error) throw error;
      setMessage('Supervisor approved successfully.');
      await loadAll();
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function rejectSupervisor(applicant) {
    if (!window.confirm(`Reject ${applicant.full_name}'s application?`)) return;
    const { error } = await supabase.from('profiles').update({ approval_status: 'rejected' }).eq('id', applicant.id);
    setMessage(error?.message || 'Application rejected.');
    await loadAll();
  }

  async function addBranch(e) {
    e.preventDefault();
    if (!isAdmin) return;
    setBusy(true);
    const { error } = await supabase.from('branches').insert(branchForm);
    setMessage(error?.message || 'Branch saved.');
    if (!error) {
      setBranchForm({ name: '', supervisor_name: '', location: '' });
      await loadAll();
    }
    setBusy(false);
  }

  async function savePurchase(e) {
    e.preventDefault();
    if (busy) return;
    const branchId = isSupervisor ? profile.branch_id : purchase.branch_id;
    if (!branchId) return setMessage('Please select a branch.');
    if (!purchase.purchase_date || !purchase.submission_date) return setMessage('Enter both dates.');
    if (purchase.sales_amount === '' || !Number.isFinite(Number(purchase.sales_amount)) || Number(purchase.sales_amount) < 0) return setMessage('Enter a valid purchase value.');
    if (purchase.gold_weight === '' || !Number.isFinite(Number(purchase.gold_weight)) || Number(purchase.gold_weight) <= 0) return setMessage('Enter a valid gold weight.');
    if (!units.includes(purchase.weight_unit)) return setMessage('Select a valid weight unit.');
    setBusy(true);
    setMessage('');
    const record = {
      branch_id: branchId,
      purchase_date: purchase.purchase_date,
      submission_date: purchase.submission_date,
      sales_amount: Number(purchase.sales_amount),
      gold_weight: Number(purchase.gold_weight),
      weight_unit: purchase.weight_unit,
      notes: purchase.notes || ''
    };
    const result = editingId
      ? await supabase.from('purchases').update(record).eq('id', editingId)
      : await supabase.from('purchases').insert({ ...record, created_by: session.user.id });
    if (result.error) setMessage(`Purchase not saved: ${result.error.message}`);
    else {
      setMessage(editingId
        ? 'Purchase updated. The change has been recorded in the audit log.'
        : 'Purchase saved successfully.');
      setPurchase(blankPurchase);
      setEditingId(null);
      await loadAll();
    }
    setBusy(false);
  }

  function startEdit(row) {
    setEditingId(row.id);
    setPurchase({
      branch_id: row.branch_id,
      purchase_date: row.purchase_date,
      submission_date: row.submission_date,
      sales_amount: String(row.sales_amount),
      gold_weight: String(row.gold_weight),
      weight_unit: row.weight_unit,
      notes: row.notes || ''
    });
    setTab('Purchases');
    setSidebarOpen(false);
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  }

  async function deletePurchase(row) {
    if (!window.confirm(`Delete this purchase of ${cash(row.sales_amount)} dated ${row.purchase_date}? This action will be recorded in the audit log.`)) return;
    setBusy(true);
    const { error } = await supabase.from('purchases').delete().eq('id', row.id);
    setMessage(error?.message || 'Purchase deleted. The deletion has been recorded in the audit log.');
    if (!error) await loadAll();
    setBusy(false);
  }

  async function saveTarget(e) {
    e.preventDefault();
    if (!isManager) return;
    if (!targetBranch || targetAmount === '' || Number(targetAmount) < 0) return setMessage('Choose a branch and enter a valid target.');
    setBusy(true);
    const { error } = await supabase.from('branch_sales_targets').upsert({
      branch_id: targetBranch,
      target_month: `${targetMonth}-01`,
      target_amount: Number(targetAmount),
      created_by: session.user.id
    }, { onConflict: 'branch_id,target_month' });
    setMessage(error?.message || 'Branch target saved.');
    if (!error) {
      setTargetAmount('');
      await loadAll();
    }
    setBusy(false);
  }

  function exportCsv() {
    const data = filteredRows.map(r => ({
      Branch: r.branches?.name || '',
      Location: r.branches?.location || '',
      Supervisor: r.branches?.supervisor_name || '',
      'Purchase date': r.purchase_date,
      'Submission date': r.submission_date,
      'Sales amount (GHS)': r.sales_amount,
      'Original weight': r.gold_weight,
      Unit: r.weight_unit,
      'Business pounds': toBusinessPounds(r.gold_weight, r.weight_unit).toFixed(3),
      Notes: r.notes || ''
    }));
    const headers = Object.keys(data[0] || {
      Branch: '', Location: '', Supervisor: '', 'Purchase date': '',
      'Submission date': '', 'Sales amount (GHS)': '', 'Original weight': '',
      Unit: '', 'Business pounds': '', Notes: ''
    });
    const quote = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [headers.map(quote).join(','), ...data.map(row => headers.map(h => quote(row[h])).join(','))].join('\r\n');
    const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Alpha-Nest-Report-${range.start}-to-${range.end}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const canEditRow = row => isManager || (isSupervisor && row.branch_id === profile?.branch_id);
  const canManageAny = isManager || isSupervisor;
  const monthTargets = targets.filter(t => t.target_month?.slice(0, 7) === currentMonth);
  const targetRows = monthTargets.map(t => {
    const sales = rows.filter(r => r.branch_id === t.branch_id && r.purchase_date?.slice(0, 7) === currentMonth)
      .reduce((s, r) => s + Number(r.sales_amount || 0), 0);
    return {
      ...t,
      sales,
      percent: Number(t.target_amount) > 0 ? sales / Number(t.target_amount) * 100 : 0
    };
  });

  if (!configured) return <main className="center"><section className="card">
    <h1>Alpha Nest Gold Enterprise</h1>
    <p>Connect Supabase using your Vercel environment variables.</p>
  </section></main>;

  if (!session) return <main
  className="center"
  style={{
  minHeight: '100vh',
  background: '#101B33',
  padding: '24px'
}}
>
    
{mode === 'welcome' ? (
  <section style={{
    position: 'relative',
    width: '100%',
    maxWidth: '440px',
    height: 'calc(100dvh - 32px)',
    minHeight: '560px',
    margin: 'auto',
    padding: '25px 22px',
    boxSizing: 'border-box',
    overflow: 'hidden',
    borderRadius: '25px',
    background: 'linear-gradient(155deg, #102C68 0%, #071735 65%, #030D22 100%)',
    border: '1px solid #C9A64B',
    boxShadow: '0 15px 45px rgba(0,0,0,0.4)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'space-between'
  }}>

    <div style={{
      position: 'absolute',
      width: '330px',
      height: '330px',
      border: '2px solid rgba(201,166,75,0.28)',
      borderRadius: '50%',
      bottom: '-220px',
      right: '-100px'
    }} />

    <div style={{
      position: 'absolute',
      width: '250px',
      height: '250px',
      border: '2px solid rgba(201,166,75,0.18)',
      borderRadius: '50%',
      bottom: '-175px',
      left: '-100px'
    }} />

    <div style={{
      position: 'relative',
      zIndex: 1,
      width: '100%',
      textAlign: 'center',
      marginTop: '35px'
    }}>
      <img
        src={loginBackground}
        alt="Alpha Nest Gold Enterprise"
        style={{
          width: '100%',
          maxWidth: '340px',
          height: 'auto',
          maxHeight: '340px',
          objectFit: 'contain'
        }}
      />

      <p style={{
        color: '#E8C66B',
        fontSize: '19px',
        fontStyle: 'italic',
        letterSpacing: '2px',
        marginTop: '5px'
      }}>
        Growing Together
      </p>
    </div>

    <div style={{
      position: 'relative',
      zIndex: 2,
      width: '100%',
      display: 'flex',
      flexDirection: 'column',
      gap: '16px',
      marginBottom: '35px'
    }}>

      <button
        type="button"
        onClick={() => setMode('login')}
        style={{
          minHeight: '58px',
          borderRadius: '35px',
          background: 'linear-gradient(90deg,#E9C66A,#C49A38)',
          color: '#071735',
          border: '2px solid #F4D98A',
          fontSize: '17px',
          fontWeight: 'bold',
          letterSpacing: '2px'
        }}
      >
        ♙ LOGIN
      </button>

      <button
        type="button"
        onClick={() => {
          setMode('register');
          loadSignupBranches();
          setMessage('');
        }}
        style={{
          minHeight: '58px',
          borderRadius: '35px',
          background: '#0A2048',
          color: '#E8C66B',
          border: '2px solid #C9A64B',
          fontSize: '15px',
          fontWeight: 'bold',
          letterSpacing: '1px'
        }}
      >
        SUPERVISOR REGISTER
      </button>

      <button
        type="button"
        onClick={() => setMode('admin-register')}
        style={{
          minHeight: '58px',
          borderRadius: '35px',
          background: '#0A2048',
          color: '#E8C66B',
          border: '2px solid #C9A64B',
          fontSize: '15px',
          fontWeight: 'bold',
          letterSpacing: '1px'
        }}
      >
        ADMINISTRATOR ACCESS
      </button>

    </div>
  </section>
) : mode === 'login' ? <form className="card form" onSubmit={login}>
      <div className="gold">◆</div>
      <h1>Alpha Nest Gold Enterprise</h1>
      <p>Management system sign in</p>
      <label>Email<input type="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label>Password<input type="password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
      <button disabled={busy}>{busy ? 'Please wait...' : 'Sign in'}</button>
      <button type="button" className="light" disabled={busy} onClick={loginWithGoogle}>Continue with Google</button>
      <p>{message}</p>
  <button
  type="button"
  className="light"
  onClick={() => {
    setMode('welcome');
    setMessage('');
  }}
>
  Back to Welcome
</button>
      <button type="button" className="light" onClick={() => {
        setMode('register');
        loadSignupBranches();
        setMessage('');
      }}>Register as supervisor</button>
      <button type="button" className="light" onClick={() => { setMode('admin-register'); setMessage(''); }}>Administrator Registration</button>
    </form> : mode === 'admin-register' ? <form className="card form" onSubmit={registerAdministrator}>
      <div className="gold">◆</div>
      <h1>Administrator Registration</h1>
      <p>Enter your details. We will send a confirmation email. The first person to confirm an Administrator registration will become the sole Administrator.</p>
      <label>Full name<input required autoComplete="name" value={adminRegistration.full_name} onChange={e => setAdminRegistration({ ...adminRegistration, full_name: e.target.value })} /></label>
      <label>Email address<input type="email" required autoComplete="email" value={adminRegistration.email} onChange={e => setAdminRegistration({ ...adminRegistration, email: e.target.value })} /></label>
      <label>Password<input type="password" required minLength={6} autoComplete="new-password" value={adminRegistration.password} onChange={e => setAdminRegistration({ ...adminRegistration, password: e.target.value })} /></label>
      <label>Confirm password<input type="password" required minLength={6} autoComplete="new-password" value={adminRegistration.confirm_password} onChange={e => setAdminRegistration({ ...adminRegistration, confirm_password: e.target.value })} /></label>
      <button disabled={busy}>{busy ? 'Please wait...' : 'Send confirmation email'}</button>
      <p>{message}</p>
      <button type="button" className="light" onClick={() => setMode('welcome')}>Back to welcome</button>
    </form> : <form className="card form" onSubmit={registerSupervisor}>
      <h1>Supervisor Registration</h1>
      <p>Your application requires administrator approval.</p>
      <label>Full name<input required value={registration.full_name} onChange={e => setRegistration({ ...registration, full_name: e.target.value })} /></label>
      <label>Phone number<input required value={registration.phone} onChange={e => setRegistration({ ...registration, phone: e.target.value })} /></label>
      <label>Email<input type="email" required value={registration.email} onChange={e => setRegistration({ ...registration, email: e.target.value })} /></label>
      <label>Password<input type="password" required value={registration.password} onChange={e => setRegistration({ ...registration, password: e.target.value })} /></label>
      <label>Confirm password<input type="password" required value={registration.confirm_password} onChange={e => setRegistration({ ...registration, confirm_password: e.target.value })} /></label>
      <label>Branch Location Request<select required value={registration.branch_choice} onChange={e => setRegistration({
        ...registration, branch_choice: e.target.value, requested_branch_id: '', requested_branch_name: ''
      })}>
        <option value="">Choose an option</option>
        <option value="existing">Select existing Branch Location</option>
        <option value="new">Request new Branch Location</option>
      </select></label>
      {registration.branch_choice === 'existing' && <label>Select Branch Location<select required value={registration.requested_branch_id} onChange={e => setRegistration({ ...registration, requested_branch_id: e.target.value })}>
        <option value="">Choose Branch Location</option>
        {branches.map(b => <option key={b.id} value={b.id}>{b.name} — {b.location}</option>)}
      </select></label>}
      {registration.branch_choice === 'new' && <>
        <label>Requested Branch Location name<input required value={registration.requested_branch_name} onChange={e => setRegistration({ ...registration, requested_branch_name: e.target.value })} /></label>
        <label>Requested Branch location<input required value={registration.requested_location} onChange={e => setRegistration({ ...registration, requested_location: e.target.value })} /></label>
      </>}
      <button disabled={busy}>Submit registration</button>

<p>{message}</p>

<button
  type="button"
  className="light"
  onClick={() => {
    setMode('welcome');
    setMessage('');
  }}
>
  Back to Welcome
</button>

</form>}
  </main>;

  if (!profile) return <main className="center"><section className="card">
    <p>{message || 'Loading your account...'}</p>
    <button onClick={() => supabase.auth.signOut()}>Sign out</button>
  </section></main>;

  if (session.user.user_metadata?.alpha_nest_account_type === 'administrator' && profile.role !== 'admin') return <main className="center">
    <section className="card">
      <h1>Administrator Registration Closed</h1>
      <p>Your email has been confirmed, but the first Administrator position has already been claimed. This account has not been given Administrator access.</p>
      <button className="light" onClick={() => supabase.auth.signOut()}>Sign out</button>
    </section>
  </main>;

  if (profile.role === 'supervisor' && profile.approval_status === 'pending' &&
    (!profile.phone || (!profile.requested_branch_id && !profile.requested_branch_name))) {
    return <main className="center"><form className="card form" onSubmit={submitGoogleSupervisorRequest}>
      <h1>Complete Supervisor Registration</h1>
      {profile.avatar_url && <img src={profile.avatar_url} alt="Google profile" referrerPolicy="no-referrer"
        style={{ width: 80, height: 80, borderRadius: '50%', objectFit: 'cover' }} />}
      <p>{profile.full_name}</p><p>{profile.email}</p>
      <label>Phone number<input required value={registration.phone} onChange={e => setRegistration({ ...registration, phone: e.target.value })} /></label>
      <label>Branch Location Request<select required value={registration.branch_choice} onChange={e => setRegistration({
        ...registration, branch_choice: e.target.value, requested_branch_id: '', requested_branch_name: ''
      })}>
        <option value="">Choose an option</option>
        <option value="existing">Select existing Branch Location</option>
        <option value="new">Request new Branch Location</option>
      </select></label>
      {registration.branch_choice === 'existing' && <label>Select Branch Location<select required value={registration.requested_branch_id} onChange={e => setRegistration({ ...registration, requested_branch_id: e.target.value })}>
        <option value="">Choose Branch Location</option>
        {branches.map(b => <option key={b.id} value={b.id}>{b.name} — {b.location}</option>)}
      </select></label>}
      {registration.branch_choice === 'new' && <>
        <label>Requested Branch Location name<input required value={registration.requested_branch_name} onChange={e => setRegistration({ ...registration, requested_branch_name: e.target.value })} /></label>
        <label>Requested Branch location<input required value={registration.requested_location} onChange={e => setRegistration({ ...registration, requested_location: e.target.value })} /></label>
      </>}
      <button disabled={busy}>Submit application</button><p>{message}</p>
      <button type="button" className="light" onClick={() => supabase.auth.signOut()}>Sign out</button>
    </form></main>;
  }

  if (profile.approval_status !== 'approved' && profile.role === 'supervisor') return <main className="center">
    <section className="card">
      <h1>{profile.approval_status === 'rejected' ? 'Application not approved' : 'Application pending'}</h1>
      <p>{profile.approval_status === 'rejected' ? 'Please contact the administrator.' : 'Your application is awaiting administrator approval.'}</p>
      <button onClick={loadAll}>Check status</button>
      <button className="light" onClick={() => supabase.auth.signOut()}>Sign out</button>
    </section>
  </main>;

  return <div className="layout">
    <div className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`} onClick={() => setSidebarOpen(false)} />
    <aside className={sidebarOpen ? 'mobile-open' : ''}>
      <button type="button" className="mobile-close" onClick={() => setSidebarOpen(false)}>✕ Close menu</button>
      <div className="brand"><span>◆</span><b>ALPHA NEST</b><small>GOLD ENTERPRISE</small></div>
      <div className="sidebar-section-label">MAIN MENU</div>
      {[
        'Dashboard', 'Branches', 'Purchases', 'Reports',
        ...(canSeeLeaderboard ? ['Leaderboard'] : []),
        ...(isManager ? ['Targets', 'Audit Trail'] : []),
        ...(isAdmin ? [`Approvals (${pending.length})`] : [])
      ].map(label => {
        const name = label.startsWith('Approvals') ? 'Approvals' : label;
        const displayLabel = name === 'Branches' ? 'Branch Locations' : label;
        const navIcons = {
          Dashboard: '▦', Branches: '⌂', Purchases: '◇', Reports: '▤',
          Leaderboard: '🏆', Targets: '◎', 'Audit Trail': '◷', Approvals: '✓'
        };
        return <button key={name} type="button" className={tab === name ? 'selected' : ''}
          onClick={() => { setTab(name); setSidebarOpen(false); }}>
          <span className="nav-icon">{navIcons[name] || '•'}</span><span>{displayLabel}</span>
        </button>;
      })}
      <div className="user">
        <div className="profile-display">
          {profile.avatar_url ? <img src={profile.avatar_url} alt="Profile" referrerPolicy="no-referrer" className="profile-avatar" /> :
            <div className="profile-avatar profile-avatar-placeholder">{(profile.full_name || session.user.email || 'U').charAt(0).toUpperCase()}</div>}
          <div className="profile-information">
            <strong>{profile.full_name || session.user.email}</strong>
            <small>{profile.role === 'admin' ? 'Administrator' : profile.role === 'supervisor' ? 'Branch Supervisor' : profile.role === 'management' ? 'Management' : profile.role}</small>
          </div>
        </div>
        {isSupervisor && ownBranch && <div className="profile-branch">
          <small>ASSIGNED BRANCH LOCATION</small><strong>{ownBranch.name}</strong><small>{locationText(ownBranch.location)}</small>
        </div>}
      </div>
      <div className="sidebar-actions">
        <button type="button" onClick={() => { loadAll(); setSidebarOpen(false); }} disabled={busy}>
          <span>↻</span>{busy ? 'Refreshing...' : 'Refresh data'}
        </button>
        <button type="button" className="sign-out" onClick={() => supabase.auth.signOut()}><span>↪</span>Sign out</button>
      </div>
    </aside>

    <main>
      <header>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button type="button" className="mobile-menu-toggle" aria-label="Open navigation menu" onClick={() => setSidebarOpen(true)}>☰</button>
          <div><small>COMPANY OPERATIONS</small><h1>{tab === 'Branches' ? 'Branch Locations' : tab}</h1></div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ padding: '9px 13px', borderRadius: 8, fontSize: 11, fontWeight: 800, letterSpacing: 1,
            background: '#c69a36', color: '#17120a', border: '1px solid #e7c66c' }}>
            {profile.role === 'admin' ? 'ADMINISTRATOR' : profile.role === 'management' ? 'MANAGEMENT' :
              profile.role === 'supervisor' ? 'BRANCH SUPERVISOR' : 'UNASSIGNED ROLE'}
          </span>
        </div>
      </header>

      {message && <p className="message">{message}</p>}
      {busy && <p>Loading...</p>}

      {tab === 'Dashboard' && <>
        <section className="dashboard-welcome">
          <div><span className="eyebrow">ALPHA NEST GOLD ENTERPRISE</span>
            <h2>Executive Overview</h2><p>Company performance and business intelligence</p></div>
          <div className="dashboard-date"><span>REPORTING PERIOD</span><strong>{monthName(currentMonth)}</strong></div>
        </section>

        <section className="card analytics-card">
          <div className="analytics-heading"><div>
            <span className="eyebrow">MONTHLY LEADERSHIP</span><h2>Branch Location Champions 🏆</h2>
            <p>Top-performing locations this month</p>
          </div><span className="chart-period">MONTHLY</span></div>
          {leaderboardLoading ? <p>Calculating monthly champions...</p> :
            leaderboardItems.length ? <div className="champion-grid">
              {[...leaderboardItems].sort((a, b) => Number(b.total_sales || 0) - Number(a.total_sales || 0)).slice(0, 3).map((item, index) =>
                <div className={`champion-card champion-${index + 1}`} key={item.branch_id}>
                  <span className="champion-medal">{['🥇', '🥈', '🥉'][index]}</span>
                  <small>{['FIRST PLACE', 'SECOND PLACE', 'THIRD PLACE'][index]}</small>
                  <strong>{item.location || item.branch_name}</strong>
                  <h3>{cash(item.total_sales)}</h3>
                  <span>{Number(item.transactions || 0)} transactions</span>
                </div>)}
            </div> : <p>No monthly champions available yet.</p>}
        </section>

        <div className="stats">
          <Stat label="Active Branch Locations" value={branches.filter(b => b.active).length} icon="🏢" note="Currently active locations" />
          <Stat label="Purchase Entries" value={rows.length} icon="📋" note="Records available to your account" />
          <Stat label="All-Time Sales" value={cash(rows.reduce((s, r) => s + Number(r.sales_amount || 0), 0))} icon="💰" note="Total recorded sales" />
          <Stat label="This Month's Sales" value={cash(rows.filter(r => r.purchase_date?.slice(0, 7) === currentMonth).reduce((s, r) => s + Number(r.sales_amount || 0), 0))} icon="📈" note="Current month performance" />
          <Stat label="Business Pounds" value={pounds(rows.reduce((s, r) => s + toBusinessPounds(r.gold_weight, r.weight_unit), 0))} icon="⚖️" note="All-time converted gold weight" />
        </div>

        <div className="analytics-layout">
          <SalesTrendChart rows={rows} />
          <BranchAnalytics items={leaderboardItems} loading={leaderboardLoading} />
        </div>

        {isManager && <TargetProgress targets={targetRows} title={`Monthly Targets — ${monthName(currentMonth)}`} />}

        <section className="card analytics-card">
          <div className="analytics-heading"><div>
            <span className="eyebrow">LATEST ACTIVITY</span><h2>Recent Purchases</h2>
            <p>Latest purchase records available to your account</p>
          </div></div>
          <PurchaseTable rows={rows.slice(0, 10)} canManage={false} />
        </section>
      </>}

      {tab === 'Branches' && <div className="columns">
        {isAdmin && <form className="card form" onSubmit={addBranch}>
          <h2>Register Branch Location</h2>
          <label>Branch name<input required value={branchForm.name} onChange={e => setBranchForm({ ...branchForm, name: e.target.value })} /></label>
          <label>Branch Supervisor<input required value={branchForm.supervisor_name} onChange={e => setBranchForm({ ...branchForm, supervisor_name: e.target.value })} /></label>
          <label>Branch Location<input value={branchForm.location} onChange={e => setBranchForm({ ...branchForm, location: e.target.value })} /></label>
          <button disabled={busy}>Save Branch Location</button>
        </form>}
        <section className="card">
          <h2>Saved Branch Locations</h2>
          {visibleBranches.map(b => <div className="line" key={b.id}>
            <BranchDetails branch={b} />
            {isManager && b.supervisor_name?.trim() && <div style={{ marginTop: 12 }}>
              <button
                type="button"
                className="light"
                disabled={busy}
                onClick={() => removeBranchLocation(b)}
              >
                Remove Supervisor &amp; Location
              </button>
            </div>}
          </div>)}
          {!visibleBranches.length && <p>No active Branch Locations available.</p>}
          {isManager && <p style={{ marginTop: 16, fontSize: 12, opacity: 0.8 }}>
            Removing a Branch Location deactivates its assigned supervisor and preserves historical company records.
          </p>}
        </section>
      </div>}

      {tab === 'Purchases' && <div className="columns">
        <form className="card form" onSubmit={savePurchase}>
          <h2>{editingId ? 'Edit purchase record' : 'Record gold purchase'}</h2>
          {isSupervisor ? <label>Branch Location<input readOnly value={ownBranch ? `${ownBranch.name} — ${locationText(ownBranch.location)}` : 'Branch not assigned'} /></label> :
            <label>Branch Location<select required value={purchase.branch_id} onChange={e => setPurchase({ ...purchase, branch_id: e.target.value })}>
              <option value="">Choose branch Location</option>
              {branches.filter(b => b.active).map(b => <option key={b.id} value={b.id}>{b.name} — {b.location}</option>)}
            </select></label>}
          <div className="two">
            <label>Purchase date<input type="date" required value={purchase.purchase_date} onChange={e => setPurchase({ ...purchase, purchase_date: e.target.value })} /></label>
            <label>Submission date<input type="date" required value={purchase.submission_date} onChange={e => setPurchase({ ...purchase, submission_date: e.target.value })} /></label>
          </div>
          <label>Purchase value (GH₵)<input type="number" min="0" step=".01" required value={purchase.sales_amount} onChange={e => setPurchase({ ...purchase, sales_amount: e.target.value })} /></label>
          <div className="two">
            <label>Gold weight<input type="number" min="0" step=".001" required value={purchase.gold_weight} onChange={e => setPurchase({ ...purchase, gold_weight: e.target.value })} /></label>
            <label>Unit<select value={purchase.weight_unit} onChange={e => setPurchase({ ...purchase, weight_unit: e.target.value })}>{units.map(u => <option key={u}>{u}</option>)}</select></label>
          </div>
          <section className="card"><small>Automatic business-pound conversion</small><h2>{pounds(conversion)}</h2><small>40 carats or 8 grams = 1 business pound.</small></section>
          <label>Notes<textarea value={purchase.notes} onChange={e => setPurchase({ ...purchase, notes: e.target.value })} /></label>
          <button disabled={busy}>{busy ? 'Saving...' : editingId ? 'Update purchase' : 'Save purchase'}</button>
          {editingId && <button type="button" className="light" onClick={() => { setEditingId(null); setPurchase(blankPurchase); }}>Cancel edit</button>}
        </form>
        <section className="card"><h2>Purchase history</h2>
          <PurchaseTable rows={rows} canManage={canManageAny}
            onEdit={r => canEditRow(r) && startEdit(r)}
            onDelete={r => canEditRow(r) && deletePurchase(r)} />
          {isSupervisor && <small>You can edit or delete purchases belonging to your assigned branch only.</small>}
        </section>
      </div>}

      {tab === 'Reports' && <section className="card">
        <h2>Weekly and Monthly Sales Reports</h2>
        <div className="two">
          <label>Reporting period<select value={period} onChange={e => setPeriod(e.target.value)}>
            <option value="weekly">Weekly</option><option value="monthly">Monthly</option>
          </select></label>
          {period === 'weekly' ?
            <label>Select a date in the week<input type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)} /></label> :
            <label>Select month<input type="month" value={filterMonth} onChange={e => setFilterMonth(e.target.value)} /></label>}
        </div>
        <p>Period: <b>{range.start}</b> to <b>{range.end}</b></p>
        <div className="stats">
          <Stat label="Total sales" value={cash(totalSales)} icon="💰" />
          <Stat label="Transactions" value={filteredRows.length} icon="📋" />
          <Stat label="Business pounds" value={pounds(totalWeight)} icon="⚖️" />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '14px 0' }}>
          <button onClick={exportCsv}>Download Excel-compatible CSV</button>
          <button className="light" onClick={() => window.print()}>Print / Save as PDF</button>
        </div>
        <h3>Branch Location performance</h3><Performance rows={filteredRows} branches={visibleBranches} />
        <h3>Purchase records</h3><PurchaseTable rows={filteredRows} canManage={false} />
      </section>}

      {tab === 'Leaderboard' && canSeeLeaderboard && <section className="card">
        <h2>Company-wide Branch Location Leaderboard</h2>
        <p>Company totals are retrieved through the secure leaderboard function. Individual purchase details remain restricted by branch permissions.</p>
        <p>Reporting period: <b>{range.start}</b> to <b>{range.end}</b>. Change the period in Reports.</p>
        {leaderboardLoading ? <p>Loading Branch Location rankings...</p> :
          leaderboardItems.length ? <div className="scroll"><table>
            <thead><tr><th>Rank</th><th>Branch Location</th><th>Total sales</th><th>Transactions</th><th>Business pounds</th></tr></thead>
            <tbody>{leaderboardItems.map((item, i) => <tr key={item.branch_id}>
              <td>{i + 1}</td>
              <td><BranchDetails branch={{ name: item.branch_name, location: item.location, supervisor_name: item.supervisor_name }} /></td>
              <td>{cash(item.total_sales)}</td><td>{Number(item.transactions || 0)}</td><td>{pounds(item.total_business_pounds)}</td>
            </tr>)}</tbody>
          </table></div> : <p>No company-wide ranking records for this period.</p>}
      </section>}

      {tab === 'Targets' && isManager && <div className="columns">
        <form className="card form" onSubmit={saveTarget}>
          <h2>Set monthly Branch Location target</h2>
          <label>Branch Location<select required value={targetBranch} onChange={e => setTargetBranch(e.target.value)}>
            <option value="">Choose branch Location</option>
            {branches.filter(b => b.active).map(b => <option key={b.id} value={b.id}>{b.name} — {b.location}</option>)}
          </select></label>
          <label>Target month<input type="month" required value={targetMonth} onChange={e => setTargetMonth(e.target.value)} /></label>
          <label>Sales target (GH₵)<input type="number" min="0" step=".01" required value={targetAmount} onChange={e => setTargetAmount(e.target.value)} /></label>
          <button disabled={busy}>Save target</button>
        </form>
        <section className="card"><h2>Branch Location Target Progress — {monthName(currentMonth)}</h2>
          {targetRows.length ? targetRows.map(t => <div className="line" key={t.id}>
            <div><BranchDetails branch={t.branches} />
              <p>Target: {cash(t.target_amount)} · Sales: {cash(t.sales)} · Progress: {t.percent.toFixed(1)}%</p>
              <div style={{ height: 10, background: '#eee', borderRadius: 8 }}>
                <div style={{ height: 10, width: `${Math.min(100, t.percent)}%`, background: '#c69a36', borderRadius: 8 }} />
              </div>
            </div>
          </div>) : <p>No targets have been set for this month.</p>}
        </section>
      </div>}

      {tab === 'Audit Trail' && isManager && <>
        <section className="card">
          <h2>Purchase Audit History</h2>
          <p>Audit records are generated automatically when purchases are created, edited or deleted.</p>
          {audit.length ? <div className="audit-list" style={{ display: 'grid', gap: 16 }}>
            {audit.map(a => <div className="card audit-entry" key={a.id} style={{ padding: 16, border: '1px solid #b99a50', borderRadius: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <h3 style={{ margin: 0 }}>Purchase Record</h3><strong>{a.action}</strong>
              </div>
              <hr />
              <p><strong>When:</strong><br />{new Date(a.changed_at).toLocaleString()}</p>
              <p><strong>Branch Location:</strong><br />{branches.find(b => String(b.id) === String(a.branch_id))?.location || 'Location unavailable'}</p>
              <p><strong>Changed by:</strong><br />{a.staff_name || 'Unknown staff'}</p>
              <p><strong>Purchase ID:</strong><br /><span style={{ overflowWrap: 'anywhere', fontSize: 12 }}>{a.purchase_id}</span></p>
              <details><summary style={{ cursor: 'pointer', fontWeight: 'bold' }}>View Before / After Details</summary>
                <div style={{ marginTop: 12 }}>
                  <strong>Before</strong><pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 12 }}>{a.old_data ? JSON.stringify(a.old_data, null, 2) : '—'}</pre>
                  <hr /><strong>After</strong><pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 12 }}>{a.new_data ? JSON.stringify(a.new_data, null, 2) : '—'}</pre>
                </div>
              </details>
            </div>)}
          </div> : <p>No purchase audit entries available.</p>}
        </section>

        <section className="card" style={{ marginTop: 20 }}>
          <h2>Branch Removal History</h2>
          <p>Records of Branch Supervisors and Branch Locations deactivated by Administrator or Management. These records are retained for company reference.</p>
          {branchRemovalAudit.length ? <div className="audit-list" style={{ display: 'grid', gap: 16 }}>
            {branchRemovalAudit.map(a => <div className="card audit-entry" key={a.id} style={{ padding: 16, border: '1px solid #b99a50', borderRadius: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0 }}>Branch Location Deactivation</h3>
                <strong>{a.action}</strong>
              </div>
              <hr />
              <p><strong>Date and time:</strong><br />{new Date(a.created_at).toLocaleString()}</p>
              <p><strong>Supervisor:</strong><br />{a.supervisor_name || 'Name unavailable'}</p>
              <p><strong>Supervisor email:</strong><br />{a.supervisor_email || 'Not recorded'}</p>
              <p><strong>Branch:</strong><br />{a.branch_name || 'Name unavailable'}</p>
              <p><strong>Branch Location:</strong><br />{locationText(a.branch_location)}</p>
              <p><strong>Action performed by:</strong><br />{a.performed_by_role === 'admin' ? 'Administrator' : a.performed_by_role === 'management' ? 'Management' : a.performed_by_role || 'Unknown role'}</p>
              <p><strong>Recorded actor ID:</strong><br /><span style={{ overflowWrap: 'anywhere', fontSize: 12 }}>{a.performed_by || 'Not recorded'}</span></p>
              <p><strong>Supervisor account ID:</strong><br /><span style={{ overflowWrap: 'anywhere', fontSize: 12 }}>{a.supervisor_id || 'Not recorded'}</span></p>
              <p><strong>Branch record ID:</strong><br /><span style={{ overflowWrap: 'anywhere', fontSize: 12 }}>{a.branch_id || 'Not recorded'}</span></p>
            </div>)}
          </div> : <p>No Branch Supervisor or Branch Location removal records available.</p>}
        </section>
      </>}

      {tab === 'Approvals' && isAdmin && <section className="card">
        <h2>Branch Supervisor Applications</h2>
        {pending.length ? pending.map(a => <div className="card" key={a.id}>
          <h3>{a.full_name}</h3><p>Email: {a.email} · Phone: {a.phone}</p>
          <p>Branch Location: {a.requested_branch_name || branches.find(b => b.id === a.requested_branch_id)?.location || 'Not specified'}</p>
          <button disabled={busy} onClick={() => approveSupervisor(a)}>Approve</button>{' '}
          <button className="light" disabled={busy} onClick={() => rejectSupervisor(a)}>Reject</button>
        </div>) : <p>No pending branch supervisor applications.</p>}
      </section>}

      <footer>Alpha Nest Gold Enterprise · Internal management system</footer>
    </main>
  </div>;
}
