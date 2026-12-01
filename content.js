// Orquestra o lote de notas entre as telas do portal (cada tela recarrega a página).
// Estado guardado em chrome.storage.local, chave "job".
(() => {
  const NOVA_NOTA = '/EmissorNacional/DPS/Pessoas';
  const getJob = () => new Promise(r => chrome.storage.local.get('job', d => r(d.job || null)));
  const setJob = job => new Promise(r => chrome.storage.local.set({ job }, r));
  const path = () => location.pathname.toLowerCase();

  function lib(fn, args = [], timeout = 60000) {
    return new Promise((resolve, reject) => {
      const id = Math.random().toString(36).slice(2);
      const t = setTimeout(() => { window.removeEventListener('message', h); reject(new Error('Sem resposta da página (' + fn + ')')); }, timeout);
      function h(ev) {
        if (ev.source !== window || !ev.data || ev.data.src !== 'nfse-lib' || ev.data.id !== id) return;
        clearTimeout(t); window.removeEventListener('message', h);
        ev.data.ok ? resolve(ev.data.result) : reject(new Error(ev.data.error));
      }
      window.addEventListener('message', h);
      window.postMessage({ src: 'nfse-ext', id, fn, args }, '*');
    });
  }
  async function esperaLib() {
    for (let i = 0; i < 40; i++) {
      try { if (await lib('ping', [], 400)) return; } catch (e) {}
      await new Promise(r => setTimeout(r, 250));
    }
    throw new Error('Não consegui falar com a página do portal. Recarregue (F5).');
  }

  function empresa() {
    const m = document.body.innerText.match(/([^\n]+)\n\s*(?:CNPJ|CPF):\s*([0-9A-Za-z.\/-]+)/);
    return m ? { nome: m[1].trim(), cnpj: m[2].trim() } : null;
  }

  // ---------- painel flutuante ----------
  function painel(job) {
    let p = document.getElementById('nfse-ext-painel');
    if (!job || !job.active) { if (p) p.remove(); return; }
    if (!p) {
      p = document.createElement('div');
      p.id = 'nfse-ext-painel';
      p.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;width:330px;background:#fff;border:2px solid #344389;border-top:5px solid #328F5C;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,.3);font:13px/1.4 Roboto,Arial,sans-serif;color:#333;padding:10px 12px';
      document.body.appendChild(p);
    }
    const n = job.queue[job.idx], total = job.queue.length;
    const etapas = { pessoas: 'Pessoas', servico: 'Serviço', tributacao: 'Valores', revisao: 'Revisão' };
    let corpo = '';
    if (job.phase === 'filling') corpo = 'Preenchendo a etapa <b>' + (etapas[job.step] || '') + '</b>… não mexa na tela.';
    else if (job.phase === 'ready') corpo = 'Nota preenchida até a <b>revisão</b>. <b>Confira</b> tudo e clique em <b>Emitir NFS-e</b> no portal (a extensão nunca emite). Depois volte aqui e clique em ' + (job.idx + 1 < total ? '<b>Próxima nota</b>.' : '<b>Concluir</b>.');
    else if (job.phase === 'error') corpo = '<span style="color:#b00020"><b>Parou:</b> ' + (job.erro || 'erro') + '</span>';
    const btn = (id, txt, cor) => '<button id="' + id + '" style="margin:6px 6px 0 0;padding:5px 10px;border:0;border-radius:4px;background:' + cor + ';color:#fff;cursor:pointer">' + txt + '</button>';
    let botoes = '';
    if (job.phase === 'ready') botoes += btn('nfse-prox', job.idx + 1 < total ? 'Próxima nota' : 'Concluir', '#344389');
    if (job.phase === 'error') botoes += btn('nfse-retry', 'Refazer esta nota', '#344389');
    botoes += btn('nfse-cancel', 'Cancelar lote', '#777');
    let min = false; try { min = sessionStorage.getItem('nfseMin') === '1'; } catch (e) {}
    p.innerHTML = '<div style="display:flex;align-items:center;gap:8px">' +
      '<img src="/EmissorNacional/img/logo-header-simples.svg" alt="" style="height:22px" onerror="this.remove()">' +
      '<div style="flex:1;font-weight:bold;color:#328F5C">NFS-e Assistida — nota ' + (job.idx + 1) + ' de ' + total + '</div>' +
      '<button id="nfse-min" title="' + (min ? 'Expandir' : 'Recolher') + '" style="margin:0;padding:1px 8px;border:1px solid #b9bbd0;border-radius:4px;background:#eef0f8;color:#344389;cursor:pointer">' + (min ? '▴' : '▾') + '</button></div>' +
      (min ? '' : '<div style="margin:6px 0 4px;color:#5A5C7A">' + n.data + ' · R$ ' + n.valor + ' · tomador: ' + job.cfg.tomador + '</div>' + corpo + '<div>' + botoes + '</div>');
    const on = (id, fn) => { const e = document.getElementById(id); if (e) e.onclick = fn; };
    on('nfse-min', () => { try { sessionStorage.setItem('nfseMin', min ? '0' : '1'); } catch (e) {} painel(job); });
    on('nfse-cancel', async () => { job.active = false; await setJob(job); painel(job); });
    on('nfse-retry', async () => { job.step = 'pessoas'; job.phase = 'filling'; job.erro = ''; job.reloads = 0; await setJob(job); location.assign(NOVA_NOTA); });
    on('nfse-prox', async () => {
      n.status = 'concluída';
      const h = (await new Promise(r => chrome.storage.local.get('historico', d => r(d.historico || [])))).slice(-199);
      h.push({ quando: new Date().toISOString(), empresa: job.empresa || '', tomador: job.cfg.tomador, data: n.data, valor: n.valor, descricao: n.descricao || job.cfg.descricao, codigo: job.cfg.codigo, nbs: job.cfg.nbs, regime: job.cfg.regime, complementar: job.cfg.complementar || '', aliquota: job.cfg.aliquota || '', retencao: job.cfg.retencao || 'nao' });
      await new Promise(r => chrome.storage.local.set({ historico: h }, r));
      job.idx += 1;
      if (job.idx >= total) { job.active = false; await setJob(job); painel(job); alert('Lote concluído.'); return; }
      job.step = 'pessoas'; job.phase = 'filling'; job.reloads = 0; await setJob(job); location.assign(NOVA_NOTA);
    });
  }

  async function falha(job, e) { job.phase = 'error'; job.erro = e.message; if (job.queue[job.idx]) job.queue[job.idx].status = 'erro'; await setJob(job); painel(job); }

  async function avancarEEsperar(job, pathAtual) {
    lib('avancar', [], 20000).catch(() => {});
    setTimeout(async () => { // se a página não trocou, o portal barrou o avanço
      if (path() === pathAtual) await falha(job, 'O portal não avançou desta etapa. Confira os campos destacados na tela.');
    }, 25000);
  }

  async function run() {
    const job = await getJob();
    painel(job);
    if (!job || !job.active || job.phase !== 'filling') return;
    const nota = job.queue[job.idx], cfg = job.cfg;
    try {
      await esperaLib();
      if (job.step === 'pessoas' && path().endsWith('/dps/pessoas')) {
        const r = await lib('pessoas', [{ competencia: nota.data, tomador: cfg.tomador, regime: cfg.regime }], 60000);
        job.municipio = r.municipio; job.step = 'servico'; await setJob(job);
        await avancarEEsperar(job, path());
      } else if (job.step === 'servico' && path().endsWith('/dps/servico')) {
        await lib('servico', [{ municipio: job.municipio, codigo: cfg.codigo, nbs: cfg.nbs, descricao: nota.descricao || cfg.descricao, complementar: cfg.complementar || '' }]);
        job.step = 'tributacao'; await setJob(job);
        await avancarEEsperar(job, path());
      } else if (job.step === 'tributacao' && path().endsWith('/dps/tributacao')) {
        await lib('tributacao', [{ valor: nota.valor, aliquota: cfg.aliquota || '6,00', retencao: cfg.retencao || 'nao' }]);
        job.step = 'revisao'; await setJob(job);
        await avancarEEsperar(job, path()); // vai para a tela de revisão; quem emite é você
      } else if (job.step === 'revisao' && !path().endsWith('/dps/tributacao')) {
        job.step = 'ready'; job.phase = 'ready'; nota.status = 'preenchida'; await setJob(job); painel(job);
      }
    } catch (e) { await falha(job, e); }
  }

  chrome.runtime.onMessage.addListener((msg, _s, send) => {
    if (msg.type === 'getEmpresa') send(empresa());
    if (msg.type === 'start') { location.assign(NOVA_NOTA); send(true); }
  });

  // mantém o painel em dia quando o painel lateral cancela ou altera o lote
  chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && ch.job) painel(ch.job.newValue || null); });

  run();
})();
