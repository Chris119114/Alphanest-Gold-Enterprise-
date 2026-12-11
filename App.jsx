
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

function toBusinessPounds(weight, unit) {
  const value = Number(weight || 0);

  if (!Number.isFinite(value) || value < 0) return 0;

  const gramsPerUnit = {
    'Carat (C.T.)': 0.2,
    'Grams': 1,
    'Ounces': 31.1034768,
    'Tola': 11.6638038,
    'Kilograms': 1000
  };

  return value * (gramsPerUnit[unit] || 0) / 8;
}

function formatPounds(value) {
  return `${Number(value || 0).toFixed(3)} lb`;
}

function cash(n) {
  return new Intl.NumberFormat('en-GH', {
    style: 'currency',
    currency: 'GHS'
  }).format(Number(n || 0));
}

function branchLocation(location) {
  return location?.trim() || 'Location not set';
}

function branchSupervisor(name) {
  return name?.trim() || 'Not assigned';
}

function getWeekRange(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;

  const monday = new Date(date);
  monday.setDate(date.getDate() + diff);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  const format = d => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dayNumber = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dayNumber}`;
  };

  return {
    start: format(monday),
    end: format(sunday)
  };
}

function getMonthRange(month) {
  const [year, monthNumber] = month.split('-').map(Number);

  const start = `${year}-${String(monthNumber).padStart(2, '0')}-01`;
  const lastDay = new Date(year, monthNumber, 0).getDate();

  const end = `${year}-${String(monthNumber).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  return { start, end };
}

