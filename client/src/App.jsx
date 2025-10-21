import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

const SERVER = import.meta.env.VITE_SERVER || 'http://localhost:4000';
const socket = io(SERVER);

export default function App() {
  const [phase, setPhase] = useState('auth');
  const [user, setUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const scrollRef = useRef();

  useEffect(() => {
    socket.on('connect', () => console.log('socket connected'));
    socket.on('private_message', (msg) => {
      if (!user) return;
      if (!selected) { setMsgs(prev => [...prev, msg]); return; }
      if (msg.from === selected.id || msg.to === selected.id) setMsgs(prev => [...prev, msg]);
    });
    return () => { socket.off('private_message'); }
  }, [user, selected]);

  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; }, [msgs]);

  async function register(name, pass, isAdmin=false){
    const r = await fetch(SERVER + '/register', { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({name, password:pass, isAdmin}) });
    const j = await r.json(); if (j.error) return alert(j.error);
    setUser(j.user); socket.emit('join',{ userId: j.user.id }); setPhase('chat'); fetchUsers(j.user.id);
  }
  async function login(name, pass){
    const r = await fetch(SERVER + '/login', { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({name, password:pass}) });
    const j = await r.json(); if (j.error) return alert(j.error);
    setUser(j.user); socket.emit('join',{ userId: j.user.id }); setPhase('chat'); fetchUsers(j.user.id);
  }

  async function fetchUsers(userId){
    const r = await fetch(`${SERVER}/users?userId=${userId}`);
    const j = await r.json(); setUsers(j.users || []);
  }

  async function openChat(u){
    setSelected(u);
    const r = await fetch(`${SERVER}/messages?a=${user.id}&b=${u.id}`);
    const j = await r.json(); setMsgs(j.messages || []);
  }

  function send(){
    if (!text.trim() || !selected) return;
    const payload = { to: selected.id, from: user.id, text };
    socket.emit('private_message', payload);
    setText('');
    setMsgs(prev => [...prev, { ...payload, ts: Date.now() }]);
  }

  if (phase === 'auth') return <Auth onLogin={login} onRegister={register} />;

  return (
    <div style={{display:'flex',height:'100vh'}}>
      <div style={{width:260,borderRight:'1px solid #ddd',padding:12}}>
        <h3>Salam, {user.name} {user.isAdmin? '(Admin)':''}</h3>
        <button onClick={() => fetchUsers(user.id)}>Refresh users</button>
        <div style={{marginTop:12}}>
          {users.map(u => (
            <div key={u.id} style={{padding:8,borderBottom:'1px solid #eee',cursor:'pointer'}} onClick={()=>openChat(u)}>
              {u.name}
            </div>
          ))}
        </div>
      </div>
      <div style={{flex:1,display:'flex',flexDirection:'column'}}>
        <div style={{flex:1,overflow:'auto',padding:12}} ref={scrollRef}>
          {selected ? <h4>Chat — {selected.name}</h4> : <h4>Select user to chat</h4>}
          {msgs.map((m,i)=> (
            <div key={i} style={{margin:6, textAlign: m.from===user.id? 'right':'left'}}>
              <div style={{display:'inline-block',padding:8,borderRadius:8,background:'#f1f1f1'}}>
                <small>{m.from===user.id? 'You': (m.fromName || selected.name)}</small>
                <div>{m.text}</div>
                <div style={{fontSize:10,opacity:.7}}>{new Date(m.ts).toLocaleString()}</div>
              </div>
            </div>
          ))}
        </div>
        <div style={{padding:12,borderTop:'1px solid #ddd',display:'flex',gap:8}}>
          <input value={text} onChange={e=>setText(e.target.value)} style={{flex:1,padding:8}} placeholder={selected? ('Message to '+selected.name) : 'Select user to send'} />
          <button onClick={send}>Send</button>
        </div>
      </div>
    </div>
  );
}

function Auth({ onLogin, onRegister }){
  const [name, setName] = useState('');
  const [pass, setPass] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  return (
    <div style={{display:'flex',height:'100vh',alignItems:'center',justifyContent:'center'}}>
      <div style={{width:360,padding:20,border:'1px solid #ddd',borderRadius:8}}>
        <h3>Login / Register</h3>
        <input placeholder="Name" value={name} onChange={e=>setName(e.target.value)} style={{width:'100%',padding:8,marginTop:8}} />
        <input placeholder="Password" value={pass} onChange={e=>setPass(e.target.value)} style={{width:'100%',padding:8,marginTop:8}} />
        <label style={{display:'block',marginTop:8}}><input type="checkbox" checked={isAdmin} onChange={e=>setIsAdmin(e.target.checked)} /> Register as admin</label>
        <div style={{display:'flex',gap:8,marginTop:12}}>
          <button onClick={()=>onLogin(name,pass)}>Login</button>
          <button onClick={()=>onRegister(name,pass,isAdmin)}>Register</button>
        </div>
      </div>
    </div>
  );
}
