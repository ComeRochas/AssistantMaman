// Ne conserver une correction que pour le même extrait de la même source.
export const empreinte=rows=>JSON.stringify(rows.map(r=>[r.source,r.text]))
export function fusion(state,rows,force=false){
  const key=r=>JSON.stringify([r.source,r.parentQuote||r.quote])
  const index=new Map()
  for(const old of state.rows){
    if(old.source===5||force&&!old.touched)continue
    const k=key(old)
    if(!index.has(k))index.set(k,[])
    const queue=index.get(k)
    const paquet=queue.at(-1)
    if(old.splitKey&&paquet&&paquet[0].splitKey===old.splitKey)paquet.push(old)
    else queue.push([old])
  }
  const next=[]
  for(const r of rows){
    const same=index.get(key(r))?.shift()
    if(same?.[0]?.splitKey&&(!r.issue||r.issue===same[0].parentIssue)){
      next.push(...same)
    }else if(same&&(same[0].issue===r.issue||(!r.issue&&same[0].touched))){
      const old=same[0]
      next.push({...r,section:old.section,text:old.text,touched:old.touched,id:old.id})
    }else next.push({...r,id:'r'+(++state.seq)})
  }
  return [...next,...state.rows.filter(f=>f.source===5)]
}
export function scission(state,r,position){
  const textes=[r.text.slice(0,position).trim(),r.text.slice(position).trim()]
  if(textes.some(t=>!t))throw Error('Sélectionnez une séparation entre deux mots.')
  return textes.map(t=>({...r,id:'r'+(++state.seq),text:t,parentQuote:r.parentQuote||r.quote,
    parentIssue:r.parentIssue??r.issue,splitKey:r.splitKey||r.id,quote:t,section:'revoir',
    issue:'Extrait scindé',touched:true}))
}

// Permettre une correction de frontière uniquement entre deux citations voisines non réécrites.
export function citationsVoisines(state,r){
  const i=state.rows.indexOf(r),b=state.rows[i+1]
  if(i<0||!b||state.sortMode!=='ia'||r.source>=5||r.source!==b.source||
    [r,b].some(x=>x.text!==x.quote||x.section==='ignore'||x.splitKey||!x.quote))return null
  const raw=state.blocks[r.source]
  let start=0
  for(const x of state.rows.slice(0,i)){
    if(x.source!==r.source)continue
    const pos=raw.indexOf(x.quote,start)
    if(pos<0)return null
    start=pos+x.quote.length
  }
  const a=raw.indexOf(r.quote,start)
  if(a<0)return null
  const fin=a+r.quote.length,c=raw.indexOf(b.quote,fin)
  if(c<fin||/[^•\s]/u.test(raw.slice(fin,c)))return null
  return {text:raw.slice(a,c+b.quote.length),next:b}
}
export function corrigerLimite(state,r,position=null){
  const pair=citationsVoisines(state,r)
  if(!pair)throw Error('Les extraits ne sont plus voisins.')
  const base={source:r.source,unit:r.unit,section:'revoir',issue:'Découpage corrigé',touched:true}
  const parties=position===null?[pair.text]:[pair.text.slice(0,position).replace(/[•\s]+$/u,''),pair.text.slice(position).replace(/^[•\s]+/u,'')]
  if(parties.some(x=>!x)||position!==null&&!/[•\s]/u.test(pair.text.slice(position-1,position+1)))throw Error('Placez le curseur entre deux mots.')
  const voisins=[r,pair.next]
  const rows=parties.map((text,i)=>({...base,quote:text,text,id:'r'+(++state.seq),
    suggested:parties.length===1&&r.suggested!==pair.next.suggested?'revoir':voisins[i].suggested}))
  state.rows.splice(state.rows.indexOf(r),2,...rows)
  return rows
}
