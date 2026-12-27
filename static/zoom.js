// Le facteur visuel ne modifie ni les données ni les points typographiques des exports.
export const bornerZoom=z=>Math.max(45,Math.min(150,Math.round(z)))
export function ecouterZoom(zone,appliquer,lire){
  const distance=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)
  let depart=0,initial=100,safari=false
  const options={passive:false}
  zone.addEventListener('touchstart',e=>{
    if(e.touches.length!==2)return
    initial=lire();depart=distance(e.touches)
    if(e.cancelable)e.preventDefault()
  },options)
  zone.addEventListener('touchmove',e=>{
    if(!depart||e.touches.length!==2)return
    if(e.cancelable)e.preventDefault()
    appliquer(initial*distance(e.touches)/depart,(e.touches[0].clientY+e.touches[1].clientY)/2)
  },options)
  for(const type of ['touchend','touchcancel'])zone.addEventListener(type,()=>{depart=0})
  zone.addEventListener('gesturestart',e=>{
    e.preventDefault();safari=true;if(!depart)initial=lire()
  },options)
  zone.addEventListener('gesturechange',e=>{
    e.preventDefault();if(!depart&&e.scale)appliquer(initial*e.scale,e.clientY)
  },options)
  zone.addEventListener('gestureend',()=>{safari=false})
  zone.addEventListener('wheel',e=>{
    if(!e.ctrlKey)return
    if(e.cancelable)e.preventDefault()
    if(!safari&&!depart)appliquer(lire()*Math.exp(-e.deltaY*.008),e.clientY)
  },options)
}
