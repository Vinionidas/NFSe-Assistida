const TOMADOR_PADRAO = ''; // sem tomador padrão: o último usado fica salvo por empresa
const $ = id => document.getElementById(id);
const store = {
  get: k => new Promise(r => chrome.storage.local.get(k, d => r(d[k]))),
  set: (k, v) => new Promise(r => chrome.storage.local.set({ [k]: v }, r))
};
const hoje = () => { const d = new Date(); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let tab = null, emp = null, job = null, confirmado = false;
let notas = [{ data: hoje(), valor: '', descricao: '' }];

const MESES = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
const p2 = n => String(n).padStart(2, '0');
// Aceita 25/nov, 25/11, 25/11/26, 25/11/2026 e número de série do Excel. Sem ano: ano atual
// (ou o anterior, se a data cair a mais de 60 dias no futuro).
function normData(s) {
  const orig = String(s == null ? '' : s).trim();
  let t = orig.toLowerCase().replace(/[.\-]/g, '/').replace(/\s+/g, '');
  if (/^\d{5}$/.test(t) && +t > 30000 && +t < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + (+t) * 86400000);
    return p2(d.getUTCDate()) + '/' + p2(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear();
  }
  const m = /^(\d{1,2})\/([a-zç]{3,}|\d{1,2})(?:\/(\d{2}|\d{4}))?$/.exec(t);
  if (!m) return orig;
  const dia = +m[1], mes = /^\d+$/.test(m[2]) ? +m[2] : MESES[m[2].slice(0, 3)];
  if (!mes) return orig;
  let ano;
  if (m[3]) ano = m[3].length === 2 ? 2000 + +m[3] : +m[3];
  else {
    const hoje = new Date(); ano = hoje.getFullYear();
    if (new Date(ano, mes - 1, dia) - hoje > 60 * 86400000) ano -= 1;
  }
  return p2(dia) + '/' + p2(mes) + '/' + ano;
}

function dataOk(s) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((s || '').trim());
  if (!m) return false;
  const d = new Date(+m[3], +m[2] - 1, +m[1]);
  return d.getFullYear() === +m[3] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[1];
}
function normValor(s) {
  s = String(s || '').replace(/[R$\s]/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  if (!isFinite(n) || n <= 0) return null;
  return n.toFixed(2).replace('.', ',');
}
// 100102 ou 10.01.02 -> 10.01.02
function normCodigo(s) {
  const d = String(s || '').replace(/\D/g, '');
  return d.length === 6 ? d.replace(/(\d{2})(\d{2})(\d{2})/, '$1.$2.$3') : String(s || '').trim();
}
function normTomador(s) {
  s = (s || '').trim();
  if (!s) return null; // tomador obrigatório (CNPJ/CPF ou NI)
  if (/^ni$/i.test(s)) return 'NI';
  const a = s.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  return (a.length === 11 || a.length === 14) ? a : null;
}
const brl = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// ponto ao lado de "Opções avançadas" quando algo difere do padrão (o perfil guarda isso por empresa)
function marcaAvancado() {
  const al = $('aliquota').value.trim();
  const diferente = $('complementar').value.trim() !== '' || $('retencao').value !== 'nao' || $('regime').value !== '1' || (al !== '' && al !== '6,00');
  $('avDot').hidden = !diferente;
}
function reset() { confirmado = false; $('iniciar').textContent = 'Conferir e iniciar'; $('resumo').textContent = ''; marcaAvancado(); }

function desenhaLinhas() {
  const box = $('linhas'); box.innerHTML = '';
  notas.forEach((n, i) => {
    const card = document.createElement('div'); card.className = 'nota';
    const topo = document.createElement('div'); topo.className = 'topo';
    const d = document.createElement('input'); d.placeholder = 'dd/mm/aaaa'; d.value = n.data;
    const v = document.createElement('input'); v.placeholder = 'valor, ex.: 1000,00'; v.value = n.valor;
    const dup = document.createElement('button'); dup.type = 'button'; dup.className = 'rm'; dup.textContent = '⧉'; dup.title = 'Duplicar nota';
    const x = document.createElement('button'); x.type = 'button'; x.className = 'rm'; x.textContent = '×'; x.title = 'Remover nota';
    const t = document.createElement('input'); t.placeholder = 'descrição própria (vazio = usa a padrão)'; t.value = n.descricao || '';
    d.oninput = () => { notas[i].data = d.value; reset(); };
    d.onblur = () => { const nd = normData(d.value); d.value = nd; notas[i].data = nd; };
    v.oninput = () => { notas[i].valor = v.value; reset(); };
    t.oninput = () => { notas[i].descricao = t.value; reset(); };
    dup.onclick = () => { notas.splice(i + 1, 0, { ...notas[i] }); desenhaLinhas(); reset(); };
    x.onclick = () => { notas.splice(i, 1); if (!notas.length) notas.push({ data: hoje(), valor: '', descricao: '' }); desenhaLinhas(); reset(); };
    topo.append(d, v, dup, x); card.append(topo);
    if (notas.length > 1) card.append(t); else notas[0].descricao = ''; // nota única usa só a descrição de cima
    box.appendChild(card);
  });
  $('tituloNotas').textContent = notas.length > 1 ? 'Notas' : 'Nota';
  $('dicaNotas').textContent = notas.length > 1 ? '(data, valor e descrição)' : '(data, valor)';
  $('lblDesc').textContent = notas.length > 1 ? 'Descrição padrão' : 'Descrição do serviço';
  $('dicaDesc').textContent = notas.length > 1 ? '(usada nas notas sem descrição própria)' : '';
}

function valida() {
  const erros = [];
  const tomador = normTomador($('tomador').value);
  if (tomador === null) erros.push('Tomador: informe CNPJ/CPF válido (11 ou 14 caracteres) ou NI.');
  const codigo = normCodigo($('codigo').value);
  $('codigo').value = codigo;
  if (!/^\d{2}\.\d{2}\.\d{2}$/.test(codigo)) erros.push('Código de tributação no formato 00.00.00 (ex.: 10.01.02).');
  const nbs = $('nbs').value.replace(/\D/g, '');
  if (nbs.length !== 9) erros.push('NBS deve ter 9 dígitos.');
  const descricao = $('descricao').value.trim();
  const fila = [];
  notas.forEach((n, i) => {
    const valor = normValor(n.valor), data = normData(n.data), propria = (n.descricao || '').trim();
    n.data = data;
    if (!dataOk(data)) erros.push('Nota ' + (i + 1) + ': data inválida (use dd/mm/aaaa).');
    if (!valor) erros.push('Nota ' + (i + 1) + ': valor inválido.');
    if (!propria && !descricao) erros.push('Nota ' + (i + 1) + ': sem descrição (preencha a própria ou a padrão).');
    if (propria.length > 2000) erros.push('Nota ' + (i + 1) + ': descrição passa de 2000 caracteres.');
    if (dataOk(data) && valor) fila.push({ data, valor, descricao: propria, status: 'pendente' });
  });
  return { erros, tomador, codigo, nbs, descricao, regime: $('regime').value, complementar: $('complementar').value.trim(), aliquota: $('aliquota').value.trim() || '6,00', retencao: $('retencao').value, fila };
}

async function iniciar() {
  const v = valida();
  $('erros').innerHTML = v.erros.map(e => '• ' + esc(e)).join('<br>');
  if (v.erros.length) return;
  if (!confirmado) {
    const total = v.fila.reduce((s, n) => s + Number(n.valor.replace(',', '.')), 0);
    const proprias = v.fila.filter(n => n.descricao).length;
    const quem = v.tomador === 'NI' ? 'tomador não informado' : 'tomador ' + v.tomador;
    $('resumo').textContent = v.fila.length + ' nota(s), ' + quem + ', total R$ ' + brl(total) + (proprias ? ' · ' + proprias + ' com descrição própria' : '');
    $('iniciar').textContent = 'Confirmar e iniciar';
    confirmado = true;
    return;
  }
  const cfg = { tomador: v.tomador, codigo: v.codigo, nbs: v.nbs, descricao: v.descricao, regime: v.regime, complementar: v.complementar, aliquota: v.aliquota, retencao: v.retencao };
  const perfis = (await store.get('perfis')) || {};
  perfis[emp ? emp.cnpj : '_'] = { tomador: $('tomador').value.trim() || TOMADOR_PADRAO, codigo: v.codigo, nbs: v.nbs, descricao: v.descricao, regime: v.regime, complementar: v.complementar, aliquota: v.aliquota, retencao: v.retencao };
  await store.set('perfis', perfis);
  await store.set('job', { active: true, phase: 'filling', step: 'pessoas', idx: 0, queue: v.fila, cfg, empresa: emp ? emp.nome : '', municipio: '', erro: '' });
  chrome.tabs.sendMessage(tab.id, { type: 'start' });
}

function desenhaLote() {
  const ativo = job && job.active;
  $('loteBox').hidden = !ativo;
  $('iniciar').disabled = !!ativo || !emp;
  if (!ativo) return;
  $('lote').innerHTML = job.queue.map((n, i) => {
    const st = n.status || 'pendente';
    return '<div class="item' + (i === job.idx ? ' atual' : '') + '"><span class="st ' + st + '">' + esc(st) + '</span><span>' + (i + 1) + '. ' + esc(n.data) + ' · R$ ' + esc(n.valor) + (n.descricao ? ' · ' + esc(n.descricao.slice(0, 40)) : '') + '</span></div>';
  }).join('') + (job.phase === 'error' ? '<div class="erros">Parou: ' + esc(job.erro) + '</div>' : '');
}

let histVisivel = [];
// Repetir: copia tomador, valor e descrição de uma nota do histórico para o formulário (1 nota, data de hoje)
function repetir(x) {
  $('tomador').value = x.tomador || TOMADOR_PADRAO;
  $('descricao').value = x.descricao || '';
  // registros novos guardam também o serviço; os antigos (sem esses campos) mantêm o que já está no formulário
  if (x.codigo) $('codigo').value = x.codigo;
  if (x.nbs) $('nbs').value = x.nbs;
  if (x.regime) $('regime').value = x.regime;
  if (x.codigo) { $('complementar').value = x.complementar || ''; $('aliquota').value = x.aliquota || '6,00'; $('retencao').value = x.retencao || 'nao'; }
  notas = [{ data: hoje(), valor: x.valor || '', descricao: '' }];
  desenhaLinhas(); reset();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function desenhaHist() {
  const h = (await store.get('historico')) || [];
  $('histN').textContent = h.length ? '(' + h.length + ')' : '';
  histVisivel = h.slice().reverse().slice(0, 40);
  $('hist').innerHTML = histVisivel.map((x, i) => {
    const d = new Date(x.quando);
    return '<div class="h"><span>' + d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + ' · ' + esc(x.empresa) + ' · ' + esc(x.data) + ' · R$ ' + esc(x.valor) + '</span><button type="button" class="rep" data-i="' + i + '" title="Copiar esta nota para o formulário">Repetir</button></div>';
  }).join('') || '<div class="h">Nada ainda.</div>';
  $('hist').querySelectorAll('button.rep').forEach(b => { b.onclick = () => repetir(histVisivel[+b.dataset.i]); });
}

async function carregaEmpresa() {
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const aviso = $('aviso'), anterior = emp ? emp.cnpj : null;
  emp = null; aviso.hidden = true;
  const noPortal = tab && tab.url && tab.url.startsWith('https://www.nfse.gov.br/EmissorNacional');
  if (!noPortal) {
    aviso.hidden = false;
    aviso.textContent = 'Abra o Emissor Nacional (nfse.gov.br) e entre na empresa. Este painel acompanha a aba ativa.';
    $('empresa').textContent = '';
  } else {
    try { emp = await chrome.tabs.sendMessage(tab.id, { type: 'getEmpresa' }); } catch (e) {}
    if (!emp) {
      aviso.hidden = false;
      aviso.textContent = 'Não identifiquei a empresa logada. Entre no portal ou recarregue a página (F5).';
      $('empresa').textContent = '';
    } else $('empresa').textContent = emp.nome + ' — ' + emp.cnpj;
  }
  if (emp && emp.cnpj !== anterior) {
    const perfis = (await store.get('perfis')) || {};
    const p = perfis[emp.cnpj] || {};
    $('tomador').value = p.tomador || TOMADOR_PADRAO;
    $('codigo').value = p.codigo || '';
    $('nbs').value = p.nbs || '';
    $('descricao').value = p.descricao || '';
    $('regime').value = p.regime || '1';
    $('complementar').value = p.complementar || '';
    $('aliquota').value = p.aliquota || '6,00';
    $('retencao').value = p.retencao || 'nao';
    reset();
  }
  desenhaLote();
}

async function init() {
  $('ver').textContent = chrome.runtime.getManifest().version;
  job = await store.get('job');
  ['tomador', 'codigo', 'nbs', 'descricao', 'regime', 'complementar', 'aliquota', 'retencao'].forEach(id => $(id).addEventListener('input', reset));
  $('codigo').addEventListener('blur', () => { $('codigo').value = normCodigo($('codigo').value); });
  desenhaLinhas();
  $('add').onclick = () => {
    const q = Math.max(1, Math.min(50, parseInt($('qtd').value, 10) || 1)), u = notas[notas.length - 1];
    for (let k = 0; k < q; k++) notas.push({ data: u.data, valor: '', descricao: u.descricao || '' });
    desenhaLinhas(); reset();
  };
  $('colar').onclick = () => { $('colarBox').hidden = !$('colarBox').hidden; };
  $('colarOk').onclick = () => {
    const novas = $('colarTxt').value.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
      let c = /\t|;/.test(l) ? l.split(/\t|;/).map(x => x.trim()) : l.split(/\s+/);
      if (/\t|;/.test(l)) c = c.filter((x, i) => x || i > 1);
      return { data: normData(c[0]), valor: c[1] || '', descricao: c.slice(2).join(' ').trim() };
    });
    if (novas.length) { notas = novas; desenhaLinhas(); reset(); $('colarBox').hidden = true; $('colarTxt').value = ''; }
  };
  $('iniciar').onclick = iniciar;
  $('cancelar').onclick = async () => { if (job) { job.active = false; await store.set('job', job); } };
  $('limpaHist').onclick = async () => { await store.set('historico', []); desenhaHist(); };
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== 'local') return;
    if (ch.job) { job = ch.job.newValue || null; desenhaLote(); }
    if (ch.historico) desenhaHist();
  });
  chrome.tabs.onActivated.addListener(carregaEmpresa);
  chrome.tabs.onUpdated.addListener((id, info) => { if (tab && id === tab.id && info.status === 'complete') carregaEmpresa(); });
  await carregaEmpresa();
  desenhaHist();
}
init();
