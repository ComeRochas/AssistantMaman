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