function getPreviousMonth(month) {
  const [year, monthNumber] = month.split('-').map(Number);
  const date = new Date(year, monthNumber - 2, 1);

  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, '0')}`;
}

function monthName(month) {
  return new Date(`${month}-01T00:00:00`).toLocaleDateString(
    'en-GH',
    { month: 'long', year: 'numeric' }
  );
}

function totalBusinessPounds(rows) {
  return rows.reduce(
    (sum, row) =>
      sum + toBusinessPounds(row.gold_weight, row.weight_unit),
    0
  );
}

function summarizeWeights(rows) {
  const totals = {};

  rows.forEach(row => {
    const unit = row.weight_unit || 'Unknown';
    totals[unit] = (totals[unit] || 0) +
      Number(row.gold_weight || 0);
  });

  return Object.entries(totals)
    .map(([unit, value]) => `${value.toFixed(3)} ${unit}`)
    .join(' · ') || 'No weight records';
}

function getBranchPerformance(branches, rows) {
  return branches.map(branch => {
    const branchRows = rows.filter(
      row => row.branch_id === branch.id
    );

    return {
      id: branch.id,
      name: branch.name,
      location: branch.location,
      supervisor_name: branch.supervisor_name,
      value: branchRows.reduce(
        (sum, row) => sum + Number(row.sales_amount || 0),
        0
      ),
      transactions: branchRows.length,
      weights: summarizeWeights(branchRows),
      pounds: totalBusinessPounds(branchRows)
    };
  }).sort((a, b) => b.value - a.value);
}

function BranchDetails({ name, location, supervisor }) {
  return (
    <div style={{ display: 'grid', gap: 3 }}>
      <strong>{name || 'Branch'}</strong>
      <small style={{ color: '#64748b' }}>
        Location: {branchLocation(location)}
      </small>
      <small style={{ color: '#64748b' }}>
        Supervisor: {branchSupervisor(supervisor)}
      </small>
    </div>
  );
}

function PerformanceChart({ items }) {
  const maxValue = Math.max(
    ...items.map(item => item.value),
    1
  );

  if (!items.length) {
    return <p>No branch data available.</p>;
  }

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {items.map((item, index) => (
        <div key={item.id}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 10,
            marginBottom: 7
          }}>
            <div style={{ minWidth: 0 }}>
              <div>
                <b>{index + 1}. {item.name}</b>
              </div>
              <small style={{
                display: 'block',
                color: '#64748b',
                marginTop: 3
              }}>
                Location: {branchLocation(item.location)}
              </small>
              <small style={{
                display: 'block',
                color: '#64748b'
              }}>
                Supervisor: {branchSupervisor(item.supervisor_name)}
              </small>
            </div>

            <strong style={{ whiteSpace: 'nowrap' }}>
              {cash(item.value)}
            </strong>
          </div>

          <div style={{
            width: '100%',
            height: 14,
            background: '#e8e8e8',
            borderRadius: 20,
            overflow: 'hidden'
          }}>
            <div style={{
              width: `${(item.value / maxValue) * 100}%`,
              height: '100%',
              background: index === 0 ? '#c69a36' : '#6c8291',
              borderRadius: 20
            }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function PerformanceTable({ items }) {
  return items.length ? (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>Rank</th>
            <th>Branch details</th>
            <th>Purchase value</th>
            <th>Transactions</th>
            <th>Original weights</th>
            <th>Business pounds</th>
          </tr>
        </thead>

        <tbody>
          {items.map((item, index) => (
            <tr key={item.id}>
              <td>{index + 1}</td>

              <td>
                <BranchDetails
                  name={item.name}
                  location={item.location}
                  supervisor={item.supervisor_name}
                />
              </td>

              <td>{cash(item.value)}</td>
              <td>{item.transactions}</td>
              <td>{item.weights}</td>
              <td><b>{formatPounds(item.pounds)}</b></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : <p>No performance records available.</p>;
}

function LeaderboardTable({ items, ownBranchId }) {
  if (!items.length) {
    return <p>No branch performance data available.</p>;
  }

  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>Rank</th>
            <th>Branch details</th>
            <th>Total sales</th>
            <th>Transactions</th>
            <th>Business pounds</th>
          </tr>
        </thead>

        <tbody>
          {items.map((item, index) => {
            const isOwnBranch = item.branch_id === ownBranchId;

            return (
              <tr
                key={item.branch_id}
                style={isOwnBranch ? {
                  background: '#fff4d6',
                  fontWeight: 'bold'
                } : {}}
              >
                <td>
                  {index === 0 ? '🥇 1' :
                    index === 1 ? '🥈 2' :
                    index === 2 ? '🥉 3' :
                    index + 1}
                </td>

                <td>
                  <BranchDetails
                    name={item.branch_name}
                    location={item.location}
                    supervisor={item.supervisor_name}
                  />

                  {isOwnBranch && (
                    <span style={{
                      display: 'inline-block',
                      marginTop: 5,
                      color: '#9a7020',
                      fontSize: 12
                    }}>
                      Your branch
                    </span>
                  )}
                </td>

                <td>{cash(item.total_sales)}</td>
                <td>{Number(item.transactions || 0)}</td>
                <td>
                  <b>
                    {formatPounds(item.total_business_pounds)}
                  </b>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState('login');
  const [tab, setTab] = useState('Dashboard');

  const [branches, setBranches] = useState([]);
  const [rows, setRows] = useState([]);
  const [pending, setPending] = useState([]);

  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const [weekDate, setWeekDate] = useState(today);
  const [reportMonth, setReportMonth] = useState(currentMonth);

  const [leaderboardPeriod, setLeaderboardPeriod] = useState('weekly');
  const [leaderboardWeekDate, setLeaderboardWeekDate] = useState(today);
  const [leaderboardMonth, setLeaderboardMonth] = useState(currentMonth);
  const [leaderboardItems, setLeaderboardItems] = useState([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);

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

  const [branch, setBranch] = useState({
    name: '',
    supervisor_name: '',
    location: ''
  });

  const [purchase, setPurchase] = useState({
    branch_id: '',
    purchase_date: today,
    submission_date: today,
    sales_amount: '',
    gold_weight: '',
    weight_unit: 'Carat (C.T.)',
    notes: ''
  });

  const isAdmin = profile?.role === 'admin';
  const isManagement = profile?.role === 'management';
  const isSupervisor = profile?.role === 'supervisor';

  const canViewLeaderboard =
    isAdmin || isManagement || isSupervisor;

  const convertedPurchaseWeight = toBusinessPounds(
    purchase.gold_weight,
    purchase.weight_unit
  );

  useEffect(() => {
    if (!configured) return;

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const { data } = supabase.auth.onAuthStateChange(
      (_, currentSession) => {
        setSession(currentSession);
        setProfile(null);
      }
    );

    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) {
      load();
    } else {
      setProfile(null);
      setBranches([]);
      setRows([]);
      setPending([]);
      setLeaderboardItems([]);
    }
  }, [session]);

  async function load() {
    if (!session) return;

    setBusy(true);

    try {
      const [p, b, r] = await Promise.all([
        supabase.from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .maybeSingle(),

        supabase.from('branches')
          .select('*')
          .order('name'),

        supabase.from('purchases')
          .select('*,branches(name,location,supervisor_name)')
          .order('purchase_date', { ascending: false })
          .limit(500)
      ]);

      if (p.error || b.error || r.error) {
        setMessage(
          [p.error, b.error, r.error]
            .filter(Boolean)
            .map(x => x.message)
            .join(' · ')
        );
      }

      setProfile(p.data);
      setBranches(b.data || []);
      setRows(r.data || []);

      if (p.data?.role === 'admin') {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('approval_status', 'pending')
          .order('created_at', { ascending: true });

        setPending(data || []);
        if (error) setMessage(error.message);
      } else {
        setPending([]);
      }
    } catch (error) {
      setMessage('Could not load records: ' + error.message);
    } finally {
      setBusy(false);
    }
  }

  async function loadLeaderboard(startDate, endDate) {
    if (!session || !canViewLeaderboard) return;

    setLeaderboardLoading(true);

    try {
      const { data, error } = await supabase.rpc(
        'get_branch_leaderboard',
        {
          p_start_date: startDate,
          p_end_date: endDate
        }
      );

      if (error) {
        setMessage('Leaderboard error: ' + error.message);
        setLeaderboardItems([]);
        return;
      }

      setLeaderboardItems(data || []);
    } catch (error) {
      setMessage('Could not load leaderboard: ' + error.message);
      setLeaderboardItems([]);
    } finally {
      setLeaderboardLoading(false);
    }
  }

  useEffect(() => {
    if (!session || !profile || !canViewLeaderboard ||
        tab !== 'Leaderboard') {
      return;
    }

    if (leaderboardPeriod === 'weekly') {
      const range = getWeekRange(leaderboardWeekDate);
      loadLeaderboard(range.start, range.end);
    } else {
      const range = getMonthRange(leaderboardMonth);
      loadLeaderboard(range.start, range.end);
    }
  }, [
    session,
    profile,
    tab,
    leaderboardPeriod,
    leaderboardWeekDate,
    leaderboardMonth
  ]);

  async function login(e) {
    e.preventDefault();
    setBusy(true);
    setMessage('');

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      setMessage(error?.message || 'Signed in successfully.');
    } catch (error) {
      setMessage('Login connection error: ' + error.message);
    } finally {
      setBusy(false);
    }
  }

  async function loadSignupBranches() {
    try {
      const { data, error } = await supabase.rpc(
        'get_active_branches_for_signup'
      );

      if (error) {
        setMessage(error.message);
        return;
      }

      setBranches(data || []);
    } catch (error) {
      setMessage('Could not load branches: ' + error.message);
    }
  }

  async function registerSupervisor(e) {
    e.preventDefault();
    setMessage('');

    if (registration.password !== registration.confirm_password) {
      setMessage('Passwords do not match.');
      return;
    }

    if (registration.password.length < 6) {
      setMessage('Password must contain at least 6 characters.');
      return;
    }

    if (
      registration.branch_choice === 'existing' &&
      !registration.requested_branch_id
    ) {
      setMessage('Please select a branch.');
      return;
    }

    if (
      registration.branch_choice === 'new' &&
      !registration.requested_branch_name.trim()
    ) {
      setMessage('Please enter the requested branch name.');
      return;
    }

    setBusy(true);

    try {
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
        options: { data: metadata }
      });

      if (error) {
        setMessage(error.message);
      } else if (data.session) {
        setMessage(
          'Registration submitted. Your application is awaiting admin approval.'
        );
        setMode('login');
      } else {
        setMessage(
          'Registration submitted. Please check your email to confirm your account. Your application is awaiting admin approval.'
        );
        setMode('login');
      }
    } catch (error) {
      setMessage('Registration connection error: ' + error.message);
    } finally {
      setBusy(false);
    }
  }

  async function approveSupervisor(applicant) {
    if (!window.confirm(
      `Approve ${applicant.full_name} as a supervisor?`
    )) return;

    setBusy(true);
    setMessage('');

    try {
      let assignedBranchId = applicant.requested_branch_id;

      if (!assignedBranchId) {
        if (!applicant.requested_branch_name) {
          setMessage('This application has no requested branch.');
          return;
        }

        const { data: newBranch, error: branchError } = await supabase
          .from('branches')
          .insert({
            name: applicant.requested_branch_name,
            supervisor_name: applicant.full_name,
            location: applicant.requested_location || '',
            active: true
          })
          .select('id')
          .single();

        if (branchError) {
          setMessage(branchError.message);
          return;
        }

        assignedBranchId = newBranch.id;
      } else {
        const { error: branchUpdateError } = await supabase
          .from('branches')
          .update({
            supervisor_name: applicant.full_name
          })
          .eq('id', assignedBranchId);

        if (branchUpdateError) {
          setMessage(
            'Could not update branch supervisor: ' +
            branchUpdateError.message
          );
          return;
        }
      }

      const { error } = await supabase
        .from('profiles')
        .update({
          role: 'supervisor',
          branch_id: assignedBranchId,
          approval_status: 'approved'
        })
        .eq('id', applicant.id);

      if (error) {
        setMessage(
          'Branch may have been created, but profile approval failed: ' +
          error.message
        );
      } else {
        setMessage('Supervisor approved successfully.');
      }

      await load();
    } catch (error) {
      setMessage('Approval error: ' + error.message);
    } finally {
      setBusy(false);
    }
  }

  async function rejectSupervisor(applicant) {
    if (!window.confirm(
      `Reject the application from ${applicant.full_name}?`
    )) return;

    setBusy(true);

    try {
      const { error } = await supabase
        .from('profiles')
        .update({ approval_status: 'rejected' })
        .eq('id', applicant.id);

      setMessage(error?.message || 'Application rejected.');
      await load();
    } catch (error) {
      setMessage('Rejection error: ' + error.message);
    } finally {
      setBusy(false);
    }
  }

  async function addBranch(e) {
    e.preventDefault();

    if (!isAdmin) return;

    setBusy(true);

    try {
      const { error } = await supabase
        .from('branches')
        .insert(branch);

      if (error) {
        setMessage(error.message);
      } else {
        setMessage('Branch saved.');
        setBranch({
          name: '',
          supervisor_name: '',
          location: ''
        });
        await load();
      }
    } catch (error) {
      setMessage('Branch connection error: ' + error.message);
    } finally {
      setBusy(false);
    }
  }

  async function addPurchase(e) {
    e.preventDefault();

    if (busy) return;

    setMessage('');

    if (!session?.user?.id) {
      setMessage('Your session has expired. Please sign in again.');
      return;
    }

    const selectedBranch = isSupervisor
      ? profile?.branch_id
      : purchase.branch_id;

    if (!selectedBranch) {
      setMessage('Please select a branch.');
      return;
    }

    if (!purchase.purchase_date || !purchase.submission_date) {
      setMessage('Please enter both dates.');
      return;
    }

    if (
      purchase.sales_amount === '' ||
      !Number.isFinite(Number(purchase.sales_amount)) ||
      Number(purchase.sales_amount) < 0
    ) {
      setMessage('Please enter a valid purchase value.');
      return;
    }

    if (
      purchase.gold_weight === '' ||
      !Number.isFinite(Number(purchase.gold_weight)) ||
      Number(purchase.gold_weight) <= 0
    ) {
      setMessage('Please enter a valid gold weight.');
      return;
    }

    if (!units.includes(purchase.weight_unit)) {
      setMessage('Please select a valid gold weight unit.');
      return;
    }

    setBusy(true);

    try {
      const { error } = await supabase
        .from('purchases')
        .insert({
          branch_id: selectedBranch,
          purchase_date: purchase.purchase_date,
          submission_date: purchase.submission_date,
          sales_amount: Number(purchase.sales_amount),
          gold_weight: Number(purchase.gold_weight),
          weight_unit: purchase.weight_unit,
          notes: purchase.notes || '',
          created_by: session.user.id
        });

      if (error) {
        setMessage('Purchase not saved: ' + error.message);
        return;
      }

      setMessage('Purchase saved successfully!');

      setPurchase({
        branch_id: '',
        purchase_date: today,
        submission_date: today,
        sales_amount: '',
        gold_weight: '',
        weight_unit: 'Carat (C.T.)',
        notes: ''
      });

      await load();
    } catch (error) {
      setMessage(
        'Connection error while saving: ' +
        (error?.message || 'Unknown error')
      );
    } finally {
      setBusy(false);
    }
  }

  const total = useMemo(
    () => rows.reduce(
      (s, x) => s + Number(x.sales_amount || 0),
      0
    ),
    [rows]
  );

  const month = rows
    .filter(x => x.purchase_date?.slice(0, 7) === currentMonth)
    .reduce((s, x) => s + Number(x.sales_amount || 0), 0);

  const allTimePounds = totalBusinessPounds(rows);

  const ranking = useMemo(() => {
    const totals = {};

    rows.forEach(r => {
      totals[r.branch_id] =
        (totals[r.branch_id] || 0) + Number(r.sales_amount);
    });

    return Object.entries(totals)
      .map(([id, value]) => {
        const branchInfo = branches.find(b => b.id === id);

        return {
          id,
          name: branchInfo?.name || 'Branch',
          location: branchInfo?.location,
          supervisor_name: branchInfo?.supervisor_name,
          value
        };
      })
      .sort((a, b) => b.value - a.value);
  }, [rows, branches]);

  const visibleBranches = isSupervisor
    ? branches.filter(b => b.id === profile.branch_id)
    : branches.filter(b => b.active);

  const weekRange = getWeekRange(weekDate);

  const weeklyRows = rows.filter(row =>
    row.purchase_date >= weekRange.start &&
    row.purchase_date <= weekRange.end
  );

  const weeklyPerformance = getBranchPerformance(
    visibleBranches,
    weeklyRows
  );

  const monthlyRows = rows.filter(
    row => row.purchase_date?.slice(0, 7) === reportMonth
  );

  const monthlyPerformance = getBranchPerformance(
    visibleBranches,
    monthlyRows
  );

  const previousMonth = getPreviousMonth(reportMonth);

  const previousMonthRows = rows.filter(
    row => row.purchase_date?.slice(0, 7) === previousMonth
  );

  const monthlyTotal = monthlyRows.reduce(
    (sum, row) => sum + Number(row.sales_amount || 0),
    0
  );

  const previousMonthTotal = previousMonthRows.reduce(
    (sum, row) => sum + Number(row.sales_amount || 0),
    0
  );

  const monthlyChange = previousMonthTotal === 0
    ? null
    : ((monthlyTotal - previousMonthTotal) / previousMonthTotal) * 100;

  const weeklyTotal = weeklyRows.reduce(
    (sum, row) => sum + Number(row.sales_amount || 0),
    0
  );

  const weeklyPounds = totalBusinessPounds(weeklyRows);
  const monthlyPounds = totalBusinessPounds(monthlyRows);

  const weeklyLeader = weeklyPerformance[0];
  const weeklyLowest = weeklyPerformance.length
    ? weeklyPerformance[weeklyPerformance.length - 1]
    : null;

  const monthlyLeader = monthlyPerformance[0];
  const monthlyLowest = monthlyPerformance.length
    ? monthlyPerformance[monthlyPerformance.length - 1]
    : null;

  const leaderboardRange = leaderboardPeriod === 'weekly'
    ? getWeekRange(leaderboardWeekDate)
    : getMonthRange(leaderboardMonth);

  const ownBranchIndex = leaderboardItems.findIndex(
    item => item.branch_id === profile?.branch_id
  );

  const ownBranch = ownBranchIndex >= 0
    ? leaderboardItems[ownBranchIndex]
    : null;

  const leaderboardSalesTotal = leaderboardItems.reduce(
    (sum, item) => sum + Number(item.total_sales || 0),
    0
  );

  const leaderboardPoundsTotal = leaderboardItems.reduce(
    (sum, item) =>
      sum + Number(item.total_business_pounds || 0),
    0
  );

  const leaderboardTransactions = leaderboardItems.reduce(
    (sum, item) => sum + Number(item.transactions || 0),
    0
  );

  if (!configured) {
    return (
      <main className="center">
        <section className="card">
          <h1>Alpha Nest Gold Enterprise</h1>
          <p>Connect Supabase using your Vercel environment variables.</p>
        </section>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="center">
        {mode === 'login' ? (
          <form className="card form" onSubmit={login}>
            <div className="gold">◆</div>
            <h1>Alpha Nest Gold Enterprise</h1>
            <p>Management system sign in</p>

            <label>
              Email
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </label>

            <label>
              Password
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
            </label>

            <button disabled={busy}>
              {busy ? 'Please wait...' : 'Sign in'}
            </button>

            <p>{message}</p>

            <button
              type="button"
              className="light"
              onClick={() => {
                setMode('register');
                loadSignupBranches();
                setMessage('');
              }}
            >
              Register as supervisor
            </button>
          </form>
        ) : (
          <form className="card form" onSubmit={registerSupervisor}>
            <h1>Supervisor Registration</h1>
            <p>
              Your application must be approved by the administrator.
            </p>

            <label>
              Full name
              <input
                required
                value={registration.full_name}
                onChange={e => setRegistration({
                  ...registration,
                  full_name: e.target.value
                })}
              />
            </label>

            <label>
              Phone number
              <input
                required
                value={registration.phone}
                onChange={e => setRegistration({
                  ...registration,
                  phone: e.target.value
                })}
              />
            </label>

            <label>
              Email
              <input
                type="email"
                required
                value={registration.email}
                onChange={e => setRegistration({
                  ...registration,
                  email: e.target.value
                })}
              />
            </label>

            <label>
              Password
              <input
                type="password"
                required
                value={registration.password}
                onChange={e => setRegistration({
                  ...registration,
                  password: e.target.value
                })}
              />
            </label>

            <label>
              Confirm password
              <input
                type="password"
                required
                value={registration.confirm_password}
                onChange={e => setRegistration({
                  ...registration,
                  confirm_password: e.target.value
                })}
              />
            </label>

            <label>
              Branch request
              <select
                required
                value={registration.branch_choice}
                onChange={e => setRegistration({
                  ...registration,
                  branch_choice: e.target.value,
                  requested_branch_id: '',
                  requested_branch_name: ''
                })}
              >
                <option value="">Choose an option</option>
                <option value="existing">
                  Select an existing branch
                </option>
                <option value="new">
                  Request a new branch
                </option>
              </select>
            </label>

            {registration.branch_choice === 'existing' && (
              <label>
                Select branch
                <select
                  required
                  value={registration.requested_branch_id}
                  onChange={e => setRegistration({
                    ...registration,
                    requested_branch_id: e.target.value
                  })}
                >
                  <option value="">Choose branch</option>
                  {branches.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.name} — {b.location || 'Location not specified'}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {registration.branch_choice === 'new' && (
              <>
                <label>
                  Requested branch name
                  <input
                    required
                    value={registration.requested_branch_name}
                    onChange={e => setRegistration({
                      ...registration,
                      requested_branch_name: e.target.value
                    })}
                  />
                </label>

                <label>
                  Requested branch location
                  <input
                    required
                    value={registration.requested_location}
                    onChange={e => setRegistration({
                      ...registration,
                      requested_location: e.target.value
                    })}
                  />
                </label>
              </>
            )}

            <button disabled={busy}>
              {busy ? 'Submitting...' : 'Submit registration'}
            </button>

            <p>{message}</p>

            <button
              type="button"
              className="light"
              onClick={() => {
                setMode('login');
                setMessage('');
              }}
            >
              Back to sign in
            </button>
          </form>
        )}
      </main>
    );
  }

  if (busy && !profile) {
    return (
      <main className="center">
        <p>Loading your account...</p>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="center">
        <section className="card">
          <h2>Profile not available</h2>
          <p>{message || 'Please contact the administrator.'}</p>
          <button onClick={() => supabase.auth.signOut()}>
            Sign out
          </button>
        </section>
      </main>
    );
  }

  if (profile.approval_status === 'pending') {
    return (
      <main className="center">
        <section className="card">
          <h1>Application pending</h1>
          <p>
            Your supervisor registration has been received.
            The administrator must approve your application before
            you can access the management system.
          </p>
          <button onClick={load}>Check application status</button>
          <button
            className="light"
            onClick={() => supabase.auth.signOut()}
          >
            Sign out
          </button>
        </section>
      </main>
    );
  }

  if (profile.approval_status === 'rejected') {
    return (
      <main className="center">
        <section className="card">
          <h1>Application not approved</h1>
          <p>Please contact the administrator for more information.</p>
          <button onClick={() => supabase.auth.signOut()}>
            Sign out
          </button>
        </section>
      </main>
    );
  }

  return (
    <div className="layout">
      <aside>
        <div className="brand">
          ◆ <b>ALPHA NEST</b>
          <small>GOLD ENTERPRISE</small>
        </div>

        {[
          'Dashboard',
          'Branches',
          'Purchases',
          'Reports'
        ].map(x => (
          <button
            key={x}
            className={tab === x ? 'selected' : ''}
            onClick={() => setTab(x)}
          >
            {x}
          </button>
        ))}

        {canViewLeaderboard && (
          <button
            className={tab === 'Leaderboard' ? 'selected' : ''}
            onClick={() => setTab('Leaderboard')}
          >
            Branch Leaderboard
          </button>
        )}

        {isAdmin && (
          <button
            className={tab === 'Approvals' ? 'selected' : ''}
            onClick={() => setTab('Approvals')}
          >
            Approvals ({pending.length})
          </button>
        )}

        <div className="user">
          {profile.full_name || session.user.email}
          <small>{profile.role}</small>
          {isSupervisor && (() => {
            const own = branches.find(b => b.id === profile.branch_id);
            return own ? (
              <small>
                {own.name}<br />
                {own.location || 'Location not set'}
              </small>
            ) : null;
          })()}
          <button onClick={() => supabase.auth.signOut()}>
            Sign out
          </button>
        </div>
      </aside>

      <main>
        <header>
          <div>
            <small>COMPANY OPERATIONS</small>
            <h1>{tab}</h1>
          </div>

          <div style={{
            display: 'flex',
            gap: 8,
            alignItems: 'center'
          }}>
            <button className="light" onClick={load}>
              Refresh
            </button>

            <button
              onClick={async () => {
                const { error } = await supabase.auth.signOut();
                if (error) setMessage(error.message);
              }}
            >
              Sign out
            </button>
          </div>
        </header>

        {message && <p className="message">{message}</p>}
        {busy && <p>Loading...</p>}

        {tab === 'Dashboard' && (
          <>
            <div className="stats">
              <article>
                <small>Active branches</small>
                <strong>{branches.filter(x => x.active).length}</strong>
              </article>

              <article>
                <small>Purchase entries</small>
                <strong>{rows.length}</strong>
              </article>

              <article>
                <small>All-time purchase value</small>
                <strong>{cash(total)}</strong>
              </article>

              <article>
                <small>This month's purchase value</small>
                <strong>{cash(month)}</strong>
              </article>

              <article>
                <small>All-time business pounds</small>
                <strong>{formatPounds(allTimePounds)}</strong>
              </article>
            </div>

            <section className="card">
              <h2>Branch sales ranking (accessible records)</h2>

              {ranking.length ? ranking.map((x, i) => (
                <div className="line" key={x.id}>
                  <BranchDetails
                    name={`${i + 1}. ${x.name}`}
                    location={x.location}
                    supervisor={x.supervisor_name}
                  />
                  <strong>{cash(x.value)}</strong>
                </div>
              )) : <p>No purchase records yet.</p>}

              <button onClick={() => setTab('Leaderboard')}>
                View company-wide branch leaderboard
              </button>
            </section>

            <section className="card">
              <h2>Recent purchases</h2>
              <Table rows={rows.slice(0, 10)} />
            </section>
          </>
        )}

        {tab === 'Leaderboard' && canViewLeaderboard && (
          <div>
            <section className="card">
              <h2>Company-wide branch performance</h2>

              <p>
                Compare branch sales and converted business pounds.
                Branch names, locations and supervisors are displayed
                together. Individual purchase details remain restricted.
              </p>

              <div style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 10,
                marginBottom: 18
              }}>
                <button
                  className={leaderboardPeriod === 'weekly' ? '' : 'light'}
                  onClick={() => setLeaderboardPeriod('weekly')}
                >
                  Weekly ranking
                </button>

                <button
                  className={leaderboardPeriod === 'monthly' ? '' : 'light'}
                  onClick={() => setLeaderboardPeriod('monthly')}
                >
                  Monthly ranking
                </button>
              </div>

              {leaderboardPeriod === 'weekly' ? (
                <label>
                  Select a date within the week
                  <input
                    type="date"
                    value={leaderboardWeekDate}
                    onChange={e => setLeaderboardWeekDate(e.target.value)}
                  />
                </label>
              ) : (
                <label>
                  Select reporting month
                  <input
                    type="month"
                    value={leaderboardMonth}
                    onChange={e => setLeaderboardMonth(e.target.value)}
                  />
                </label>
              )}

              <p>
                Reporting period:{' '}
                <b>{leaderboardRange.start}</b> to{' '}
                <b>{leaderboardRange.end}</b>
              </p>

              <button
                className="light"
                disabled={leaderboardLoading}
                onClick={() => loadLeaderboard(
                  leaderboardRange.start,
                  leaderboardRange.end
                )}
              >
                {leaderboardLoading ? 'Refreshing...' : 'Refresh leaderboard'}
              </button>
            </section>

            <div className="stats">
              <article>
                <small>Branches ranked</small>
                <strong>{leaderboardItems.length}</strong>
              </article>

              <article>
                <small>Company total sales</small>
                <strong>{cash(leaderboardSalesTotal)}</strong>
              </article>

              <article>
                <small>Company business pounds</small>
                <strong>{formatPounds(leaderboardPoundsTotal)}</strong>
              </article>

              <article>
                <small>Total transactions</small>
                <strong>{leaderboardTransactions}</strong>
              </article>

              <article>
                <small>Leading branch</small>
                {leaderboardItems[0] ? (
                  <div>
                    <BranchDetails
                      name={leaderboardItems[0].branch_name}
                      location={leaderboardItems[0].location}
                      supervisor={leaderboardItems[0].supervisor_name}
                    />
                  </div>
                ) : (
                  <strong>No records yet</strong>
                )}
              </article>

              <article>
                <small>Your branch position</small>
                <strong>
                  {ownBranch
                    ? `${ownBranchIndex + 1} of ${leaderboardItems.length}`
                    : 'Not available'}
                </strong>
              </article>
            </div>

            {ownBranch && (
              <section className="card">
                <h2>Your branch performance</h2>

                <BranchDetails
                  name={ownBranch.branch_name}
                  location={ownBranch.location}
                  supervisor={ownBranch.supervisor_name}
                />

                <div className="stats">
                  <article>
                    <small>Your position</small>
                    <strong>#{ownBranchIndex + 1}</strong>
                  </article>

                  <article>
                    <small>Your branch sales</small>
                    <strong>{cash(ownBranch.total_sales)}</strong>
                  </article>

                  <article>
                    <small>Your business pounds</small>
                    <strong>
                      {formatPounds(ownBranch.total_business_pounds)}
                    </strong>
                  </article>
                </div>
              </section>
            )}

            <section className="card">
              <h2>Branch sales comparison</h2>

              {leaderboardLoading ? (
                <p>Loading branch performance...</p>
              ) : (
                <PerformanceChart
                  items={leaderboardItems.map(item => ({
                    id: item.branch_id,
                    name: item.branch_name,
                    location: item.location,
                    supervisor_name: item.supervisor_name,
                    value: Number(item.total_sales || 0)
                  }))}
                />
              )}
            </section>

            <section className="card">
              <h2>
                {leaderboardPeriod === 'weekly'
                  ? 'Weekly branch leaderboard'
                  : 'Monthly branch leaderboard'}
              </h2>

              {leaderboardLoading ? (
                <p>Loading leaderboard...</p>
              ) : (
                <LeaderboardTable
                  items={leaderboardItems}
                  ownBranchId={profile.branch_id}
                />
              )}
            </section>

            <p>
              Ranking is based on total purchase value in GH₵.
              Business pounds are displayed separately.
            </p>
          </div>
        )}

        {tab === 'Branches' && (
          <div className="columns">
            {isAdmin && (
              <form className="card form" onSubmit={addBranch}>
                <h2>Register branch</h2>

                <label>
                  Branch name
                  <input
                    required
                    value={branch.name}
                    onChange={e => setBranch({
                      ...branch,
                      name: e.target.value
                    })}
                  />
                </label>

                <label>
                  Supervisor / caretaker
                  <input
                    required
                    value={branch.supervisor_name}
                    onChange={e => setBranch({
                      ...branch,
                      supervisor_name: e.target.value
                    })}
                  />
                </label>

                <label>
                  Location
                  <input
                    value={branch.location}
                    onChange={e => setBranch({
                      ...branch,
                      location: e.target.value
                    })}
                  />
                </label>

                <button disabled={busy}>Save branch</button>
              </form>
            )}

            <section className="card">
              <h2>Saved branches</h2>
              {visibleBranches.map(x => (
                <div className="line" key={x.id}>
                  <BranchDetails
                    name={x.name}
                    location={x.location}
                    supervisor={x.supervisor_name}
                  />
                </div>
              ))}
            </section>
          </div>
        )}

        {tab === 'Purchases' && (
          <div className="columns">
            <form className="card form" onSubmit={addPurchase}>
              <h2>Record gold purchase</h2>
              <p>
                Purchase date determines the reporting month.
                Submission date records when it was reported.
              </p>

              {isSupervisor ? (
                <label>
                  Branch
                  <input
                    readOnly
                    value={(() => {
                      const own = branches.find(
                        b => b.id === profile.branch_id
                      );
                      return own
                        ? `${own.name} — ${branchLocation(own.location)} — ${branchSupervisor(own.supervisor_name)}`
                        : '';
                    })()}
                  />
                </label>
              ) : (
                <label>
                  Branch
                  <select
                    required
                    value={purchase.branch_id}
                    onChange={e => setPurchase({
                      ...purchase,
                      branch_id: e.target.value
                    })}
                  >
                    <option value="">Choose branch</option>
                    {branches.filter(x => x.active).map(x => (
                      <option key={x.id} value={x.id}>
                        {x.name} — {x.location || 'Location not set'} — {x.supervisor_name || 'Not assigned'}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="two">
                <label>
                  Purchase date
                  <input
                    type="date"
                    required
                    value={purchase.purchase_date}
                    onChange={e => setPurchase({
                      ...purchase,
                      purchase_date: e.target.value
                    })}
                  />
                </label>

                <label>
                  Submission date
                  <input
                    type="date"
                    required
                    value={purchase.submission_date}
                    onChange={e => setPurchase({
                      ...purchase,
                      submission_date: e.target.value
                    })}
                  />
                </label>
              </div>

              <label>
                Purchase value (GH₵)
                <input
                  type="number"
                  min="0"
                  step=".01"
                  required
                  value={purchase.sales_amount}
                  onChange={e => setPurchase({
                    ...purchase,
                    sales_amount: e.target.value
                  })}
                />
              </label>

              <div className="two">
                <label>
                  Gold weight
                  <input
                    type="number"
                    min="0"
                    step=".001"
                    required
                    value={purchase.gold_weight}
                    onChange={e => setPurchase({
                      ...purchase,
                      gold_weight: e.target.value
                    })}
                  />
                </label>

                <label>
                  Unit
                  <select
                    value={purchase.weight_unit}
                    onChange={e => setPurchase({
                      ...purchase,
                      weight_unit: e.target.value
                    })}
                  >
                    {units.map(x => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="card">
                <small>Automatic business-pound conversion</small>
                <h2>{formatPounds(convertedPurchaseWeight)}</h2>
                <p>
                  Based on your Alpha Nest conversion standard.
                  Original weight will also be saved.
                </p>
              </div>

              <label>
                Notes
                <textarea
                  value={purchase.notes}
                  onChange={e => setPurchase({
                    ...purchase,
                    notes: e.target.value
                  })}
                />
              </label>

              <button disabled={busy}>
                {busy ? 'Saving purchase...' : 'Save purchase'}
              </button>
            </form>

            <section className="card">
              <h2>Purchase history</h2>
              <Table rows={rows} />
            </section>
          </div>
        )}

        {tab === 'Reports' && (
          <div>
            <section className="card">
              <h2>Weekly branch performance</h2>

              <label>
                Select a date within the week
                <input
                  type="date"
                  value={weekDate}
                  onChange={e => setWeekDate(e.target.value)}
                />
              </label>

              <p>
                Reporting week: <b>{weekRange.start}</b> to{' '}
                <b>{weekRange.end}</b>
              </p>

              <div className="stats">
                <article>
                  <small>Weekly purchase value</small>
                  <strong>{cash(weeklyTotal)}</strong>
                </article>

                <article>
                  <small>Weekly business pounds</small>
                  <strong>{formatPounds(weeklyPounds)}</strong>
                </article>

                <article>
                  <small>Transactions</small>
                  <strong>{weeklyRows.length}</strong>
                </article>

                <article>
                  <small>Leading branch</small>
                  {weeklyLeader?.value > 0 ? (
                    <BranchDetails
                      name={weeklyLeader.name}
                      location={weeklyLeader.location}
                      supervisor={weeklyLeader.supervisor_name}
                    />
                  ) : (
                    <strong>No leading branch yet</strong>
                  )}
                </article>

                <article>
                  <small>Lowest-performing branch</small>
                  {weeklyLowest?.value > 0 ? (
                    <BranchDetails
                      name={weeklyLowest.name}
                      location={weeklyLowest.location}
                      supervisor={weeklyLowest.supervisor_name}
                    />
                  ) : (
                    <strong>No purchases recorded</strong>
                  )}
                </article>
              </div>
            </section>

            <section className="card">
              <h2>Weekly performance chart</h2>
              <PerformanceChart items={weeklyPerformance} />
              <p>
                Branches are ranked by total purchase value for the
                selected week, from highest to lowest.
              </p>
            </section>

            <section className="card">
              <h2>Weekly branch ranking</h2>
              <PerformanceTable items={weeklyPerformance} />
            </section>

            <section className="card">
              <h2>End-of-month report</h2>

              <label>
                Select reporting month
                <input
                  type="month"
                  value={reportMonth}
                  onChange={e => setReportMonth(e.target.value)}
                />
              </label>

              <h3>{monthName(reportMonth)}</h3>

              <div className="stats">
                <article>
                  <small>Total purchase value</small>
                  <strong>{cash(monthlyTotal)}</strong>
                </article>

                <article>
                  <small>Total business pounds</small>
                  <strong>{formatPounds(monthlyPounds)}</strong>
                </article>

                <article>
                  <small>Transactions</small>
                  <strong>{monthlyRows.length}</strong>
                </article>

                <article>
                  <small>Leading branch</small>
                  {monthlyLeader?.value > 0 ? (
                    <BranchDetails
                      name={monthlyLeader.name}
                      location={monthlyLeader.location}
                      supervisor={monthlyLeader.supervisor_name}
                    />
                  ) : (
                    <strong>No leading branch yet</strong>
                  )}
                </article>

                <article>
                  <small>Lowest-performing branch</small>
                  {monthlyLowest?.value > 0 ? (
                    <BranchDetails
                      name={monthlyLowest.name}
                      location={monthlyLowest.location}
                      supervisor={monthlyLowest.supervisor_name}
                    />
                  ) : (
                    <strong>No purchases recorded</strong>
                  )}
                </article>
              </div>

              <div className="card">
                <h3>Previous month comparison</h3>
                <p>
                  Previous month ({monthName(previousMonth)}):{' '}
                  <b>{cash(previousMonthTotal)}</b>
                </p>
                <p>
                  Selected month ({monthName(reportMonth)}):{' '}
                  <b>{cash(monthlyTotal)}</b>
                </p>

                <p>
                  Performance change:{' '}
                  <b>
                    {monthlyChange === null
                      ? 'No previous-month baseline'
                      : `${monthlyChange >= 0 ? '+' : ''}${monthlyChange.toFixed(2)}%`}
                  </b>
                </p>
              </div>
            </section>

            <section className="card">
              <h2>Monthly performance chart</h2>
              <PerformanceChart items={monthlyPerformance} />
            </section>

            <section className="card">
              <h2>Monthly branch ranking</h2>
              <PerformanceTable items={monthlyPerformance} />
            </section>

            <section className="card">
              <h2>Monthly gold weight summary</h2>

              {units.map(unit => {
                const weight = monthlyRows
                  .filter(row => row.weight_unit === unit)
                  .reduce(
                    (sum, row) => sum + Number(row.gold_weight || 0),
                    0
                  );

                return (
                  <div className="line" key={unit}>
                    <b>{unit}</b>
                    <strong>{weight.toFixed(3)}</strong>
                  </div>
                );
              })}

              <div className="line">
                <b>Total converted business pounds</b>
                <strong>{formatPounds(monthlyPounds)}</strong>
              </div>
            </section>

            <section className="card">
              <h2>Monthly purchase records</h2>
              <Table rows={monthlyRows} />
            </section>

            <button onClick={() => window.print()}>
              Print / Save report
            </button>
          </div>
        )}

        {tab === 'Approvals' && isAdmin && (
          <section className="card">
            <h2>Supervisor applications</h2>

            {pending.length === 0 ? (
              <p>No pending applications.</p>
            ) : pending.map(applicant => (
              <div className="card" key={applicant.id}>
                <h3>{applicant.full_name}</h3>
                <p>Email: {applicant.email}</p>
                <p>Phone: {applicant.phone}</p>
                <p>
                  Branch request: {
                    applicant.requested_branch_name ||
                    branches.find(
                      b => b.id === applicant.requested_branch_id
                    )?.name ||
                    'Not specified'
                  }
                </p>

                {applicant.requested_location && (
                  <p>
                    Requested location: {applicant.requested_location}
                  </p>
                )}

                <button
                  disabled={busy}
                  onClick={() => approveSupervisor(applicant)}
                >
                  Approve
                </button>

                <button
                  className="light"
                  disabled={busy}
                  onClick={() => rejectSupervisor(applicant)}
                >
                  Reject
                </button>
              </div>
            ))}
          </section>
        )}

        <footer>
          Alpha Nest Gold Enterprise · Internal management system
        </footer>
      </main>
    </div>
  );
}

function Table({ rows }) {
  return rows.length ? (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>Branch details</th>
            <th>Purchase date</th>
            <th>Submitted</th>
            <th>Value</th>
            <th>Original weight</th>
            <th>Business pounds</th>
          </tr>
        </thead>

        <tbody>
          {rows.map(x => (
            <tr key={x.id}>
              <td>
                <BranchDetails
                  name={x.branches?.name}
                  location={x.branches?.location}
                  supervisor={x.branches?.supervisor_name}
                />
              </td>

              <td>{x.purchase_date}</td>
              <td>{x.submission_date}</td>
              <td>{cash(x.sales_amount)}</td>
              <td>{x.gold_weight} {x.weight_unit}</td>

              <td>
                <b>
                  {formatPounds(
                    toBusinessPounds(x.gold_weight, x.weight_unit)
                  )}
                </b>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : <p>No records yet.</p>;
}
