// Lee un literal de JavaScript (objetos, arrays, strings con ' " o ` sin ${}, números, !0/!1, true/false/null) sin ejecutar código.
// Los archivos de datos de municipiosargentinos.net son del tipo `window.X={p:[...],g:[...]}`: los leemos como datos.
export function literal(src, desde = 0) {
  let i = desde;
  const err = m => { throw new Error(`literal: ${m} en ${i}: ${src.slice(i, i + 40)}`) };
  const ws = () => { while (i < src.length && /\s/.test(src[i])) i++ };
  function str() {
    const q = src[i++]; let s = '';
    while (i < src.length && src[i] !== q) {
      if (src[i] === '\\') {
        const c = src[++i];
        if (c === 'n') s += '\n'; else if (c === 't') s += '\t'; else if (c === 'r') s += '\r';
        else if (c === 'u') { s += String.fromCharCode(parseInt(src.slice(i + 1, i + 5), 16)); i += 4 }
        else if (c === 'x') { s += String.fromCharCode(parseInt(src.slice(i + 1, i + 3), 16)); i += 2 }
        else s += c;
        i++;
      } else s += src[i++];
    }
    if (src[i] !== q) err('string sin cerrar');
    if (q === '`' && s.includes('${')) err('template con expresiones');
    i++; return s;
  }
  function val() {
    ws(); const c = src[i];
    if (c === '{') {
      i++; const o = {};
      for (;;) {
        ws(); if (src[i] === '}') { i++; return o }
        let k;
        if (src[i] === '"' || src[i] === "'" || src[i] === '`') k = str();
        else { const m = /^[A-Za-z_$][\w$]*|^\d+/.exec(src.slice(i, i + 200)); if (!m) err('clave'); k = m[0]; i += k.length }
        ws(); if (src[i++] !== ':') err('falta :');
        o[k] = val(); ws();
        if (src[i] === ',') i++; else if (src[i] === '}') { i++; return o } else err('objeto');
      }
    }
    if (c === '[') {
      i++; const a = [];
      for (;;) {
        ws(); if (src[i] === ']') { i++; return a }
        a.push(val()); ws();
        if (src[i] === ',') i++; else if (src[i] === ']') { i++; return a } else err('array');
      }
    }
    if (c === '"' || c === "'" || c === '`') return str();
    if (src.startsWith('!0', i)) { i += 2; return true }
    if (src.startsWith('!1', i)) { i += 2; return false }
    for (const [w, v] of [['true', true], ['false', false], ['null', null], ['void 0', null]]) if (src.startsWith(w, i)) { i += w.length; return v }
    const m = /^-?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/i.exec(src.slice(i, i + 40));
    if (m) { i += m[0].length; return Number(m[0]) }
    err('valor');
  }
  const v = val();
  return { v, fin: i };
}

// Devuelve el valor asignado después de `marca` (por ejemplo 'MA_AUT=' o 'MA_FICHA["salta"]=').
export function asignado(src, marca) {
  const k = src.indexOf(marca);
  if (k < 0) throw new Error('no encontré ' + marca);
  return literal(src, k + marca.length).v;
}
