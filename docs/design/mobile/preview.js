// Local preview shim for the DC format: holes, sc-if, sc-for, events, refs.
class DCLogic{constructor(p){this.props=p||{};this.state={}}setState(s,cb){const v=typeof s==='function'?s(this.state):s;this.state={...this.state,...v};this.__r();cb&&cb()}forceUpdate(){this.__r()}}
window.DCLogic=DCLogic;
addEventListener('DOMContentLoaded',()=>{
 const x=document.querySelector('x-dc'),h=x.querySelector('helmet');if(h){document.head.append(...h.childNodes);h.remove()}
 const tpl=x.cloneNode(true),src=document.querySelector('[data-dc-script]').textContent;
 const K=new Function('DCLogic',src+';return Component')(DCLogic),c=new K({});window.__c=c;
 const get=(p,s)=>{p=p.trim();if(p==='true')return true;if(p==='false')return false;let v=s;for(const k of p.split('.')){if(v==null){window.__miss=(window.__miss||[]).concat(p);return}v=v[k]}if(v===undefined)(window.__miss=window.__miss||[]).push(p);return v};
 const one=/^\{\{([^}]+)\}\}$/;
 const ren=(n,s,out)=>{if(n.nodeType===3){const t=n.nodeValue.replace(/\{\{([^}]+)\}\}/g,(_,p)=>get(p,s)??'');out.push(document.createTextNode(t));return}if(n.nodeType!==1)return;
  const t=n.localName;if(t==='sc-if'){if(get(n.getAttribute('value').slice(2,-2),s))n.childNodes.forEach(k=>ren(k,s,out));return}
  if(t==='sc-for'){(get(n.getAttribute('list').slice(2,-2),s)||[]).forEach((it,i)=>n.childNodes.forEach(k=>ren(k,{...s,[n.getAttribute('as')]:it,$index:i},out)));return}
  const e=document.createElementNS(n.namespaceURI,n.tagName.toLowerCase()===n.localName?n.localName:n.tagName);e.__on={};
  for(const a of n.attributes){const m=a.value.match(one);if(a.name.startsWith('on')&&m){e.__on[a.name.slice(2)]=get(m[1],s);continue}if(a.name==='ref'&&m){e.__ref=get(m[1],s);continue}
   const v=m?get(m[1],s):a.value.replace(/\{\{([^}]+)\}\}/g,(_,p)=>get(p,s)??'');if(v===false||v==null)continue;e.setAttribute(a.name,v===true?'':v)}
  const k=[];n.childNodes.forEach(q=>ren(q,s,k));e.append(...k);if(e.localName==='textarea')e.textContent=e.getAttribute('value')||'';out.push(e)};
 const sync=(o,nw)=>{const a=[...o.childNodes],b=[...nw];for(let i=0;i<Math.max(a.length,b.length);i++){const p=a[i],q=b[i];if(!q){p.remove();continue}if(!p){o.append(q);live(q);continue}
  if(p.nodeType!==q.nodeType||p.nodeName!==q.nodeName){p.replaceWith(q);live(q);continue}if(p.nodeType===3){if(p.nodeValue!==q.nodeValue)p.nodeValue=q.nodeValue;continue}
  for(const t of [...p.attributes])if(!q.hasAttribute(t.name))p.removeAttribute(t.name);for(const t of q.attributes)if(p.getAttribute(t.name)!==t.value){p.setAttribute(t.name,t.value)}if(p.localName==='input'||p.localName==='textarea')p.value=q.getAttribute('value')??p.value;p.__on=q.__on;sync(p,[...q.childNodes])}};
 const live=e=>{if(e.nodeType!==1)return;for(const ev of ['click','input','change','pointerdown','pointermove','pointerup'])e.addEventListener(ev,z=>{const f=e.__on&&(e.__on[ev]||(ev==='input'&&e.__on.change));f&&f({currentTarget:e,target:z.target,clientX:z.clientX,clientY:z.clientY,preventDefault(){z.preventDefault()}})});if(e.__ref)typeof e.__ref==='function'?e.__ref(e):e.__ref.current=e;e.childNodes.forEach(live)};
 c.__r=()=>{const o=[];tpl.childNodes.forEach(k=>ren(k,c.renderVals(),o));sync(x,o)};x.innerHTML='';c.__r();c.componentDidMount&&c.componentDidMount();
});
