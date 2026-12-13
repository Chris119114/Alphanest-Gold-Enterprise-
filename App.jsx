
import React, { useEffect, useMemo, useState } from 'react';
import { supabase, configured } from './supabase';

const today = new Date().toISOString().slice(0, 10);
const currentMonth = today.slice(0, 7);

const units = [
  'Carat (C.T.)',
  'Grams',
  'Ounces',
  'Tola',
  'Kilograms'
];

const gramsPerUnit = {
  'Carat (C.T.)': 0.2,
  Grams: 1,
  Ounces: 31.1034768,
  Tola: 11.6638038,
  Kilograms: 1000
};

function toBusinessPounds(weight, unit) {
  const n = Number(weight || 0);

  return Number.isFinite(n) && n > 0
    ? n * (gramsPerUnit[unit] || 0) / 8
    : 0;
}

const cash = n => new Intl.NumberFormat('en-GH', {
  style: 'currency',
  currency: 'GHS'
}).format(Number(n || 0));

const pounds = n => `${Number(n || 0).toFixed(3)} lb`;

function locationText(value, branches = []) {
  if (!value) return 'Location not set';

  const branch = branches.find(b => b.id === value);

  if (branch) {
    return branch.name || branch.location || 'Location not set';
  }

  return typeof value === 'string'
    ? value
    : 'Location not set';
}

function supervisorText(value, branches = []) {
  if (!value) return 'Not assigned';

  const branch = branches.find(b => b.id === value);

  if (branch) {
    return branch.supervisor_name || 'Not assigned';
  }

  return typeof value === 'string'
    ? value
    : 'Not assigned';
}

const monthName = m => new Date(`${m}-01T00:00:00`).toLocaleDateString(
  'en-GH',
  {
    month: 'long',
    year: 'numeric'
  }
);

function dateString(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function weekRange(value) {
  const d = new Date(`${value}T00:00:00`);
  const day = d.getDay();

  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day));

  const start = dateString(d);

  d.setDate(d.getDate() + 6);

  return {
    start,
    end: dateString(d)
  };
}

function monthRange(value) {
  const [y, m] = value.split('-').map(Number);

  return {
    start: `${value}-01`,
    end: dateString(new Date(y, m, 0))
  };
}

function getRange(period, date, month) {
  return period === 'weekly'
    ? weekRange(date)
    : monthRange(month);
}

function BranchDetails({ branch }) {
  return (
    <div style={{ display: 'grid', gap: 3 }}>
      <b>
        {branch?.name || branch?.location || 'Branch Location'}
      </b>

      <small>
        Branch Location: {locationText(branch?.location)}
      </small>

      <small>
        Branch Supervisor: {supervisorText(branch?.supervisor_name)}
      </small>
    </div>
  );
}

function Stat({ label, value, icon = '◆', note = '' }) {
  return (
    <article className="executive-stat">
      <div className="executive-stat-top">
        <small>{label}</small>
        <span aria-hidden="true">{icon}</span>
      </div>

      <strong>{value}</strong>

      {note && (
        <small className="executive-stat-note">
          {note}
        </small>
      )}
    </article>
  );
}

