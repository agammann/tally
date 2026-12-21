'use client';
import {useEffect,useRef,useState} from 'react';
import events from './lookup.json';

const savedEvents = JSON.stringify(events, null, 2);
const downloadUrl = `data:application/json;charset=utf-8,${encodeURIComponent(savedEvents)}`;

function SavedTrace() {
  const [start, finish] = events;
  const idRef = useRef<HTMLElement>(null);
  const [copyStatus, setCopyStatus] = useState('');

  async function copyInvocationId() {
    setCopyStatus('');
    try {
      await navigator.clipboard.writeText(start.invocationId);
      setCopyStatus('Invocation ID copied.');
    } catch {
      if (idRef.current) window.getSelection()?.selectAllChildren(idRef.current);
      setCopyStatus('Copy unavailable. Copy the invocation ID manually.');
    }
  }

  return (
    <section className="panel saved-trace" aria-labelledby="trace-title">
      <p className="muted">Saved SDK trace · Fictional example</p>
      <h2 id="trace-title">Parcel lookup</h2>
      <dl>
        <dt>Expected start</dt>
        <dd><code>{start.kind}</code> · <code>{start.tool}</code> begins.</dd>
        <dt>Expected finish</dt>
        <dd>
          <code>{finish.kind}</code> · <strong>{finish.outcome}</strong>
          <span className="muted"> · Shared invocation ID <code ref={idRef}>{start.invocationId}</code></span>
          <br />The lookup returned normally in {finish.durationMs?.toFixed(2)} ms.
        </dd>
      </dl>
      <div className="filter-row">
        <button type="button" onClick={copyInvocationId}>Copy invocation ID</button>
        <a className="button" download="lookup.json" href={downloadUrl}>
          Download trace (JSON)
        </a>
      </div>
      <div role="status" className="muted mt-2">{copyStatus}</div>
      <details>
        <summary>View saved events</summary>
        <pre>{savedEvents}</pre>
      </details>
      <p className="muted">Viewing this example sends no telemetry.</p>
    </section>
  );
}

export default function Login(){
 const [setup, setSetup] = useState<boolean | null>(null);
 const [error, setError] = useState('');
 const [busy, setBusy] = useState(false);
 const ready = setup !== null;

 useEffect(() => {
   let active = true;
   async function checkSetup() {
     try {
       const response = await fetch('/api/setup');
       if (!response.ok) throw new Error('Setup check failed');
       const data = await response.json();
       if (typeof data?.setupRequired !== 'boolean') throw new Error('Invalid setup response');
       if (active) setSetup(data.setupRequired);
     } catch {
       if (active) setError('Unable to connect. Check application readiness.');
     }
   }
   void checkSetup();
   return () => { active = false; };
 }, []);
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(!ready||busy)return;setBusy(true);setError('');const f=new FormData(e.currentTarget);const body=setup?Object.fromEntries(f):{email:f.get('email'),password:f.get('password')};try{const r=await fetch(setup?'/api/setup':'/api/auth/sign-in/email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(!r.ok){const d=await r.json();throw Error(d.error?.message??d.error??d.message??'Sign-in failed');}if(setup){setSetup(false);setError('Owner created. Sign in with your new credentials.');}else window.location.assign('/');}catch(e){setError(e instanceof Error?e.message:'Request failed');}finally{setBusy(false);}}
 return <main className="auth"><div className="auth-brand"><span className="mark">Ⅲ╱</span> Tally</div><p className="muted">Every agent action counts.</p>
 <div className="auth-panels">
   <SavedTrace />
   <div><section className="panel"><h1>{setup?'Set up your installation':'Welcome back'}</h1><p>{setup?'Create the single owner account using the setup token from your server.':'Sign in to inspect your instrumented applications.'}</p><form onSubmit={submit}>{setup&&<><label>Setup token<input required name="token" type="password" autoComplete="off" minLength={32}/></label><label>Your name<input required name="name" maxLength={80} autoComplete="name"/></label></>}<label>Email<input required name="email" type="email" autoComplete="username"/></label><label>Password<input required name="password" type="password" minLength={12} maxLength={128} autoComplete={setup?'new-password':'current-password'}/></label><button className="primary" disabled={!ready||busy}>{busy?'Working…':setup?'Create owner':'Sign in'}</button></form>{error&&<p role="alert" className="notice">{error}</p>}</section><p className="muted">Private installation · Owner access only</p></div>
 </div></main>;
}
