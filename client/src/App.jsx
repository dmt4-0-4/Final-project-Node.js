import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

const when = (iso) =>
  new Date(iso).toLocaleString('en-US', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const statuses = { SCHEDULED: 'Scheduled', COMPLETED: 'Completed', CANCELED: 'Cancelled' };
const values = (event) => Object.fromEntries(new FormData(event.target));

export default function App() {
  const [session, setSession] = useState(() => JSON.parse(sessionStorage.getItem('session') ?? 'null'));
  const change = (next) => {
    if (next) sessionStorage.setItem('session', JSON.stringify(next));
    else sessionStorage.removeItem('session');
    setSession(next);
  };

  return (
    <main>
      <header>
        <h1>Book an appointment with a doctor</h1>
        {session && (
          <p>
            {session.user.email} <button className="plain" onClick={() => change(null)}>Log Out</button>
          </p>
        )}
      </header>
      {session ? <Dashboard session={session} onExpire={() => change(null)} /> : <Login onLogin={change} />}
    </main>
  );
}

function Login({ onLogin }) {
  const [isNew, setNew] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const data = values(event);
    setError('');
    try {
      if (isNew) await api('/auth/register', { body: data });
      onLogin(await api('/auth/login', { body: { email: data.email, password: data.password } }));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="panel narrow" onSubmit={submit}>
      <h2>{isNew ? 'Register' : 'Log In'}</h2>
      {isNew && (
        <>
          <label>Fullname<input name="fullName" required minLength={2} /></label>
          <label>Date of birth<input name="birthDate" type="date" required /></label>
        </>
      )}
      <label>Email<input name="email" type="email" required /></label>
      <label>Password<input name="password" type="password" required minLength={isNew ? 8 : 1} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button>{isNew ? 'Register' : 'Log in'}</button>
      <button type="button" className="plain" onClick={() => setNew(!isNew)}>
        {isNew ? 'I already have an account' : 'Create an account'}
      </button>
    </form>
  );
}

function Dashboard({ session: { token, user }, onExpire }) {
  const [appointments, setAppointments] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [message, setMessage] = useState('');

  const fail = useCallback((err) => (err.status === 401 ? onExpire() : setMessage(err.message)), []);
  const load = useCallback(async () => {
    try {
      const [a, p] = await Promise.all([
        api('/appointments?limit=50&order=desc', { token }),
        api('/prescriptions?limit=50&order=desc', { token }),
      ]);
      setAppointments(a.items);
      setPrescriptions(p.items);
    } catch (err) {
      fail(err);
    }
  }, [token, fail]);
  useEffect(() => void load(), [load]);

  async function act(path, body, method = 'POST') {
    setMessage('');
    try {
      await api(path, { token, body, method });
      await load();
      return true;
    } catch (err) {
      fail(err);
      return false;
    }
  }

  return (
    <>
      {message && <p className="error" role="alert">{message}</p>}
      {user.role === 'PATIENT' && <Doctors onBook={(body) => act('/appointments', body)} onError={fail} />}

      <section>
        <h2>{user.role === 'DOCTOR' ? "Doctor's office: patient consultations" : 'Appointments'}</h2>
        {!appointments.length && <p>There are no appointments available yet.</p>}
        {appointments.map((a) => (
          <article key={a.id} className={`visit ${a.status}`}>
            <time>{when(a.startsAt)}</time>
            <div>
              <strong>{user.role === 'DOCTOR' ? a.patient.fullName : a.doctor.fullName}</strong>
              <p>{a.clinic.name}: {a.reason}</p>
              <small>{statuses[a.status]}</small>
            </div>
            {a.status === 'SCHEDULED' && (
              <div>
                {user.role !== 'PATIENT' && <button onClick={() => act(`/appointments/${a.id}/complete`)}>Complete</button>}
                <button className="plain" onClick={() => act(`/appointments/${a.id}/cancel`)}>Cancel</button>
              </div>
            )}
            {user.role === 'DOCTOR' && a.status === 'COMPLETED' && !prescriptions.some((p) => p.appointmentId === a.id) && (
              <PrescriptionForm
                title="Write a prescription"
                onSave={(data) => act('/prescriptions', { appointmentId: a.id, ...data })}
              />
            )}
          </article>
        ))}
      </section>

      <section>
        <h2>Prescriptions</h2>
        {!prescriptions.length && <p>There are no prescriptions yet.</p>}
        {prescriptions.map((p) => {
          const visit = appointments.find((a) => a.id === p.appointmentId);
          return (
            <article key={p._id} className="panel">
              {visit && <h3>{visit.patient.fullName}, {when(visit.startsAt)}</h3>}
              {p.medications.map((m, i) => (
                <p key={i}><strong>{m.name}</strong> {m.dosage}, {m.frequency}, days: {m.durationDays}</p>
              ))}
              {p.notes && <p>{p.notes}</p>}
              {user.role === 'DOCTOR' && (
                <PrescriptionForm
                  title="Change prescription"
                  initial={p}
                  onSave={(data) => act(`/prescriptions/${p._id}`, data, 'PATCH')}
                />
              )}
            </article>
          );
        })}
      </section>
    </>
  );
}

function PrescriptionForm({ title, initial, onSave }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState(1);
  const start = () => {
    setRows(initial?.medications.length ?? 1);
    setOpen(true);
  };

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.target);
    const medications = form.getAll('name').map((name, i) => ({
      name,
      dosage: form.getAll('dosage')[i],
      frequency: form.getAll('frequency')[i],
      durationDays: Number(form.getAll('durationDays')[i]),
    }));
    if (await onSave({ medications, notes: form.get('notes') })) setOpen(false);
  }

  if (!open) return <button onClick={start}>{title}</button>;
  return (
    <form className="wide" onSubmit={submit}>
      {Array.from({ length: rows }, (_, i) => {
        const m = initial?.medications[i];
        return (
          <fieldset key={i}>
            <legend>Medicine {i + 1}</legend>
            <label>Name<input name="name" defaultValue={m?.name} required /></label>
            <label>Dosage<input name="dosage" defaultValue={m?.dosage} required /></label>
            <label>How to take<input name="frequency" defaultValue={m?.frequency} required /></label>
            <label>Days<input name="durationDays" type="number" min="1" max="365" defaultValue={m?.durationDays} required /></label>
          </fieldset>
        );
      })}
      <button type="button" className="plain" onClick={() => setRows(rows + 1)}>Add medication</button>
      <label>Comment<input name="notes" defaultValue={initial?.notes} maxLength={2000} /></label>
      <button>Save prescription</button>
      <button type="button" className="plain" onClick={() => setOpen(false)}>Close</button>
    </form>
  );
}

