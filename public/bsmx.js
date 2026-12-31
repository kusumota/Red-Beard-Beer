// Leitor do formato .bsmx (XML simples): converte em objetos/listas JS.
const ENT={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',deg:'°',eacute:'é',egrave:'è',ecirc:'ê',euml:'ë',aacute:'á',agrave:'à',acirc:'â',atilde:'ã',auml:'ä',aring:'å',aelig:'æ',ccedil:'ç',iacute:'í',igrave:'ì',icirc:'î',iuml:'ï',ntilde:'ñ',oacute:'ó',ograve:'ò',ocirc:'ô',otilde:'õ',ouml:'ö',oslash:'ø',uacute:'ú',ugrave:'ù',ucirc:'û',uuml:'ü',szlig:'ß',rsquo:'’',lsquo:'‘',ldquo:'“',rdquo:'”',ndash:'–',mdash:'—',hellip:'…',reg:'®',trade:'™',copy:'©',frac12:'½',frac14:'¼',ordm:'º',ordf:'ª'};
export function decode(s){
  return s.replace(/&(#x?[0-9a-f]+|[a-z0-9]+);/gi,(m,e)=>{
    if(e[0]==='#'){const c=/^#x/i.test(e)?parseInt(e.slice(2),16):parseInt(e.slice(1),10);return c>0&&c<=0x10ffff?String.fromCodePoint(c):m}
    if(ENT[e])return ENT[e];
    const l=ENT[e.toLowerCase()];return l&&/^[A-Z]/.test(e)?l.toUpperCase():m;
  });
}
// Cada nó: {tag, text, kids:[]}
export function parse(xml){
  const root={tag:'#root',text:'',kids:[]},st=[root];
  const re=/<(\/?)([A-Za-z_][\w.\-]*)[^>]*?(\/?)>|([^<]+)|</g;let m;
  while((m=re.exec(xml))){
    const top=st[st.length-1];
    if(m[2]){
      if(m[1]){let i=st.length-1;while(i>0&&st[i].tag!==m[2])i--;if(i>0)st.length=i}
      else{const n={tag:m[2],text:'',kids:[]};top.kids.push(n);if(!m[3])st.push(n)}
    }else top.text+=m[4]||'';
  }
  return root;
}
export const kid=(n,t)=>n&&n.kids.find(k=>k.tag===t);
export const str=(n,t)=>{const k=kid(n,t);return k?decode(k.text).trim():''};
export const num=(n,t,d=0)=>{const v=parseFloat(str(n,t));return Number.isFinite(v)?v:d};
export const list=(n,t)=>{const c=kid(n,t),d=c&&kid(c,'Data');return d?d.kids:[]};
export function findAll(n,tag,out=[]){for(const k of n.kids){if(k.tag===tag)out.push(k);findAll(k,tag,out)}return out}
