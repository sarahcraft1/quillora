'use client';
import { useEffect, useRef, useState } from 'react';
import { Work, parseWork, STORAGE_KEY, MAX_BACKUP_BYTES } from '../lib/work';
function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  try { const link = document.createElement('a'); link.href = url; link.download = name; link.click(); }
  finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
export function exportWork(work: Work, name = 'quillora-backup.json') {
  download(JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), ...work }, null, 2), name);
}
export default function Backup({cloud=false,storageKey=STORAGE_KEY,work,ready,blocked,recoveryActive,onImport}:{cloud?:boolean;storageKey?:string;work:Work;ready:boolean;blocked:boolean;recoveryActive:boolean;onImport:(work:Work)=>Promise<boolean>}) {
  const [pending,setPending]=useState<Work|null>(null),[message,setMessage]=useState('');
  const failedImport=useRef<Work|null>(null);const importSequence=useRef(0);
  useEffect(()=>{if(!failedImport.current||recoveryActive)return;if(work!==failedImport.current){setPending(null);setMessage('Import saved after retry. Existing work was preserved.');}else setMessage('Attempted import discarded. The backup preview remains available to merge again.');failedImport.current=null;},[work,recoveryActive]);
  const [earlier,setEarlier]=useState(false);
  useEffect(()=>{try{setEarlier(storageKey==='quillora-work:local'&&!!localStorage.getItem(STORAGE_KEY));}catch{/* Recovery remains available through the loaded-work export. */}},[storageKey]);
  return <section className="backup" id="research-backup" aria-label="Browser storage and backup">
    <div className="backup-heading"><div><div className="eyebrow">KEEP A COPY, KEEP YOUR MOMENTUM</div><h2>Protect your research.</h2><p>Back up to a file. Restore from a file. Your existing research stays here.</p></div></div>{earlier&&<p className="muted">Earlier browser work is unassigned and has not been linked to this user. Only export it if it belongs to you. <button className="text-button" onClick={()=>{try{download(localStorage.getItem(STORAGE_KEY)||'','quillora-unassigned-work.json');setMessage('Earlier work download started. Review it before importing. The original remains unchanged.');}catch{setMessage('Earlier work could not be exported. Nothing was changed.');}}}>Export earlier browser work</button></p>}
    <p className="muted">{cloud?'Research saves to your account when online. Keep a private file backup as an additional recovery copy. Quick Notes and appearance preferences are not included.':'Saved only in this browser on this device. No cloud sync. Back up after each session and before clearing site data.'} Keep downloaded files private; they are unencrypted.</p>
    <details className="backup-details"><summary>About browser storage and backup files</summary><p className="muted">{cloud?'Confirmed research saves are stored in your account and a browser recovery copy. A failed or offline save is not confirmed until retried successfully. Conflicting changes require an explicit backup merge.':'Work is stored only in this browser, on this device and website address. It does not sync or have a server backup. Clearing site data, private browsing, or browser storage limits can remove it.'} Export after each research session. Downloaded backups are unencrypted; keep them privately. Signing out does not erase local copies. Export a backup regularly; exported files include your rubric text, research notes and manually confirmed checklist progress.</p></details>
    <div className="backup-actions"><button className="outline" disabled={!ready} onClick={()=>{try{exportWork(work);setMessage('Backup download started. This includes saved work only.');}catch{setMessage('Backup download failed. Allow downloads and try again before clearing any site data.');}}}>Back Up Research</button>
    <label className="outline restore-research">Restore Research<input aria-label="Restore Research" type="file" accept=".json,application/json" disabled={!ready||blocked} onChange={async e=>{
      const sequence=++importSequence.current;const input=e.currentTarget, file=input.files?.[0];setPending(null);if(!file)return;
      try {if(file.size>MAX_BACKUP_BYTES)throw Error('Choose a backup smaller than 10 MB. Nothing was imported.');const data=parseWork(JSON.parse(await file.text()));if(sequence!==importSequence.current)return;setPending(data);setMessage('Review the backup, then merge it. Existing work and checklist progress will be preserved.');}
      catch(err){if(sequence===importSequence.current)setMessage(err instanceof Error?err.message:'This backup could not be read. Nothing was imported.');}finally{if(sequence===importSequence.current)input.value='';}
    }}/></label>
    {blocked&&<button className="outline" onClick={()=>{try{download(localStorage.getItem(storageKey)||'','quillora-stored-data.json');setMessage('Stored data download started. Keep it before repairing browser storage.');}catch{setMessage('Stored data cannot be accessed. Back Up Research can still download the loaded work.');}}}>Export stored data for recovery</button>}</div>
    {pending&&<div className="notice" role="region" aria-label="Review research restore"><h3>Review before restoring</h3><p>Nothing changes until you confirm. {cloud?'This merges research into the signed-in account; it never replaces your existing work.':'This adds research to this browser; it never replaces your existing work.'}</p><p>Backup contains {pending.assignments.length} assignments and {pending.saved.length} saved sources. Duplicate sources are kept once. Conflicting assignments or checklist progress become separate imported copies.</p>
    <button className="outline" disabled={blocked} onClick={async()=>{if(await onImport(pending)){setPending(null);setMessage('Backup merged and saved. Existing work was preserved.');}else {failedImport.current=work;setMessage('Import was not saved. Existing work is unchanged. Use Export attempted changes or Retry save above; no import was marked complete.');}}}>Confirm restore</button> <button className="text-button" onClick={()=>{importSequence.current++;setPending(null);setMessage('Import preview closed. Previously saved work is unchanged.');}}>Cancel restore</button></div>}
    {message&&<p role="status" className="muted">{message}</p>}
  </section>;
}