function Doctors({ onBook, onError }) {
  const [search, setSearch] = useState('');
  const [doctors, setDoctors] = useState([]);
  const [chosen, setChosen] = useState(null);

  useEffect(() => {
    let current = true;
    api(`/doctors?limit=20&search=${encodeURIComponent(search)}`)
      .then((data) => current && setDoctors(data.items))
      .catch(onError);
    return () => void (current = false);
  }, [search, onError]);

  async function submit(event) {
    event.preventDefault();
    const { clinicId, time, reason } = values(event);
    const body = { doctorId: chosen.id, clinicId, reason, startsAt: new Date(time).toISOString() };
    if (await onBook(body)) setChosen(null);
  }

  return (
    <section>
      <h2>Doctors</h2>
      <input aria-label="Find a doctor" placeholder="Search by name" value={search} onChange={(e) => setSearch(e.target.value)} />
      <ul>
        {doctors.map((d) => (
          <li key={d.id}>
            <span><strong>{d.fullName}</strong>, {d.specialization}</span>
            <button onClick={() => setChosen(d)}>Sign up</button>
          </li>
        ))}
      </ul>
      {chosen && (
        <form className="panel" key={chosen.id} onSubmit={submit}>
          <h3>Entry: {chosen.fullName}</h3>
          <label>Clinic
            <select name="clinicId" required>
              {chosen.clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label>Time (minutes 00 or 30)<input name="time" type="datetime-local" step="1800" required /></label>
          <label>Reason<input name="reason" required minLength={3} /></label>
          <button>Confirm appointment</button>
        </form>
      )}
    </section>
  );
}