function SalesTrendChart({ rows }) {
  const chartData = useMemo(() => {
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date();

      d.setDate(1);
      d.setMonth(d.getMonth() - (5 - i));

      const key = `${d.getFullYear()}-${String(
        d.getMonth() + 1
      ).padStart(2, '0')}`;

      const sales = rows
        .filter(r => r.purchase_date?.slice(0, 7) === key)
        .reduce(
          (sum, r) => sum + Number(r.sales_amount || 0),
          0
        );

      return {
        key,
        label: d.toLocaleDateString('en-GH', {
          month: 'short'
        }),
        sales
      };
    });
  }, [rows]);

  const max = Math.max(1, ...chartData.map(x => x.sales));

  const points = chartData.map((x, i) => ({
    ...x,
    x: 35 + i * 106,
    y: 150 - (x.sales / max) * 112
  }));

  const line = points.map(p => `${p.x},${p.y}`).join(' ');

  return (
    <section className="card analytics-card">
      <div className="analytics-heading">
        <div>
          <span className="eyebrow">SALES ANALYSIS</span>
          <h2>Sales Trend — Last 6 Months</h2>
          <p>
            Monthly sales totals from purchase records available to your account.
          </p>
        </div>
      </div>

      <div className="chart-wrap">
        <svg
          viewBox="0 0 600 195"
          role="img"
          aria-label="Sales trend over the last six months"
          className="sales-chart"
        >
          {[38, 94, 150].map(y => (
            <line
              key={y}
              x1="25"
              y1={y}
              x2="575"
              y2={y}
              stroke="currentColor"
              opacity=".13"
              strokeDasharray="4 5"
            />
          ))}

          <polyline
            points={line}
            fill="none"
            stroke="#c69a36"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {points.map(p => (
            <g key={p.key}>
              <circle
                cx={p.x}
                cy={p.y}
                r="5"
                fill="#c69a36"
              />

              <text
                x={p.x}
                y="178"
                textAnchor="middle"
                fontSize="12"
                fill="currentColor"
              >
                {p.label}
              </text>

              <title>
                {`${p.label}: ${cash(p.sales)}`}
              </title>
            </g>
          ))}
        </svg>
      </div>

      <div className="chart-month-values">
        {chartData.map(x => (
          <div key={x.key}>
            <small>{x.label}</small>
            <strong>{cash(x.sales)}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

function BranchAnalytics({ items, loading }) {
  const sorted = [...items].sort(
    (a, b) => Number(b.total_sales || 0) - Number(a.total_sales || 0)
  );

  const max = Math.max(
    1,
    ...sorted.map(x => Number(x.total_sales || 0))
  );

  return (
    <section className="card analytics-card">
      <div className="analytics-heading">
        <div>
          <span className="eyebrow">COMPANY-WIDE PERFORMANCE</span>
          <h2>Branch Location Comparison</h2>
          <p>Sales and converted business pounds by location.</p>
        </div>
      </div>

      {loading ? (
        <p>Loading Branch Location comparison...</p>
      ) : sorted.length ? (
        <div className="branch-analytics-list">
          {sorted.map((item, index) => {
            const sales = Number(item.total_sales || 0);

            return (
              <div
                className="branch-analytics-item"
                key={item.branch_id || index}
              >
                <div className="branch-analytics-heading">
                  <strong>
                    {index + 1}. {item.location || item.branch_name || item.name || 'Branch Location'}
                  </strong>

                  <strong>{cash(sales)}</strong>
                </div>

                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${sales / max * 100}%`
                    }}
                  />
                </div>

                <small>
                  {Number(item.transactions || 0)} transactions · {pounds(item.total_business_pounds || item.business_pounds || 0)}
                </small>
              </div>
            );
          })}
        </div>
      ) : (
        <p>No Branch Location comparison data available yet.</p>
      )}
    </section>
  );
}

function TargetProgress({ targets, title }) {
  return (
    <section className="card analytics-card">
      <div className="analytics-heading">
        <div>
          <span className="eyebrow">PERFORMANCE MANAGEMENT</span>
          <h2>{title}</h2>
          <p>Sales progress against assigned monthly targets.</p>
        </div>
      </div>

      {targets.length ? (
        <div className="target-progress-list">
          {targets.map(t => (
            <div
              className="target-progress-item"
              key={t.id || t.branch_id}
            >
              <div className="branch-analytics-heading">
                <strong>
                  {t.branches?.location || t.branches?.name || 'Branch Location'}
                </strong>

                <strong>
                  {Number(t.percent || 0).toFixed(1)}%
                </strong>
              </div>

              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{
                    width: `${Math.min(100, Math.max(0, t.percent || 0))}%`
                  }}
                />
              </div>

              <small>
                Sales: {cash(t.sales)} · Target: {cash(t.target_amount)} · Remaining: {cash(Math.max(0, Number(t.target_amount || 0) - Number(t.sales || 0)))}
              </small>
            </div>
          ))}
        </div>
      ) : (
        <p>No monthly targets have been set.</p>
      )}
    </section>
  );
}

function Performance({ rows, branches }) {
  const items = branches.map(b => {
    const list = rows.filter(r => r.branch_id === b.id);

    return {
      branch: b,
      sales: list.reduce(
        (s, r) => s + Number(r.sales_amount || 0),
        0
      ),
      count: list.length,
      weight: list.reduce(
        (s, r) => s + toBusinessPounds(r.gold_weight, r.weight_unit),
        0
      )
    };
  }).sort((a, b) => b.sales - a.sales);

  const max = Math.max(1, ...items.map(x => x.sales));

  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>Rank</th>
            <th>Branch Location</th>
            <th>Sales</th>
            <th>Transactions</th>
            <th>Business pounds</th>
          </tr>
        </thead>

        <tbody>
          {items.map((x, i) => (
            <tr key={x.branch.id}>
              <td>{i + 1}</td>

              <td>
                <BranchDetails branch={x.branch} />
              </td>

              <td>
                {cash(x.sales)}

                <div
                  style={{
                    height: 7,
                    background: '#eee',
                    borderRadius: 8,
                    marginTop: 6
                  }}
                >
                  <div
                    style={{
                      width: `${x.sales / max * 100}%`,
                      height: 7,
                      background: '#c69a36',
                      borderRadius: 8
                    }}
                  />
                </div>
              </td>

              <td>{x.count}</td>
              <td>{pounds(x.weight)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PurchaseTable({
  rows,
  canManage,
  onEdit,
  onDelete
}) {
  if (!rows.length) {
    return <p>No purchase records found.</p>;
  }

  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>Branch Location</th>
            <th>Purchase date</th>
            <th>Submitted</th>
            <th>Value</th>
            <th>Original weight</th>
            <th>Business pounds</th>
            {canManage && <th>Actions</th>}
          </tr>
        </thead>

        <tbody>
          {rows.map(r => (
            <tr key={r.id}>
              <td>
                <BranchDetails branch={r.branches} />
              </td>

              <td>{r.purchase_date}</td>
              <td>{r.submission_date || '—'}</td>
              <td>{cash(r.sales_amount)}</td>

              <td>
                {r.gold_weight} {r.weight_unit}
              </td>

              <td>
                {pounds(toBusinessPounds(r.gold_weight, r.weight_unit))}
              </td>

              {canManage && (
                <td>
                  <button
                    type="button"
                    onClick={() => onEdit(r)}
                  >
                    Edit
                  </button>{' '}

                  <button
                    type="button"
                    className="light"
                    onClick={() => onDelete(r)}
                  >
                    Delete
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);

  const [branches, setBranches] = useState([]);
  const [rows, setRows] = useState([]);
  const [pending, setPending] = useState([]);
  const [targets, setTargets] = useState([]);
  const [audit, setAudit] = useState([]);

  const [leaderboardItems, setLeaderboardItems] = useState([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);

  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const [tab, setTab] = useState('Dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [registration, setRegistration] = useState({
    full_name: '',
    phone: '',
    email: '',
    password: '',
    confirm_password: '',
    branch_choice: '',
    requested_branch_id: '',
    requested_branch_name: '',
    requested_location: ''
  });

  const [branchForm, setBranchForm] = useState({
    name: '',
    supervisor_name: '',
    location: ''
  });

  const blankPurchase = {
    branch_id: '',
    purchase_date: today,
    submission_date: today,
    sales_amount: '',
    gold_weight: '',
    weight_unit: units[0],
    notes: ''
  };

  const [purchase, setPurchase] = useState(blankPurchase);
  const [editingId, setEditingId] = useState(null);

  // Company reporting periods: weekly and monthly only.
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
    : branches.filter(b => b.active !== false);

  const filteredRows = useMemo(() => {
    return rows.filter(r =>
      r.purchase_date >= range.start &&
      r.purchase_date <= range.end
    );
  }, [rows, range.start, range.end]);

  const totalSales = rows.reduce(
    (s, r) => s + Number(r.sales_amount || 0),
    0
  );

  const totalWeight = rows.reduce(
    (s, r) => s + toBusinessPounds(r.gold_weight, r.weight_unit),
    0
  );

  const ownBranch = branches.find(
    b => b.id === profile?.branch_id
  );

  const conversion = toBusinessPounds(
    purchase.gold_weight,
    purchase.weight_unit
  );

  const canEditRow = row =>
    isManager ||
    (isSupervisor && row.branch_id === profile?.branch_id);

  const canManageAny = isManager || isSupervisor;

  // Secure company-wide leaderboard.
  // Supervisors receive summary information only.
  useEffect(() => {
    if (
      !session ||
      !profile ||
      !canSeeLeaderboard ||
      (tab !== 'Leaderboard' && tab !== 'Dashboard')
    ) {
      return;
    }

    let cancelled = false;

    async function loadLeaderboard() {
      setLeaderboardLoading(true);

      const { data, error } = await supabase.rpc(
        'get_branch_leaderboard',
        {
          p_start_date: tab === 'Dashboard'
            ? `${currentMonth}-01`
            : range.start,

          p_end_date: tab === 'Dashboard'
            ? today
            : range.end
        }
      );

      if (cancelled) return;

      if (error) {
        setMessage(`Leaderboard error: ${error.message}`);
      } else {
        setLeaderboardItems(data || []);
      }

      setLeaderboardLoading(false);
    }

    loadLeaderboard();

    return () => {
      cancelled = true;
    };
  }, [
    session,
    profile,
    tab,
    range.start,
    range.end,
    canSeeLeaderboard
  ]);

  // Authentication session.
  useEffect(() => {
    if (!configured) return;

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        setMessage(error.message);
        return;
      }

      setSession(data.session);
    });

    const { data } = supabase.auth.onAuthStateChange((_, s) => {
      setSession(s);
      setProfile(null);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  // Load application data after sign-in.
  useEffect(() => {
    if (session) {
      loadAll();
    } else {
      setProfile(null);
      setBranches([]);
      setRows([]);
      setPending([]);
      setTargets([]);
      setAudit([]);
      setLeaderboardItems([]);
    }
  }, [session]);

  async function loadAll() {
    if (!session) return;

    setBusy(true);
    setMessage('');

    try {
      const [p, b, r] = await Promise.all([
        supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .maybeSingle(),

        supabase
          .from('branches')
          .select('*')
          .order('name'),

        supabase
          .from('purchases')
          .select('*,branches(name,location,supervisor_name)')
          .order('purchase_date', { ascending: false })
          .limit(5000)
      ]);

      const errors = [
        p.error,
        b.error,
        r.error
      ].filter(Boolean);

      if (errors.length) {
        setMessage(errors.map(e => e.message).join(' · '));
      }

      setProfile(p.data);
      setBranches(b.data || []);
      setRows(r.data || []);

      if (p.data?.role === 'admin') {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('approval_status', 'pending')
          .order('created_at');

        setPending(data || []);

        if (error) setMessage(error.message);
      } else {
        setPending([]);
      }

      if (
        p.data?.role === 'admin' ||
        p.data?.role === 'management'
      ) {
        const [t, a] = await Promise.all([
          supabase
            .from('branch_sales_targets')
            .select('*,branches(name,location,supervisor_name)')
            .order('target_month', { ascending: false }),

          supabase
            .from('purchase_audit_logs')
            .select('*')
            .order('changed_at', { ascending: false })
            .limit(300)
        ]);

        setTargets(t.data || []);

        const auditRows = a.data || [];

        const staffIds = [
          ...new Set(
            auditRows
              .map(row => row.changed_by)
              .filter(Boolean)
          )
        ];

        let staffNames = {};

        if (staffIds.length) {
          const {
            data: staffProfiles,
            error: staffError
          } = await supabase
            .from('profiles')
            .select('id, full_name')
            .in('id', staffIds);

          if (staffError) {
            setMessage(staffError.message);
          } else {
            staffNames = Object.fromEntries(
              (staffProfiles || []).map(person => [
                person.id,
                person.full_name
              ])
            );
          }
        }

        setAudit(auditRows.map(row => ({
          ...row,
          staff_name:
            staffNames[row.changed_by] || 'Unknown staff'
        })));

        if (t.error) setMessage(t.error.message);
        if (a.error) setMessage(a.error.message);
      } else {
        const { data, error } = await supabase
          .from('branch_sales_targets')
          .select('*,branches(name,location,supervisor_name)')
          .order('target_month', { ascending: false });

        setTargets(data || []);
        setAudit([]);

        if (error) setMessage(error.message);
      }
    } catch (e) {
      setMessage(`Could not load records: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function loadSignupBranches() {
    const { data, error } = await supabase.rpc(
      'get_active_branches_for_signup'
    );

    if (error) {
      setMessage(error.message);
    } else {
      setBranches(data || []);
    }
  }

  async function changeMode(nextMode) {
    setMode(nextMode);
    setMessage('');

    if (nextMode === 'register') {
      await loadSignupBranches();
    }
  }

  async function loginWithGoogle() {
    setBusy(true);
    setMessage('');

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account'
        }
      }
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

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      setMessage(error.message);
    }

    setBusy(false);
  }

  async function registerSupervisor(e) {
    e.preventDefault();
    setMessage('');

    if (!registration.full_name.trim()) {
      setMessage('Please enter your full name.');
      return;
    }

    if (registration.password !== registration.confirm_password) {
      setMessage('Passwords do not match.');
      return;
    }

    if (registration.password.length < 6) {
      setMessage('Password must contain at least 6 characters.');
      return;
    }

    if (!registration.phone.trim()) {
      setMessage('Please enter your phone number.');
      return;
    }

    if (!registration.branch_choice) {
      setMessage('Please select a Branch Location request type.');
      return;
    }

    if (
      registration.branch_choice === 'existing' &&
      !registration.requested_branch_id
    ) {
      setMessage('Please select a Branch Location.');
      return;
    }

    if (
      registration.branch_choice === 'new' &&
      !registration.requested_branch_name.trim()
    ) {
      setMessage('Enter the requested Branch Location name.');
      return;
    }

    if (
      registration.branch_choice === 'new' &&
      !registration.requested_location.trim()
    ) {
      setMessage('Enter the town or location of the requested Branch Location.');
      return;
    }

    setBusy(true);

    const metadata = {
      full_name: registration.full_name.trim(),
      phone: registration.phone.trim(),

      requested_branch_id:
        registration.branch_choice === 'existing'
          ? registration.requested_branch_id
          : '',

      requested_branch_name:
        registration.branch_choice === 'new'
          ? registration.requested_branch_name.trim()
          : '',

      requested_location:
        registration.branch_choice === 'new'
          ? registration.requested_location.trim()
          : ''
    };

    const { data, error } = await supabase.auth.signUp({
      email: registration.email.trim(),
      password: registration.password,
      options: {
        data: metadata
      }
    });

    if (error) {
      setMessage(error.message);
    } else {
      setMessage(
        data.session
          ? 'Registration submitted. Awaiting Administrator approval.'
          : 'Registration submitted. Check your email to confirm your account.'
      );

      setMode('login');

      setRegistration({
        full_name: '',
        phone: '',
        email: '',
        password: '',
        confirm_password: '',
        branch_choice: '',
        requested_branch_id: '',
        requested_branch_name: '',
        requested_location: ''
      });
    }

    setBusy(false);
  }

  async function submitGoogleSupervisorRequest(e) {
    e.preventDefault();

    if (!registration.phone.trim()) {
      setMessage('Please enter your phone number.');
      return;
    }

    if (!registration.branch_choice) {
      setMessage('Please select a Branch Location request type.');
      return;
    }

    if (
      registration.branch_choice === 'existing' &&
      !registration.requested_branch_id
    ) {
      setMessage('Please select a Branch Location.');
      return;
    }

    if (
      registration.branch_choice === 'new' &&
      (
        !registration.requested_branch_name.trim() ||
        !registration.requested_location.trim()
      )
    ) {
      setMessage('Enter the requested Branch Location name and town.');
      return;
    }

    setBusy(true);
    setMessage('');

    const { error } = await supabase.rpc(
      'submit_google_supervisor_request',
      {
        p_phone: registration.phone.trim(),

        p_requested_branch_id:
          registration.branch_choice === 'existing'
            ? registration.requested_branch_id
            : null,

        p_requested_branch_name:
          registration.branch_choice === 'new'
            ? registration.requested_branch_name.trim()
            : null,

        p_requested_location:
          registration.branch_choice === 'new'
            ? registration.requested_location.trim()
            : null
      }
    );

    if (error) {
      setMessage(error.message);
    } else {
      setMessage(
        'Your application has been submitted. Await Administrator approval.'
      );

      await loadAll();
    }

    setBusy(false);
  }

  async function approveSupervisor(applicant) {
    if (!isAdmin) return;

    if (!window.confirm(
      `Approve ${applicant.full_name} as a Branch Supervisor?`
    )) {
      return;
    }

    setBusy(true);

    try {
      let branchId = applicant.requested_branch_id;

      if (!branchId) {
        const { data, error } = await supabase
          .from('branches')
          .insert({
            name: applicant.requested_branch_name,
            supervisor_name: applicant.full_name,
            location: applicant.requested_location || '',
            active: true
          })
          .select('id')
          .single();

        if (error) throw error;

        branchId = data.id;
      } else {
        const { error } = await supabase
          .from('branches')
          .update({
            supervisor_name: applicant.full_name
          })
          .eq('id', branchId);

        if (error) throw error;
      }

      const { error } = await supabase
        .from('profiles')
        .update({
          role: 'supervisor',
          branch_id: branchId,
          approval_status: 'approved'
        })
        .eq('id', applicant.id);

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
    if (!isAdmin) return;

    if (!window.confirm(
      `Reject ${applicant.full_name}'s application?`
    )) {
      return;
    }

    setBusy(true);

    const { error } = await supabase
      .from('profiles')
      .update({
        approval_status: 'rejected'
      })
      .eq('id', applicant.id);

    setMessage(error?.message || 'Application rejected.');

    await loadAll();

    setBusy(false);
  }

  async function addBranch(e) {
    e.preventDefault();

    if (!isAdmin) {
      setMessage('Only the Administrator can add Branch Locations.');
      return;
    }

    setBusy(true);
    setMessage('');

    const { error } = await supabase
      .from('branches')
      .insert(branchForm);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage('Branch Location saved.');

      setBranchForm({
        name: '',
        supervisor_name: '',
        location: ''
      });

      await loadAll();
    }

    setBusy(false);
  }

  async function savePurchase(e) {
    e.preventDefault();

    if (!configured) return;

    if (!isManager && !isSupervisor) {
      setMessage('You do not have permission to save purchases.');
      return;
    }

    const branchId = isSupervisor
      ? profile?.branch_id
      : purchase.branch_id;

    if (!branchId) {
      setMessage('Please select a Branch Location.');
      return;
    }

    if (!purchase.purchase_date) {
      setMessage('Please select the purchase date.');
      return;
    }

    const salesAmount = Number(purchase.sales_amount);
    const weightAmount = Number(purchase.gold_weight);

    if (!Number.isFinite(salesAmount) || salesAmount < 0) {
      setMessage('Enter a valid sales amount.');
      return;
    }

    if (!Number.isFinite(weightAmount) || weightAmount <= 0) {
      setMessage('Enter a valid gold weight greater than zero.');
      return;
    }

    if (!purchase.weight_unit) {
      setMessage('Please select a gold weight unit.');
      return;
    }

    const payload = {
      branch_id: branchId,
      purchase_date: purchase.purchase_date,
      submission_date: purchase.submission_date || today,
      sales_amount: salesAmount,
      gold_weight: weightAmount,
      weight_unit: purchase.weight_unit,
      notes: purchase.notes?.trim() || ''
    };

    setBusy(true);
    setMessage('');

    try {
      let result;

      if (editingId) {
        result = await supabase
          .from('purchases')
          .update(payload)
          .eq('id', editingId);
      } else {
        result = await supabase
          .from('purchases')
          .insert({
            ...payload,
            created_by: session.user.id
          });
      }

      if (result.error) throw result.error;

      setMessage(
        editingId
          ? 'Purchase updated successfully.'
          : 'Purchase recorded successfully.'
      );

      setEditingId(null);

      setPurchase({
        ...blankPurchase,
        branch_id: isSupervisor ? profile?.branch_id || '' : ''
      });

      await loadAll();
    } catch (error) {
      setMessage(error.message || 'Unable to save purchase.');
    } finally {
      setBusy(false);
    }
  }

  function startEdit(row) {
    if (!canEditRow(row)) {
      setMessage('You do not have permission to edit this purchase.');
      return;
    }

    setEditingId(row.id);

    setPurchase({
      ...blankPurchase,
      branch_id: row.branch_id || '',
      purchase_date: row.purchase_date || today,
      submission_date: row.submission_date || today,
      sales_amount: row.sales_amount ?? '',
      gold_weight: row.gold_weight ?? '',
      weight_unit: row.weight_unit || units[0],
      notes: row.notes || ''
    });

    setTab('Purchases');

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  }

  async function deletePurchase(row) {
    if (!canEditRow(row)) {
      setMessage('You do not have permission to delete this purchase.');
      return;
    }

    if (!window.confirm(
      'Are you sure you want to delete this purchase record?'
    )) {
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('purchases')
        .delete()
        .eq('id', row.id);

      if (error) throw error;

      setMessage('Purchase deleted successfully.');

      await loadAll();
    } catch (error) {
      setMessage(error.message || 'Unable to delete purchase.');
    } finally {
      setBusy(false);
    }
  }

  async function saveTarget(e) {
    e.preventDefault();

    if (!isManager) {
      setMessage('Only Management or the Administrator can set sales targets.');
      return;
    }

    if (!targetBranch || !targetMonth) {
      setMessage('Select a Branch Location and target month.');
      return;
    }

    const amount = Number(targetAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setMessage('Enter a valid sales target greater than zero.');
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('branch_sales_targets')
        .upsert({
          branch_id: targetBranch,
          target_month: `${targetMonth}-01`,
          target_amount: amount
        }, {
          onConflict: 'branch_id,target_month'
        });

      if (error) throw error;

      setMessage('Monthly sales target saved successfully.');

      setTargetAmount('');

      await loadAll();
    } catch (error) {
      setMessage(error.message || 'Unable to save target.');
    } finally {
      setBusy(false);
    }
  }

  function exportCsv() {
    const headings = [
      'Purchase Date',
      'Submission Date',
      'Branch Location',
      'Sales Amount',
      'Gold Weight',
      'Weight Unit',
      'Business Pounds',
      'Notes'
    ];

    const escapeCsv = value =>
      `"${String(value ?? '').replace(/"/g, '""')}"`;

    const lines = filteredRows.map(row => [
      row.purchase_date,
      row.submission_date,
      locationText(row.branch_id, branches),
      row.sales_amount,
      row.gold_weight,
      row.weight_unit,
      toBusinessPounds(row.gold_weight, row.weight_unit).toFixed(3),
      row.notes
    ].map(escapeCsv).join(','));

    const csv = [
      headings.map(escapeCsv).join(','),
      ...lines
    ].join('\n');

    const blob = new Blob(
      [csv],
      { type: 'text/csv;charset=utf-8;' }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `Alpha-Nest-Report-${range.start}-to-${range.end}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  }

  const monthTargets = targets.filter(
    target => target.target_month?.slice(0, 7) === currentMonth
  );

  const targetRows = monthTargets.map(target => {
    const sales = rows
      .filter(row =>
        row.branch_id === target.branch_id &&
        row.purchase_date?.slice(0, 7) === currentMonth
      )
      .reduce(
        (sum, row) => sum + Number(row.sales_amount || 0),
        0
      );

    const amount = Number(target.target_amount || 0);

    return {
      ...target,
      sales,
      percent: amount > 0
        ? Math.min((sales / amount) * 100, 100)
        : 0
    };
  });

  const roleLabel = isAdmin
    ? 'Administrator'
    : isManagement
      ? 'Management'
      : 'Branch Supervisor';

  if (!configured) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <h1>ALPHA NEST GOLD ENTERPRISE</h1>

          <h2>Supabase setup required</h2>

          <p>
            The application has not been connected to Supabase yet.
            Please check your Supabase URL and public anon key in the
            application configuration.
          </p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="brand-mark">◆</div>

          <h1>ALPHA NEST</h1>

          <p className="auth-subtitle">
            GOLD ENTERPRISE MANAGEMENT SYSTEM
          </p>

          <div className="auth-tabs">
            <button
              type="button"
              className={mode === 'login' ? 'active' : ''}
              onClick={() => changeMode('login')}
            >
              Sign In
            </button>

            <button
              type="button"
              className={mode === 'register' ? 'active' : ''}
              onClick={() => changeMode('register')}
            >
              Supervisor Registration
            </button>
          </div>

          {mode === 'login' ? (
            <form onSubmit={login}>
              <label>Email Address</label>

              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="Enter your email"
                required
              />

              <label>Password</label>

              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />

              <button
                type="submit"
                className="primary-btn"
                disabled={busy}
              >
                {busy ? 'Signing in...' : 'Sign In'}
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={loginWithGoogle}
                disabled={busy}
              >
                Continue with Google
              </button>
            </form>
          ) : (
            <form onSubmit={registerSupervisor}>
              <label>Full Name</label>

              <input
                value={registration.full_name}
                onChange={e => setRegistration({
                  ...registration,
                  full_name: e.target.value
                })}
                placeholder="Enter your full name"
                required
              />

              <label>Email Address</label>

              <input
                type="email"
                value={registration.email}
                onChange={e => setRegistration({
                  ...registration,
                  email: e.target.value
                })}
                placeholder="Enter your email"
                required
              />

              <label>Phone Number</label>

              <input
                value={registration.phone}
                onChange={e => setRegistration({
                  ...registration,
                  phone: e.target.value
                })}
                placeholder="Enter your phone number"
                required
              />

              <label>Branch Location Request</label>

              <select
                value={registration.branch_choice}
                onChange={e => setRegistration({
                  ...registration,
                  branch_choice: e.target.value,
                  requested_branch_id: '',
                  requested_branch_name: '',
                  requested_location: ''
                })}
                required
              >
                <option value="">Select an option</option>
                <option value="existing">
                  Existing Branch Location
                </option>
                <option value="new">
                  Request a New Branch Location
                </option>
              </select>

              {registration.branch_choice === 'existing' && (
                <>
                  <label>Select Branch Location</label>

                  <select
                    value={registration.requested_branch_id}
                    onChange={e => setRegistration({
                      ...registration,
                      requested_branch_id: e.target.value
                    })}
                    required
                  >
                    <option value="">Select Branch Location</option>

                    {branches.map(branch => (
                      <option key={branch.id} value={branch.id}>
                        {branch.name || branch.location}
                      </option>
                    ))}
                  </select>
                </>
              )}

              {registration.branch_choice === 'new' && (
                <>
                  <label>Requested Branch Location Name</label>

                  <input
                    value={registration.requested_branch_name}
                    onChange={e => setRegistration({
                      ...registration,
                      requested_branch_name: e.target.value
                    })}
                    placeholder="Enter proposed branch name"
                    required
                  />

                  <label>Town / Location</label>

                  <input
                    value={registration.requested_location}
                    onChange={e => setRegistration({
                      ...registration,
                      requested_location: e.target.value
                    })}
                    placeholder="Enter town or location"
                    required
                  />
                </>
              )}

              <label>Password</label>

              <input
                type="password"
                value={registration.password}
                onChange={e => setRegistration({
                  ...registration,
                  password: e.target.value
                })}
                placeholder="Create a password"
                required
                minLength={6}
              />

              <label>Confirm Password</label>

              <input
                type="password"
                value={registration.confirm_password}
                onChange={e => setRegistration({
                  ...registration,
                  confirm_password: e.target.value
                })}
                placeholder="Confirm your password"
                required
                minLength={6}
              />

              <button
                type="submit"
                className="primary-btn"
                disabled={busy}
              >
                {busy ? 'Submitting...' : 'Submit Registration'}
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={loginWithGoogle}
                disabled={busy}
              >
                Register with Google
              </button>
            </form>
          )}

          {message && (
            <p className="message">{message}</p>
          )}
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <h2>Loading your account...</h2>

          <p>Please wait while we verify your access.</p>

          {message && (
            <p className="message">{message}</p>
          )}

          <button
            className="secondary-btn"
            onClick={() => supabase.auth.signOut()}
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // Google sign-in supervisor application completion.
  if (
    profile.role === 'supervisor' &&
    profile.approval_status !== 'approved' &&
    (
      !profile.phone ||
      (
        !profile.requested_branch_id &&
        !profile.requested_branch_name
      )
    )
  ) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <h1>Complete Supervisor Registration</h1>

          <p>
            Please provide the information required for Administrator approval.
          </p>

          <form onSubmit={submitGoogleSupervisorRequest}>
            <label>Phone Number</label>

            <input
              value={registration.phone}
              onChange={e => setRegistration({
                ...registration,
                phone: e.target.value
              })}
              placeholder="Enter your phone number"
              required
            />

            <label>Branch Location Request</label>

            <select
              value={registration.branch_choice}
              onChange={e => setRegistration({
                ...registration,
                branch_choice: e.target.value,
                requested_branch_id: '',
                requested_branch_name: '',
                requested_location: ''
              })}
              required
            >
              <option value="">Select an option</option>

              <option value="existing">
                Existing Branch Location
              </option>

              <option value="new">
                Request a New Branch Location
              </option>
            </select>

            {registration.branch_choice === 'existing' && (
              <>
                <label>Select Branch Location</label>

                <select
                  value={registration.requested_branch_id}
                  onChange={e => setRegistration({
                    ...registration,
                    requested_branch_id: e.target.value
                  })}
                  required
                >
                  <option value="">Select Branch Location</option>

                  {branches.map(branch => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name || branch.location}
                    </option>
                  ))}
                </select>
              </>
            )}

            {registration.branch_choice === 'new' && (
              <>
                <label>Requested Branch Location Name</label>

                <input
                  value={registration.requested_branch_name}
                  onChange={e => setRegistration({
                    ...registration,
                    requested_branch_name: e.target.value
                  })}
                  placeholder="Enter proposed branch name"
                  required
                />

                <label>Town / Location</label>

                <input
                  value={registration.requested_location}
                  onChange={e => setRegistration({
                    ...registration,
                    requested_location: e.target.value
                  })}
                  placeholder="Enter town or location"
                  required
                />
              </>
            )}

            <button
              type="submit"
              className="primary-btn"
              disabled={busy}
            >
              {busy ? 'Submitting...' : 'Submit for Approval'}
            </button>
          </form>

          {message && (
            <p className="message">{message}</p>
          )}

          <button
            className="secondary-btn"
            onClick={() => supabase.auth.signOut()}
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // Pending or rejected supervisor applications.
  if (
    profile.role === 'supervisor' &&
    profile.approval_status !== 'approved'
  ) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="brand-mark">◆</div>

          <h1>
            {profile.approval_status === 'rejected'
              ? 'Registration Not Approved'
              : 'Registration Pending'}
          </h1>

          <p>
            {profile.approval_status === 'rejected'
              ? 'Your supervisor registration was not approved. Please contact Management for assistance.'
              : 'Your supervisor registration has been submitted. Please wait for the Administrator to review and approve your account.'}
          </p>

          <button
            className="secondary-btn"
            onClick={() => supabase.auth.signOut()}
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="layout">
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">◆</div>

          <div>
            <h2>ALPHA NEST</h2>
            <span>GOLD ENTERPRISE</span>
          </div>

          <button
            className="close-sidebar"
            onClick={() => setSidebarOpen(false)}
          >
            ×
          </button>
        </div>

        <p className="menu-heading">MAIN MENU</p>

        <nav className="sidebar-nav">
          <button
            className={tab === 'Dashboard' ? 'active' : ''}
            onClick={() => {
              setTab('Dashboard');
              setSidebarOpen(false);
            }}
          >
            <span>▦</span> Dashboard
          </button>

          {isManager && (
            <button
              className={tab === 'Branches' ? 'active' : ''}
              onClick={() => {
                setTab('Branches');
                setSidebarOpen(false);
              }}
            >
              <span>⌂</span> Branch Locations
            </button>
          )}

          <button
            className={tab === 'Purchases' ? 'active' : ''}
            onClick={() => {
              setTab('Purchases');
              setSidebarOpen(false);
            }}
          >
            <span>◇</span> Purchases
          </button>

          <button
            className={tab === 'Reports' ? 'active' : ''}
            onClick={() => {
              setTab('Reports');
              setSidebarOpen(false);
            }}
          >
            <span>▤</span> Reports
          </button>

          <button
            className={tab === 'Leaderboard' ? 'active' : ''}
            onClick={() => {
              setTab('Leaderboard');
              setSidebarOpen(false);
            }}
          >
            <span>🏆</span> Leaderboard
          </button>

          {isManager && (
            <>
              <button
                className={tab === 'Targets' ? 'active' : ''}
                onClick={() => {
                  setTab('Targets');
                  setSidebarOpen(false);
                }}
              >
                <span>◎</span> Sales Targets
              </button>

              {isAdmin && (
                <button
                  className={tab === 'Approvals' ? 'active' : ''}
                  onClick={() => {
                    setTab('Approvals');
                    setSidebarOpen(false);
                  }}
                >
                  <span>✓</span> Approvals

                  {pending.length > 0 && (
                    <span className="nav-count">
                      {pending.length}
                    </span>
                  )}
                </button>
              )}

              <button
                className={tab === 'Audit Trail' ? 'active' : ''}
                onClick={() => {
                  setTab('Audit Trail');
                  setSidebarOpen(false);
                }}
              >
                <span>◷</span> Audit Trail
              </button>
            </>
          )}
        </nav>

        <div className="sidebar-profile">
          <div className="profile-avatar">
            {(profile.full_name || profile.email || 'U')
              .charAt(0)
              .toUpperCase()}
          </div>

          <div className="profile-details">
            <strong>
              {profile.full_name || profile.email}
            </strong>

            <span>{roleLabel}</span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button
            className="menu-toggle"
            onClick={() => setSidebarOpen(true)}
          >
            ☰
          </button>

          <div className="topbar-title">
            <span>COMPANY OPERATIONS</span>
            <h2>{tab}</h2>
          </div>

          <div className="topbar-actions">
            <div className="topbar-user">
              <strong>
                {profile.full_name || profile.email}
              </strong>

              <span>{roleLabel}</span>
            </div>

            <button
              className="icon-btn"
              title="Refresh data"
              onClick={loadAll}
            >
              ↻
            </button>

            <button
              className="signout-btn"
              onClick={() => supabase.auth.signOut()}
            >
              Sign Out
            </button>
          </div>
        </header>

        <div className="page-content">
          {message && (
            <p className="message">{message}</p>
          )}

          {busy && <p>Loading...</p>}

          {tab === 'Dashboard' && (
            <>
              <section className="dashboard-welcome">
                <div>
                  <span>EXECUTIVE OVERVIEW</span>

                  <h1>
                    Welcome, {profile.full_name || 'Team Member'}
                  </h1>

                  <p>
                    Monitor company performance, branch achievements and
                    monthly business activities.
                  </p>
                </div>

                <div className="welcome-date">
                  <strong>{monthName(currentMonth)}</strong>
                  <span>MONTHLY PERFORMANCE</span>
                </div>
              </section>

              <section className="section-heading">
                <div>
                  <h2>Monthly Branch Location Champions 🏆</h2>

                  <p>
                    Company-wide sales performance for {monthName(currentMonth)}.
                  </p>
                </div>
              </section>

              <div className="champion-grid">
                {leaderboardItems
                  .slice()
                  .sort(
                    (a, b) =>
                      Number(b.total_sales || 0) -
                      Number(a.total_sales || 0)
                  )
                  .slice(0, 3)
                  .map((item, index) => (
                    <div
                      className={`champion-card champion-${index + 1}`}
                      key={item.branch_id || index}
                    >
                      <span className="champion-rank">
                        {index === 0
                          ? '🥇'
                          : index === 1
                            ? '🥈'
                            : '🥉'}
                      </span>

                      <h3>
                        {item.branch_name || item.name || item.location || 'Branch Location'}
                      </h3>

                      <strong>
                        {cash(item.total_sales || 0)}
                      </strong>

                      <span>
                        {pounds(item.total_business_pounds || item.business_pounds || 0)} business pounds
                      </span>
                    </div>
                  ))}

                {leaderboardLoading && (
                  <p>Loading monthly champions...</p>
                )}

                {!leaderboardLoading && leaderboardItems.length === 0 && (
                  <p>No monthly branch performance data is available yet.</p>
                )}
              </div>

              <div className="stats-grid">
                <Stat
                  label="Active Branch Locations"
                  value={branches.filter(
                    branch => branch.active !== false
                  ).length}
                  icon="⌂"
                  note="Currently active"
                />

                <Stat
                  label="Purchase Entries"
                  value={rows.length}
                  icon="◇"
                  note="Records available to your account"
                />

                <Stat
                  label="All-Time Sales"
                  value={cash(totalSales)}
                  icon="₵"
                  note="Based on accessible purchase records"
                />

                <Stat
                  label="This Month's Sales"
                  value={cash(rows
                    .filter(row =>
                      row.purchase_date?.slice(0, 7) === currentMonth
                    )
                    .reduce(
                      (sum, row) =>
                        sum + Number(row.sales_amount || 0),
                      0
                    ))}
                  icon="▤"
                  note="Current month"
                />

                <Stat
                  label="Business Pounds"
                  value={pounds(totalWeight)}
                  icon="⚖"
                  note="Converted gold weight"
                />
              </div>

              <div className="analytics-layout">
                <SalesTrendChart rows={rows} />

                <BranchAnalytics
                  items={leaderboardItems}
                  loading={leaderboardLoading}
                />
              </div>

              <TargetProgress
                targets={targetRows}
                title="Monthly Branch Location Target Progress"
              />

              <section className="card">
                <div className="section-heading">
                  <div>
                    <h2>Recent Purchases</h2>

                    <p>
                      Latest purchase records available to your account.
                    </p>
                  </div>

                  <button
                    className="secondary-btn"
                    onClick={() => setTab('Purchases')}
                  >
                    View Purchases
                  </button>
                </div>

                <PurchaseTable
                  rows={rows.slice(0, 10)}
                  canManage={false}
                />
              </section>
            </>
          )}

          {tab === 'Branches' && isManager && (
            <>
              <section className="section-heading">
                <div>
                  <h2>Branch Location Management</h2>

                  <p>
                    Manage company Branch Locations and assigned supervisors.
                  </p>
                </div>
              </section>

              {isAdmin && (
                <section className="card">
                  <h2>Add Branch Location</h2>

                  <form
                    onSubmit={addBranch}
                    className="form-grid"
                  >
                    <div>
                      <label>Branch Location Name</label>

                      <input
                        value={branchForm.name}
                        onChange={e => setBranchForm({
                          ...branchForm,
                          name: e.target.value
                        })}
                        placeholder="Enter branch name"
                        required
                      />
                    </div>

                    <div>
                      <label>Location / Town</label>

                      <input
                        value={branchForm.location}
                        onChange={e => setBranchForm({
                          ...branchForm,
                          location: e.target.value
                        })}
                        placeholder="Enter location"
                        required
                      />
                    </div>

                    <div>
                      <label>Supervisor Name</label>

                      <input
                        value={branchForm.supervisor_name}
                        onChange={e => setBranchForm({
                          ...branchForm,
                          supervisor_name: e.target.value
                        })}
                        placeholder="Supervisor name"
                      />
                    </div>

                    <button
                      type="submit"
                      className="primary-btn"
                      disabled={busy}
                    >
                      Add Branch Location
                    </button>
                  </form>
                </section>
              )}

              <section className="card">
                <h2>Company Branch Locations</h2>

                <div className="branch-grid">
                  {visibleBranches.map(branch => (
                    <div
                      className="branch-card"
                      key={branch.id}
                    >
                      <div className="branch-card-header">
                        <span className="branch-icon">⌂</span>

                        <span className={`status-pill ${branch.active === false ? 'inactive' : 'active'}`}>
                          {branch.active === false ? 'Inactive' : 'Active'}
                        </span>
                      </div>

                      <h3>
                        {branch.name || branch.location}
                      </h3>

                      <p>{branch.location}</p>

                      <p>
                        <strong>Supervisor:</strong>{' '}
                        {branch.supervisor_name || 'Not assigned'}
                      </p>

                      <div className="branch-card-footer">
                        <span>Branch Location</span>
                      </div>
                    </div>
                  ))}

                  {visibleBranches.length === 0 && (
                    <p>No Branch Locations are available.</p>
                  )}
                </div>
              </section>
            </>
          )}

          {tab === 'Purchases' && (
            <>
              <section className="section-heading">
                <div>
                  <h2>Purchase Management</h2>

                  <p>
                    Record and manage gold purchases for your authorized Branch Location.
                  </p>
                </div>
              </section>

              {canManageAny && (
                <section className="card">
                  <h2>
                    {editingId
                      ? 'Edit Purchase Record'
                      : 'Record New Purchase'}
                  </h2>

                  <form
                    onSubmit={savePurchase}
                    className="form-grid"
                  >
                    {isManager && (
                      <div>
                        <label>Branch Location</label>

                        <select
                          value={purchase.branch_id}
                          onChange={e => setPurchase({
                            ...purchase,
                            branch_id: e.target.value
                          })}
                          required
                        >
                          <option value="">
                            Select Branch Location
                          </option>

                          {branches
                            .filter(branch => branch.active !== false)
                            .map(branch => (
                              <option
                                key={branch.id}
                                value={branch.id}
                              >
                                {branch.name || branch.location}
                              </option>
                            ))}
                        </select>
                      </div>
                    )}

                    {isSupervisor && (
                      <div>
                        <label>Assigned Branch Location</label>

                        <input
                          value={
                            ownBranch?.name ||
                            ownBranch?.location ||
                            'Assigned location'
                          }
                          readOnly
                        />
                      </div>
                    )}

                    <div>
                      <label>Purchase Date</label>

                      <input
                        type="date"
                        value={purchase.purchase_date}
                        onChange={e => setPurchase({
                          ...purchase,
                          purchase_date: e.target.value
                        })}
                        required
                      />
                    </div>

                    <div>
                      <label>Submission Date</label>

                      <input
                        type="date"
                        value={purchase.submission_date}
                        onChange={e => setPurchase({
                          ...purchase,
                          submission_date: e.target.value
                        })}
                      />
                    </div>

                    <div>
                      <label>Sales Amount (GHS)</label>

                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={purchase.sales_amount}
                        onChange={e => setPurchase({
                          ...purchase,
                          sales_amount: e.target.value
                        })}
                        placeholder="Enter sales amount"
                        required
                      />
                    </div>

                    <div>
                      <label>Gold Weight</label>

                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={purchase.gold_weight}
                        onChange={e => setPurchase({
                          ...purchase,
                          gold_weight: e.target.value
                        })}
                        placeholder="Enter gold weight"
                        required
                      />
                    </div>

                    <div>
                      <label>Weight Unit</label>

                      <select
                        value={purchase.weight_unit}
                        onChange={e => setPurchase({
                          ...purchase,
                          weight_unit: e.target.value
                        })}
                        required
                      >
                        {units.map(unit => (
                          <option key={unit} value={unit}>
                            {unit}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label>Converted Business Pounds</label>

                      <input
                        value={pounds(conversion)}
                        readOnly
                      />

                      <small>
                        Conversion is calculated automatically.
                      </small>
                    </div>

                    <div>
                      <label>Notes</label>

                      <textarea
                        value={purchase.notes}
                        onChange={e => setPurchase({
                          ...purchase,
                          notes: e.target.value
                        })}
                        placeholder="Additional notes (optional)"
                      />
                    </div>

                    <div className="form-actions">
                      <button
                        type="submit"
                        className="primary-btn"
                        disabled={busy}
                      >
                        {editingId
                          ? 'Update Purchase'
                          : 'Save Purchase'}
                      </button>

                      {editingId && (
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => {
                            setEditingId(null);

                            setPurchase({
                              ...blankPurchase,
                              branch_id: isSupervisor
                                ? profile.branch_id || ''
                                : ''
                            });
                          }}
                        >
                          Cancel Edit
                        </button>
                      )}
                    </div>
                  </form>
                </section>
              )}

              <section className="card">
                <h2>Purchase Records</h2>

                <PurchaseTable
                  rows={rows}
                  canManage={canManageAny}
                  onEdit={startEdit}
                  onDelete={deletePurchase}
                />
              </section>
            </>
          )}

          {tab === 'Reports' && (
            <>
              <section className="section-heading">
                <div>
                  <h2>Company Reports</h2>

                  <p>
                    Review weekly and monthly business performance.
                  </p>
                </div>
              </section>

              <section className="card">
                <div className="report-controls">
                  <div>
                    <label>Report Period</label>

                    <select
                      value={period}
                      onChange={e => setPeriod(e.target.value)}
                    >
                      <option value="weekly">
                        Weekly Report
                      </option>

                      <option value="monthly">
                        Monthly Report
                      </option>
                    </select>
                  </div>

                  {period === 'weekly' ? (
                    <div>
                      <label>Select Date in Reporting Week</label>

                      <input
                        type="date"
                        value={filterDate}
                        onChange={e => setFilterDate(e.target.value)}
                      />
                    </div>
                  ) : (
                    <div>
                      <label>Select Reporting Month</label>

                      <input
                        type="month"
                        value={filterMonth}
                        onChange={e => setFilterMonth(e.target.value)}
                      />
                    </div>
                  )}
                </div>

                <p className="report-range">
                  Reporting period: {range.start} to {range.end}
                </p>

                <div className="stats-grid">
                  <Stat
                    label="Total Sales"
                    value={cash(
                      filteredRows.reduce(
                        (sum, row) =>
                          sum + Number(row.sales_amount || 0),
                        0
                      )
                    )}
                    icon="₵"
                  />

                  <Stat
                    label="Purchase Entries"
                    value={filteredRows.length}
                    icon="◇"
                  />

                  <Stat
                    label="Business Pounds"
                    value={pounds(
                      filteredRows.reduce(
                        (sum, row) =>
                          sum + toBusinessPounds(
                            row.gold_weight,
                            row.weight_unit
                          ),
                        0
                      )
                    )}
                    icon="⚖"
                  />
                </div>

                <div className="report-actions">
                  <button
                    className="primary-btn"
                    onClick={exportCsv}
                  >
                    Export CSV
                  </button>

                  <button
                    className="secondary-btn"
                    onClick={() => window.print()}
                  >
                    Print Report
                  </button>
                </div>
              </section>

              <Performance
                rows={filteredRows}
                branches={visibleBranches}
              />

              <section className="card">
                <h2>Detailed Purchase Report</h2>

                <PurchaseTable
                  rows={filteredRows}
                  canManage={canManageAny}
                  onEdit={startEdit}
                  onDelete={deletePurchase}
                />
              </section>
            </>
          )}

          {tab === 'Leaderboard' && (
            <>
              <section className="section-heading">
                <div>
                  <h2>Branch Location Leaderboard 🏆</h2>

                  <p>
                    Compare branch sales and converted business pounds.
                    Individual purchase records remain restricted.
                  </p>
                </div>
              </section>

              <section className="card">
                <p>
                  The leaderboard uses company-wide branch performance
                  summaries. Change the reporting period in Reports.
                </p>

                {leaderboardLoading ? (
                  <p>Loading leaderboard...</p>
                ) : (
                  <div className="table-responsive">
                    <table>
                      <thead>
                        <tr>
                          <th>Rank</th>
                          <th>Branch Location</th>
                          <th>Total Sales</th>
                          <th>Business Pounds</th>
                        </tr>
                      </thead>

                      <tbody>
                        {leaderboardItems
                          .slice()
                          .sort(
                            (a, b) =>
                              Number(b.total_sales || 0) -
                              Number(a.total_sales || 0)
                          )
                          .map((item, index) => (
                            <tr key={item.branch_id || index}>
                              <td>
                                {index === 0
                                  ? '🥇 1'
                                  : index === 1
                                    ? '🥈 2'
                                    : index === 2
                                      ? '🥉 3'
                                      : index + 1}
                              </td>

                              <td>
                                {item.branch_name || item.name || item.location || 'Branch Location'}
                              </td>

                              <td>
                                {cash(item.total_sales || 0)}
                              </td>

                              <td>
                                {pounds(item.total_business_pounds || item.business_pounds || 0)}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {!leaderboardLoading && leaderboardItems.length === 0 && (
                  <p>
                    No leaderboard information is available for this period.
                  </p>
                )}
              </section>
            </>
          )}

          {tab === 'Targets' && isManager && (
            <>
              <section className="section-heading">
                <div>
                  <h2>Monthly Sales Targets</h2>

                  <p>
                    Set and monitor sales targets for each Branch Location.
                  </p>
                </div>
              </section>

              <section className="card">
                <h2>Set Branch Location Target</h2>

                <form
                  onSubmit={saveTarget}
                  className="form-grid"
                >
                  <div>
                    <label>Branch Location</label>

                    <select
                      value={targetBranch}
                      onChange={e => setTargetBranch(e.target.value)}
                      required
                    >
                      <option value="">
                        Select Branch Location
                      </option>

                      {branches
                        .filter(branch => branch.active !== false)
                        .map(branch => (
                          <option
                            key={branch.id}
                            value={branch.id}
                          >
                            {branch.name || branch.location}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label>Target Month</label>

                    <input
                      type="month"
                      value={targetMonth}
                      onChange={e => setTargetMonth(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label>Sales Target (GHS)</label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={targetAmount}
                      onChange={e => setTargetAmount(e.target.value)}
                      placeholder="Enter monthly target"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="primary-btn"
                    disabled={busy}
                  >
                    Save Monthly Target
                  </button>
                </form>
              </section>

              <TargetProgress
                targets={targetRows}
                title="Current Month Target Performance"
              />

              <section className="card">
                <h2>Saved Monthly Targets</h2>

                <div className="table-responsive">
                  <table>
                    <thead>
                      <tr>
                        <th>Branch Location</th>
                        <th>Target Month</th>
                        <th>Target Amount</th>
                      </tr>
                    </thead>

                    <tbody>
                      {targets.map(target => (
                        <tr key={target.id}>
                          <td>
                            {target.branches?.name ||
                              locationText(target.branch_id, branches)}
                          </td>

                          <td>
                            {target.target_month?.slice(0, 7)}
                          </td>

                          <td>
                            {cash(target.target_amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {tab === 'Audit Trail' && isManager && (
            <>
              <section className="section-heading">
                <div>
                  <h2>System Audit Trail</h2>

                  <p>
                    Review recorded activity within the management system.
                  </p>
                </div>
              </section>

              <section className="card">
                <h2>Activity History</h2>

                <div className="table-responsive">
                  <table>
                    <thead>
                      <tr>
                        <th>Date / Time</th>
                        <th>User</th>
                        <th>Activity</th>
                        <th>Details</th>
                      </tr>
                    </thead>

                    <tbody>
                      {audit.map((entry, index) => (
                        <tr key={entry.id || index}>
                          <td>
                            {entry.changed_at
                              ? new Date(entry.changed_at).toLocaleString()
                              : '—'}
                          </td>

                          <td>
                            {entry.staff_name || entry.changed_by || 'System'}
                          </td>

                          <td>
                            {entry.action || entry.event_type || 'Activity'}
                          </td>

                          <td>
                            {entry.details ||
                              entry.description ||
                              entry.table_name ||
                              entry.record_id ||
                              '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {audit.length === 0 && (
                  <p>No audit activities are available yet.</p>
                )}
              </section>
            </>
          )}

          {tab === 'Approvals' && isAdmin && (
            <>
              <section className="section-heading">
                <div>
                  <h2>Supervisor Applications</h2>

                  <p>
                    Review and manage Branch Supervisor registration requests.
                  </p>
                </div>
              </section>

              <section className="card">
                <h2>Pending Supervisor Applications</h2>

                <div className="table-responsive">
                  <table>
                    <thead>
                      <tr>
                        <th>Full Name</th>
                        <th>Email</th>
                        <th>Phone</th>
                        <th>Requested Branch Location</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {pending.map(person => (
                        <tr key={person.id}>
                          <td>
                            {person.full_name || '—'}
                          </td>

                          <td>
                            {person.email || '—'}
                          </td>

                          <td>
                            {person.phone || '—'}
                          </td>

                          <td>
                            {person.requested_branch_id
                              ? locationText(person.requested_branch_id, branches)
                              : person.requested_branch_name || 'Not specified'}
                            {person.requested_location
                              ? ` — ${person.requested_location}`
                              : ''}
                          </td>

                          <td>
                            {person.approval_status || 'pending'}
                          </td>

                          <td>
                            <div className="table-actions">
                              <button
                                className="approve-btn"
                                onClick={() => approveSupervisor(person)}
                                disabled={busy}
                              >
                                Approve
                              </button>

                              <button
                                className="delete-btn"
                                onClick={() => rejectSupervisor(person)}
                                disabled={busy}
                              >
                                Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {pending.length === 0 && (
                  <p>
                    There are no pending supervisor applications.
                  </p>
                )}
              </section>
            </>
          )}
        </div>

        <footer>
          Alpha Nest Gold Enterprise · Internal management system
        </footer>
      </main>
    </div>
  );
}
