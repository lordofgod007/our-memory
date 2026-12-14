import React, { useEffect, useMemo, useRef, useState } from 'react';
import { supabase, hasSupabase } from './supabase';
import { Anchor, ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Heart, ImagePlus, LockKeyhole, Music2, Pencil, Settings, Sparkles, Trash2, Volume2, VolumeX, X } from 'lucide-react';

const demoMemories = [
]

function App() {
  const [memories, setMemories] = useState(demoMemories);
  const [settings, setSettings] = useState({ music_url:'', proposal_title:'เป็นแฟนกับเค้าได้ไหม?', proposal_message:'เค้าอยากสร้างความทรงจำดี ๆ กับเธอไปอีกเยอะเลยนะ' });
  const [loading, setLoading] = useState(true);
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(-1);
  const [proposal, setProposal] = useState(false);
  const [answer, setAnswer] = useState('');
  const [musicOn, setMusicOn] = useState(true);
  const [volume, setVolume] = useState(0.55);
  const [adminOpen, setAdminOpen] = useState(location.pathname === '/admin');
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [draft, setDraft] = useState({ title:'', caption:'', memory_date:'' });
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [editingMemory, setEditingMemory] = useState(null);
  const [editDraft, setEditDraft] = useState({ title:'', caption:'', memory_date:'' });
  const [replacementFile, setReplacementFile] = useState(null);
  const audioRef = useRef(null);

  useEffect(() => {
    let alive = true;
    async function load() {
      if (hasSupabase) {
        const [{ data: rows }, { data: cfg }, { data: auth }] = await Promise.all([
          supabase.from('memories').select('*').order('sort_order').order('created_at'),
          supabase.from('our_memory_settings').select('*').eq('id',1).maybeSingle(),
          supabase.auth.getSession()
        ]);
        if (!alive) return;
        if (rows?.length) setMemories(rows);
        if (cfg) setSettings(cfg);
        setSession(auth?.session ?? null);
      }
      if (alive) setLoading(false);
    }
    load();
    const sub = hasSupabase ? supabase.auth.onAuthStateChange((_e,s) => setSession(s)) : null;
    return () => { alive = false; sub?.data?.subscription?.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      if (!musicOn) audioRef.current.pause();
      else if (started && settings.music_url) audioRef.current.play().catch(() => {});
    }
  }, [musicOn, volume, started, settings.music_url]);

  const progress = memories.length ? Math.max(0, Math.min(100, ((index + 1) / memories.length) * 100)) : 0;
  const current = memories[index];
  const typeText = useMemo(() => started && index < 0 ? 'ทุกความทรงจำของเรา กำลังรอให้เธอเปิดดู...' : '', [started,index]);

  async function signIn(e) {
    e.preventDefault();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) alert(error.message);
  }
  async function signOut() { await supabase.auth.signOut(); }
  async function addMemory(e) {
    e.preventDefault();
    if (!file || !hasSupabase) return alert('กรุณาตั้งค่า Supabase และเลือกรูปภาพก่อน');
    setSaving(true);
    const ext = file.name.split('.').pop();
    const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error: uploadError } = await supabase.storage.from('memories').upload(path,file);
    if (uploadError) { alert(uploadError.message); setSaving(false); return; }
    const { data: publicData } = supabase.storage.from('memories').getPublicUrl(path);
    const { data, error } = await supabase.from('memories').insert({
      ...draft, image_url:publicData.publicUrl, sort_order:memories.length
    }).select().single();
    if (error) alert(error.message);
    else { setMemories(m => [...m,data]); setDraft({title:'',caption:'',memory_date:''}); setFile(null); e.target.reset(); }
    setSaving(false);
  }
  function getStoragePath(imageUrl) {
    if (!imageUrl) return null;
    try {
      const url = new URL(imageUrl);
      const marker = '/storage/v1/object/public/memories/';
      const position = url.pathname.indexOf(marker);
      if (position === -1) return null;
      return decodeURIComponent(url.pathname.slice(position + marker.length));
    } catch {
      return null;
    }
  }

  function openEditMemory(memory) {
    setEditingMemory(memory);
    setEditDraft({
      title: memory.title || '',
      caption: memory.caption || '',
      memory_date: memory.memory_date || ''
    });
    setReplacementFile(null);
  }

  async function saveMemoryEdit(e) {
    e.preventDefault();
    if (!editingMemory || !hasSupabase) return;
    setSaving(true);
    let nextImageUrl = editingMemory.image_url;
    let uploadedPath = null;

    try {
      if (replacementFile) {
        const ext = replacementFile.name.split('.').pop()?.toLowerCase() || 'jpg';
        uploadedPath = `replacements/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
        const { error: uploadError } = await supabase.storage.from('memories').upload(uploadedPath, replacementFile);
        if (uploadError) throw uploadError;
        nextImageUrl = supabase.storage.from('memories').getPublicUrl(uploadedPath).data.publicUrl;
      }

      const { data, error } = await supabase
        .from('memories')
        .update({ ...editDraft, image_url: nextImageUrl })
        .eq('id', editingMemory.id)
        .select()
        .single();

      if (error) {
        if (uploadedPath) await supabase.storage.from('memories').remove([uploadedPath]);
        throw error;
      }

      setMemories(list => list.map(item => item.id === data.id ? data : item));
      if (replacementFile) {
        const oldPath = getStoragePath(editingMemory.image_url);
        if (oldPath) {
          const { error: cleanupError } = await supabase.storage.from('memories').remove([oldPath]);
          if (cleanupError) alert(`บันทึกภาพใหม่แล้ว แต่ลบไฟล์ภาพเก่าไม่สำเร็จ: ${cleanupError.message}`);
        }
      }
      setEditingMemory(null);
      setReplacementFile(null);
      alert('บันทึกการแก้ไขความทรงจำแล้ว');
    } catch (error) {
      alert(`บันทึกไม่สำเร็จ: ${error.message || error}`);
    } finally {
      setSaving(false);
    }
  }

  async function deleteMemory(m) {
    if (!window.confirm(`ยืนยันลบความทรงจำ “${m.title || 'ไม่มีชื่อ'}” ใช่ไหม?\n\nระบบจะลบทั้งข้อมูลและไฟล์รูปใน Storage`)) return;
    setSaving(true);
    try {
      // Remove the database row first. If it fails, keep the image file intact.
      const { error: rowError } = await supabase.from('memories').delete().eq('id', m.id);
      if (rowError) throw rowError;
      setMemories(list => list.filter(x => x.id !== m.id));

      const storagePath = getStoragePath(m.image_url);
      if (storagePath) {
        const { error: storageError } = await supabase.storage.from('memories').remove([storagePath]);
        if (storageError) {
          alert(`ลบรายการออกจาก Database แล้ว แต่ลบไฟล์ใน Storage ไม่สำเร็จ: ${storageError.message}\nไฟล์ค้าง: ${storagePath}`);
          return;
        }
      }
      alert('ลบความทรงจำและไฟล์รูปภาพเรียบร้อยแล้ว');
    } catch (error) {
      alert(`ลบไม่สำเร็จ: ${error.message || error}`);
    } finally {
      setSaving(false);
    }
  }

  async function moveMemory(memory, direction) {
    const ordered = [...memories].filter(item => !String(item.id).startsWith('demo-'))
      .sort((a,b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    const position = ordered.findIndex(item => item.id === memory.id);
    const targetPosition = position + direction;
    if (position < 0 || targetPosition < 0 || targetPosition >= ordered.length) return;
    const first = ordered[position];
    const second = ordered[targetPosition];
    setSaving(true);
    try {
      const firstOrder = first.sort_order ?? position;
      const secondOrder = second.sort_order ?? targetPosition;
      const [{ error: firstError }, { error: secondError }] = await Promise.all([
        supabase.from('memories').update({ sort_order: secondOrder }).eq('id', first.id),
        supabase.from('memories').update({ sort_order: firstOrder }).eq('id', second.id)
      ]);
      if (firstError || secondError) throw firstError || secondError;
      setMemories(list => {
        const next = [...list];
        const a = next.findIndex(item => item.id === first.id);
        const b = next.findIndex(item => item.id === second.id);
        [next[a], next[b]] = [next[b], next[a]];
        return next;
      });
    } catch (error) {
      alert(`เปลี่ยนลำดับไม่สำเร็จ: ${error.message || error}`);
    } finally {
      setSaving(false);
    }
  }

  async function saveSettings(e) {
    e.preventDefault();
    const { error } = await supabase.from('our_memory_settings').upsert({id:1,...settings});
    if (error) alert(error.message); else alert('บันทึกการตั้งค่าแล้ว');
  }
  function begin() { setStarted(true); setIndex(-1); if (settings.music_url && musicOn) setTimeout(() => audioRef.current?.play().catch(()=>{}), 50); }
  function next() {
    if (index + 1 < memories.length) setIndex(i => i + 1);
    else setProposal(true);
  }
  function previous() { if (proposal) setProposal(false); else setIndex(i => Math.max(-1,i-1)); }
  function finishMemories() { setIndex(memories.length); setProposal(true); }

  return <div className="app-shell">
    <div className="stars" aria-hidden="true">{Array.from({length:34},(_,i)=><i key={i} style={{left:`${(i*37)%100}%`,top:`${(i*61)%100}%`,animationDelay:`${(i%8)*.7}s`}} />)}</div>
    <div className="petals" aria-hidden="true">✦　♡　✧　✿　♡　✧　✦</div>
    <audio ref={audioRef} src={settings.music_url || undefined} loop />
    <header className="topbar">
      <div className="brand"><span className="brand-icon"><Heart size={16} fill="currentColor"/></span> OUR MEMORY</div>
      <div className="top-actions">
        <button className="icon-btn" title={musicOn?'ปิดเพลง':'เปิดเพลง'} onClick={()=>setMusicOn(v=>!v)}>{musicOn?<Volume2/>:<VolumeX/>}</button>
        <input className="volume" aria-label="ระดับเสียง" type="range" min="0" max="1" step=".05" value={volume} onChange={e=>setVolume(Number(e.target.value))}/>
        <button className="icon-btn" title="จัดการเว็บไซต์" onClick={()=>{setAdminOpen(v=>!v);history.pushState({},'',adminOpen?'/':'/admin')}}><Settings/></button>
      </div>
    </header>

    {adminOpen ? <main className="admin-wrap">
      <div className="admin-heading"><div><span className="eyebrow">CONTROL ROOM</span><h1>จัดการความทรงจำ</h1><p>เพิ่มรูปภาพ เพลง และข้อความในฉากสุดท้าย</p></div><button className="ghost-btn" onClick={()=>{setAdminOpen(false);history.pushState({},'','/')}}><ArrowLeft size={16}/> กลับหน้าเว็บไซต์</button></div>
      {!hasSupabase ? <div className="notice"><LockKeyhole size={18}/> ยังไม่ได้เชื่อม Supabase — ตั้งค่าไฟล์ <code>.env</code> และรัน SQL ใน <code>supabase/schema.sql</code> ก่อนใช้งานหน้า Admin</div> : !session ? <form className="panel login-panel" onSubmit={signIn}><h2>เข้าสู่ระบบผู้ดูแล</h2><label>อีเมล<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>รหัสผ่าน<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button className="primary-btn">เข้าสู่ระบบ</button><small>สร้างบัญชีผู้ดูแลได้ที่ Supabase → Authentication → Users</small></form> : <div className="admin-grid">
        <section className="panel"><div className="panel-title"><ImagePlus/><h2>เพิ่มความทรงจำ</h2></div><form onSubmit={addMemory} className="stack-form">
          <label>ชื่อความทรงจำ<input value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})} placeholder="เช่น วันแรกที่เราไปเที่ยวด้วยกัน"/></label>
          <label>ข้อความใต้ภาพ<textarea value={draft.caption} onChange={e=>setDraft({...draft,caption:e.target.value})} placeholder="เขียนความรู้สึกหรือเรื่องราวในวันนั้น"/></label>
          <label>วันที่<input type="date" value={draft.memory_date} onChange={e=>setDraft({...draft,memory_date:e.target.value})}/></label>
          <label className="file-label">เลือกรูปภาพ<input type="file" accept="image/*" onChange={e=>setFile(e.target.files?.[0] || null)} required/></label>
          <button className="primary-btn" disabled={saving}>{saving?'กำลังบันทึก...':'เพิ่มความทรงจำ'}</button>
        </form></section>
        <section className="panel"><div className="panel-title"><Music2/><h2>เพลงและข้อความสุดท้าย</h2></div><form onSubmit={saveSettings} className="stack-form">
          <label>ลิงก์เพลง (URL ที่เปิดไฟล์เสียงได้)<input value={settings.music_url||''} onChange={e=>setSettings({...settings,music_url:e.target.value})} placeholder="https://.../song.mp3"/></label>
          <label>คำถามขอเป็นแฟน<input value={settings.proposal_title||''} onChange={e=>setSettings({...settings,proposal_title:e.target.value})}/></label>
          <label>ข้อความก่อนถาม<textarea value={settings.proposal_message||''} onChange={e=>setSettings({...settings,proposal_message:e.target.value})}/></label>
          <button className="primary-btn">บันทึกการตั้งค่า</button>
        </form></section>
        <section className="panel memories-admin">
          <div className="panel-title"><Heart/><h2>รูปภาพทั้งหมด ({memories.filter(m => !String(m.id).startsWith('demo-')).length})</h2></div>
          <p className="admin-hint">จัดเรียง แก้ไขคำบรรยาย เปลี่ยนรูป หรือลบความทรงจำได้จากรายการนี้</p>
          {[...memories].filter(m => !String(m.id).startsWith('demo-')).sort((a,b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map((m, i, arr)=>(
            <div className="admin-memory" key={m.id}>
              <img src={m.image_url} alt={m.title || 'ความทรงจำ'}/>
              <div className="admin-memory-copy"><b>{m.title || 'ไม่มีชื่อ'}</b><small>{m.caption || 'ไม่มีคำบรรยาย'}</small>{m.memory_date && <small>{m.memory_date}</small>}</div>
              <div className="memory-admin-actions">
                <button className="mini-action" title="เลื่อนขึ้น" disabled={saving || i===0} onClick={()=>moveMemory(m,-1)}><ArrowUp size={15}/></button>
                <button className="mini-action" title="เลื่อนลง" disabled={saving || i===arr.length-1} onClick={()=>moveMemory(m,1)}><ArrowDown size={15}/></button>
                <button className="mini-action" title="แก้ไข / เปลี่ยนรูป" disabled={saving} onClick={()=>openEditMemory(m)}><Pencil size={15}/></button>
                <button className="delete-btn" title="ลบความทรงจำ" disabled={saving} onClick={()=>deleteMemory(m)}><Trash2 size={15}/></button>
              </div>
            </div>
          ))}
          {memories.filter(m => !String(m.id).startsWith('demo-')).length===0 && <p className="admin-empty">ยังไม่มีรูปภาพที่บันทึกในฐานข้อมูล</p>}
        </section>
        {editingMemory && <div className="edit-overlay" role="dialog" aria-modal="true" aria-label="แก้ไขความทรงจำ">
          <form className="edit-dialog" onSubmit={saveMemoryEdit}>
            <div className="edit-dialog-heading"><div><span className="eyebrow">EDIT MEMORY</span><h2>แก้ไขความทรงจำ</h2></div><button type="button" className="icon-btn" onClick={()=>setEditingMemory(null)} aria-label="ปิด"><X size={18}/></button></div>
            <img className="edit-preview" src={editingMemory.image_url} alt="ตัวอย่างรูปภาพ"/>
            <label>ชื่อความทรงจำ<input value={editDraft.title} onChange={e=>setEditDraft({...editDraft,title:e.target.value})}/></label>
            <label>คำบรรยาย<textarea value={editDraft.caption} onChange={e=>setEditDraft({...editDraft,caption:e.target.value})} rows={3}/></label>
            <label>วันที่<input type="date" value={editDraft.memory_date || ''} onChange={e=>setEditDraft({...editDraft,memory_date:e.target.value})}/></label>
            <label className="file-label">เปลี่ยนรูปภาพ (ไม่เลือก = ใช้รูปเดิม)<input type="file" accept="image/*" onChange={e=>setReplacementFile(e.target.files?.[0] || null)}/></label>
            <div className="edit-actions"><button type="button" className="ghost-btn" onClick={()=>setEditingMemory(null)}>ยกเลิก</button><button className="primary-btn" disabled={saving}>{saving?'กำลังบันทึก...':'บันทึกการแก้ไข'}</button></div>
          </form>
        </div>}
        <div className="admin-footer"><button className="ghost-btn" onClick={signOut}>ออกจากระบบ</button></div>
      </div>}
    </main> : <main className="journey">
      {!started ? <section className="welcome scene-in">
        <div className="moon"></div><div className="welcome-kicker"><Sparkles size={15}/> A LITTLE JOURNEY FOR YOU <Sparkles size={15}/></div>
        <h1>Our <em>Memory</em></h1><p className="subtitle">A Journey to Us</p>
        <div className="boat-scene"><div className="glow-water"></div><div className="moon-reflection"></div><div className="boat-couple"><span className="couple-boy">🧑🏻‍🦱</span><span className="couple-girl">👩🏻‍🦰</span><span className="boat-hull">🛶</span></div><div className="boat-hearts">♡　✧　♡　✧　♡</div><span className="lantern lantern-one">🏮</span><span className="lantern lantern-two">✨</span></div>
        <p className="welcome-copy">มีเรื่องราวมากมายที่เค้าอยากย้อนกลับไปดูอีกครั้ง<br/>พร้อมจะออกเดินทางไปกับเค้าไหม?</p>
        <button className="primary-btn start-btn" onClick={begin}><Anchor size={18}/> เริ่มออกเดินทาง <Heart size={16} fill="currentColor"/></button>
        <span className="tiny-note">MADE WITH LOVE, JUST FOR YOU</span>
      </section> : proposal ? <section className="proposal scene-in">
        <div className="proposal-halo"></div><div className="final-fireflies">✧　·　♡　·　✦　·　♡　·　✧</div><div className="big-heart">💗</div>
        <div className="eyebrow">OUR NEXT CHAPTER</div><h1>{settings.proposal_title || 'เป็นแฟนกับเค้าได้ไหม?'}</h1>
        <p className="proposal-message">{settings.proposal_message}</p>
        <div className="proposal-deco">🌷　✨　🌷　✨　🌷</div>
        {!answer ? <div className="answer-buttons"><button className="primary-btn yes-btn" onClick={()=>setAnswer('yes')}>ตกลง 💖</button><button className="soft-btn" onClick={()=>setAnswer('think')}>ขอคิดดูก่อนนะ 🥺</button></div> : answer==='yes' ? <div className="answer-result scene-in"><h2>เย้!!! 💞</h2><p>ขอบคุณที่เข้ามาเป็นความทรงจำที่แสนพิเศษของเค้านะ</p><div className="confetti">♡ ✨ 💗 ✨ ♡</div></div> : <div className="answer-result"><h2>ไม่เป็นไรเลยนะ 🤍</h2><p>ค่อย ๆ ใช้เวลาได้เสมอ เค้าอยากให้เธอสบายใจที่สุด</p></div>}
        <button className="text-btn" onClick={previous}><ArrowLeft size={15}/> ย้อนกลับไปดูความทรงจำ</button>
      </section> : index < 0 ? <section className="intro-memory scene-in">
        <div className="journey-progress"><span>OUR JOURNEY</span><b>0 / {memories.length}</b></div><div className="route-line"><div className="route-dot"/><div className="route-boat">🛶</div></div>
        <div className="journey-boat-scene"><span className="journey-moon">🌙</span><span className="journey-stars">✦　·　✧　·　✦</span><div className="journey-couple">🧑🏻‍🦱　👩🏻‍🦰</div><div className="journey-boat">🛶</div><div className="journey-water"></div></div><span className="eyebrow">THE SEA OF MEMORIES</span><h1>เรื่องราวของเรา<br/><em>เริ่มต้นตรงนี้</em></h1><p>{typeText}</p>
        <button className="primary-btn" onClick={next}>ไปดูความทรงจำแรก <ArrowRight size={17}/></button>
      </section> : <section className="memory-view scene-in" key={current?.id || index}>
        <div className="journey-progress"><span>OUR JOURNEY</span><b>{Math.min(index+1,memories.length)} / {memories.length}</b></div>
        <div className="progress-track"><div style={{width:`${progress}%`}}/></div><div className="progress-caption"><span>MEMORY VOYAGE</span><span>{Math.round(progress)}% COMPLETE</span></div>
        <div className="route-line"><div className="route-dot"/><div className="route-boat" style={{left:`${progress}%`}}>🛶</div></div>
        {current ? <><div className="memory-card"><div className="scrapbook-wrap"><div className="scrapbook-tape"></div><div className="photo-frame"><img src={current.image_url} alt={current.title}/><div className="photo-shine"/></div><span className="scrapbook-sticker sticker-heart">♡</span><span className="scrapbook-sticker sticker-star">✦</span></div><div className="photo-meta">{current.memory_date && <span>{new Date(current.memory_date+'T00:00:00').toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric'})}</span>}<h2>{current.title || 'ความทรงจำของเรา'}</h2><p>{current.caption}</p></div><div className="floating-heart">♡</div></div>
        <div className="memory-controls"><button className="ghost-btn" onClick={previous}><ArrowLeft size={16}/> ย้อนกลับ</button><button className="primary-btn" onClick={next}>{index+1===memories.length?'ไปยังเกาะสุดท้าย':'ความทรงจำถัดไป'} <ArrowRight size={16}/></button></div></> : <div className="empty-memories"><p>ยังไม่มีรูปภาพความทรงจำ</p><button className="primary-btn" onClick={finishMemories}>เดินทางต่อ <Heart size={16}/></button></div>}
      </section>}
    </main>}
    <footer className="footer">WITH LOVE <Heart size={11} fill="currentColor"/> OUR LITTLE UNIVERSE</footer>
  </div>;
}
export default App;