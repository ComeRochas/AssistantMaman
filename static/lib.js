const paths={
  history:'M3 11a9 9 0 1 1 2.4 7.1M3 5v6h6m3-4v5l3 2',
  add:'M12 5v14M5 12h14', close:'M6 6l12 12M6 18L18 6', next:'M4 12h16m-6-6 6 6-6 6',
  back:'M20 12H4m6-6-6 6 6 6', check:'M4 12l5 5L20 6',
  mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 10v2a7 7 0 1 0 14 0v-2M12 19v3M9 22h6',
  user:'M8 7a4 4 0 1 1 8 0 4 4 0 1 1-8 0M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
  pen:'M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4M13 21h8',
  folder:'M3 19V5q0-1 1-1h5l3 3h8v4M3 20h16l3-9H6z',
  save:'M5 3h11l5 5v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5q0-2 2-2M8 3v6h7V3M7 21v-8h10v8',
  doc:'M6 2h8l5 5v15H5V2h1M14 2v6h5M9 13h6M9 17h6',
  up:'M12 16V3m-5 5 5-5 5 5M4 16v4h16v-4', down:'M12 3v13m-5-5 5 5 5-5M4 16v4h16v-4',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2',
  info:'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0M12 11v5M12 7v.5',
  sliders:'M3 7h5m5 0h8M3 17h10m5 0h3M8 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M13 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
  wand:'M4 21l-1-1 12-12 2 2L5 22zM12 11l2 2M7 3v6M4 6h6M19 2v4M17 4h4M18 14v6M15 17h6',
  refresh:'M20 10a8 8 0 1 0-1 7M20 5v5h-5',
  trash:'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7',
  undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
  warn:'M12 3 1 21h22zM12 10v4m0 3v.2',
  split:'M3 4l16 16M3 20l6-6m5-5 6-6m-5 0h5v5m-5 12h5v-5',
  print:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v8H6z',
  eye:'M2 12Q12-4 22 12 12 28 2 12zM9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
  list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
  stop:'M5 5h14v14H5Z'
}
export function ic(name){return '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>'}
export const h=v=>String(v??'').replace(/[<>&"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const $=s=>document.querySelector(s)
export const all=s=>[...document.querySelectorAll(s)]
export function btn(act,txt,icon='',cls='soft',data='',extra=''){
  return '<button type="button" class="'+cls+'" data-act="'+act+'" data-id="'+h(data)+'" '+extra+'>'+
    (icon&&!['next','back'].includes(icon)?ic(icon):'')+(txt?'<span>'+h(txt)+'</span>':'')+'</button>'
}
export function saveBlob(blob,name){
  const a=document.createElement('a'), url=URL.createObjectURL(blob)
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
}
const encoder=new TextEncoder()
async function cle(pass,salt){
  const k=await crypto.subtle.importKey('raw',encoder.encode(pass),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},k,
     {name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
export async function chiffrer(data,pass){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},await cle(pass,salt),encoder.encode(JSON.stringify(data)))
  return new Blob(['PLUME1',salt,iv,bytes],{type:'application/octet-stream'})
}
export async function ouvrir(buf,pass){
  try{
    const b=new Uint8Array(buf), decoder=new TextDecoder()
    if(decoder.decode(b.slice(0,6))!=='PLUME1')throw Error()
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(22,34)},await cle(pass,b.slice(6,22)),b.slice(34))
    return JSON.parse(decoder.decode(bytes))
  }catch{throw Error('Mot de passe incorrect ou fichier illisible. Le dossier actuel est conservé.')}
}
