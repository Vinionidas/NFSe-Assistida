// Roda no contexto da página (world: MAIN) para poder usar o jQuery/Select2/Chosen do portal.
(() => {
  if (window.__NF) return;
  const $ = window.jQuery;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function waitFor(fn, ms = 8000, msg = 'Tempo esgotado esperando o portal') {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { try { const v = fn(); if (v) return v; } catch (e) {} await sleep(100); }
    throw new Error(msg);
  }
  const byId = id => document.getElementById(id);
  const fire = (el, ts) => ts.forEach(t => el.dispatchEvent(new Event(t, { bubbles: true })));
  function setText(el, v) {
    el.focus(); el.value = v;
    fire(el, ['input', 'keyup', 'change']); $(el).trigger('change'); el.blur();
    // Com a janela sem foco (painel lateral em uso) o navegador não dispara a saída do campo: dispara à mão
    el.dispatchEvent(new FocusEvent('blur', { bubbles: false })); el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    $(el).trigger('blur').trigger('focusout');
  }
  // Procura o radio de novo a cada tentativa: o portal às vezes troca os campos por outros novos (o antigo fica travado)
  async function radio(name, re, opcional) {
    const acha = () => [...document.querySelectorAll('input[type=radio][name="' + name + '"]')].find(i => re.test(i.parentElement.textContent.trim()));
    await waitFor(acha, 5000, 'Opção não encontrada: ' + name);
    const livre = () => { const r = acha(); return r && !r.disabled ? r : null; };
    // opcional: alguns municípios (ex.: Campinas/SP) deixam o campo travado; nesse caso segue sem marcar
    let r;
    if (opcional) { try { r = await waitFor(livre, 2500, ''); } catch (e) { return null; } }
    else r = await waitFor(livre, 8000, 'Opção bloqueada: ' + name);
    if (!r.checked) r.click();
    return r;
  }
  function setSelect(id, value) {
    const s = byId(id); s.value = value;
    if ($(s).data('chosen')) $(s).trigger('chosen:updated');
    $(s).trigger('change');
  }
  // Listas com busca: Select2 (tela Serviço) ou Chosen (tela Pessoas)
  async function pick(id, query, match) {
    const s = byId(id);
    await waitFor(() => !s.disabled, 6000, 'Lista bloqueada: ' + id);
    if (s.classList.contains('select2-hidden-accessible')) {
      s.nextElementSibling.querySelector('.select2-selection').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      const inp = await waitFor(() => document.querySelector('.select2-container--open .select2-search__field'), 3000, 'Busca não abriu: ' + id);
      inp.focus(); inp.value = query; fire(inp, ['input']); inp.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'a' }));
      const li = await waitFor(() => [...document.querySelectorAll('.select2-container--open .select2-results__option')].find(l => match(l.textContent.trim())), 10000, 'Item não encontrado na busca: ' + query);
      li.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      await waitFor(() => s.value, 4000, 'Seleção não registrada: ' + id);
    } else {
      const c = s.nextElementSibling;
      c.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      const inp = await waitFor(() => c.querySelector('.chosen-search input'), 3000, 'Busca não abriu: ' + id);
      inp.focus(); inp.value = query; fire(inp, ['input']); inp.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'a' }));
      const li = await waitFor(() => [...c.querySelectorAll('li.active-result')].find(l => match(l.textContent.trim())), 10000, 'Item não encontrado na busca: ' + query);
      li.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      await waitFor(() => s.value, 4000, 'Seleção não registrada: ' + id);
    }
    return s.options[s.selectedIndex].text.trim();
  }
  // espera as chamadas do portal (ajax) terminarem e a tela assentar
  async function calmo(extra = 1200) {
    try { await waitFor(() => !$.active, 8000, ''); } catch (e) {}
    await sleep(extra);
    try { await waitFor(() => !$.active, 5000, ''); } catch (e) {}
  }
  // Perguntas Sim/Não visíveis, liberadas e sem resposta (o portal vai reclamar "Campo obrigatório")
  function pendentes() {
    const grupos = {};
    document.querySelectorAll('input[type=radio]').forEach(r => { (grupos[r.name] = grupos[r.name] || []).push(r); });
    const out = [];
    for (const nome in grupos) {
      const rs = grupos[nome];
      if (rs.some(r => r.checked)) continue;
      if (!rs.some(r => !r.disabled && r.parentElement.offsetParent)) continue;
      const q = ((rs[0].closest('.form-group') || rs[0].parentElement.parentElement.parentElement).innerText || '').split('\n')[0].trim().replace(/\s*\*$/, '').slice(0, 90);
      out.push(q || nome);
    }
    return out;
  }
  function fmtDoc(d) {
    d = String(d).replace(/[^0-9A-Za-z]/g, '').toUpperCase();
    if (d.length === 14) return d.replace(/(\w{2})(\w{3})(\w{3})(\w{4})(\w{2})/, '$1.$2.$3/$4-$5');
    if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
    return d;
  }

  const NF = {
    ping() { return !!$; },

    // Etapa 1. c = { competencia:'dd/mm/aaaa', tomador:'NI' | CNPJ/CPF, regime:'1'|'2'|'3' }
    async pessoas(c) {
      await radio('PreencherInfoIBSCBS', /^Não$/);
      const dt = byId('DataCompetencia');
      await waitFor(() => !dt.readOnly && !dt.disabled, 5000, 'Data de competência bloqueada');
      setText(dt, c.competencia);
      const m = byId('Prestador_EnderecoNacional_CodigoMunicipio');
      await waitFor(() => m.options.length > 1, 10000, 'O portal não carregou o município do emitente. Se você entrou com CPF (pessoa física), troque para a empresa no menu do canto superior direito do portal; se não, confira a data de competência.');
      setSelect('Prestador_EnderecoNacional_CodigoMunicipio', m.options[1].value);
      const municipio = m.options[m.selectedIndex].text;
      if (byId('SimplesNacional_RegimeApuracaoTributosSN') && c.regime) setSelect('SimplesNacional_RegimeApuracaoTributosSN', c.regime);
      let tomadorNome = '';
      if (/^ni$/i.test(c.tomador || '')) {
        await radio('Tomador.LocalDomicilio', /não informado/i);
      } else {
        await radio('Tomador.LocalDomicilio', /^Brasil$/);
        const ti = byId('Tomador_Inscricao');
        await waitFor(() => !ti.readOnly && !ti.disabled, 5000, 'CPF/CNPJ do tomador bloqueado');
        // Preenche e aperta TAB: é a saída do campo que dispara a busca do tomador no portal
        ti.focus(); ti.value = fmtDoc(c.tomador);
        fire(ti, ['input', 'keyup']);
        const tab = (t) => ti.dispatchEvent(new KeyboardEvent(t, { bubbles: true, cancelable: true, key: 'Tab', code: 'Tab', keyCode: 9, which: 9 }));
        tab('keydown');
        const prox = byId('btn_Tomador_Inscricao_pesquisar');
        if (prox) prox.focus(); else ti.blur();
        fire(ti, ['change']); $(ti).trigger('change');
        ti.dispatchEvent(new FocusEvent('blur', { bubbles: false })); ti.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        $(ti).trigger('blur').trigger('focusout');
        tab('keyup');
        try { tomadorNome = await waitFor(() => byId('Tomador_Nome').value, 10000); } catch (e) {}
        if (tomadorNome) await calmo(); // espera o portal terminar de carregar endereço/município do tomador
        if (!tomadorNome) {
          const avisos = [...document.querySelectorAll('.field-validation-error,.text-danger,.alert,.toast-message,.modal.in .modal-body')].map(e => e.innerText.trim()).filter(Boolean).join(' | ').slice(0, 200);
          throw new Error('O portal não preencheu o tomador ' + fmtDoc(c.tomador) + ' após o Tab. Campo: "' + ti.value + '". Aviso do portal: ' + (avisos || 'nenhum') + '.');
        }
      }
      return { municipio, tomadorNome };
    },

    // Etapa 2. c = { municipio:'Imperatriz/MA', codigo:'10.01.02', nbs:'109061100', descricao }
    async servico(c) {
      await waitFor(() => byId('LocalPrestacao_CodigoMunicipioPrestacao'), 8000, 'Tela de serviço não carregou');
      await pick('LocalPrestacao_CodigoMunicipioPrestacao', c.municipio.split('/')[0], t => t === c.municipio);
      await pick('ServicoPrestado_CodigoTributacaoNacional', c.codigo, t => t.startsWith(c.codigo));
      // Alguns municípios (ex.: Campinas/SP) exigem o código complementar municipal
      await sleep(1500);
      const cc = byId('ServicoPrestado_CodigoComplementarMunicipal');
      if (cc && !cc.disabled && cc.options.length > 1) {
        const dig = s => String(s).replace(/\D/g, '');
        const o = c.complementar ? [...cc.options].find(x => dig(x.text.trim().split(' - ')[0]) === dig(c.complementar)) : (cc.options.length === 2 ? cc.options[1] : null);
        if (!o) throw new Error('Este município exige o código complementar. Preencha em Opções avançadas. Opções: ' + [...cc.options].slice(1).map(x => x.text.trim().split(' - ')[0]).join(', '));
        setSelect('ServicoPrestado_CodigoComplementarMunicipal', o.value);
        await sleep(600);
      }
      await radio('ServicoPrestado.HaExportacaoImunidadeNaoIncidencia', /^Não$/, true);
      const n = byId('ServicoPrestado_CodigoNBS');
      await waitFor(() => n.options.length > 1, 8000, 'Lista de NBS não carregou');
      const o = [...n.options].find(x => x.text.trim().startsWith(c.nbs));
      if (!o) throw new Error('NBS ' + c.nbs + ' não existe na lista do portal');
      setSelect('ServicoPrestado_CodigoNBS', o.value);
      setText(byId('ServicoPrestado_Descricao'), c.descricao);
      return true;
    },

    // Etapa 3. c = { valor:'1000,00' }. Suspensão, retenção e benefício já vêm em "Não".
    async tributacao(c) {
      const v = await waitFor(() => byId('Valores_ValorServico'), 8000, 'Tela de valores não carregou');
      setText(v, c.valor);
      await sleep(400);
      await calmo(600);
      // Retenção do ISSQN: libera depois do valor; c.retencao = 'nao' | 'tomador' | 'intermediario'
      const ret = c.retencao || 'nao';
      await radio('ISSQN.HaRetencao', ret === 'nao' ? /^Não$/ : /^Sim$/);
      if (ret !== 'nao') {
        const tr = await radio('ISSQN.TipoRetencao', ret === 'tomador' ? /Tomador/i : /Intermedi/i);
        await sleep(500);
        if (!tr.checked) throw new Error('O portal não aceitou "' + (ret === 'tomador' ? 'retido pelo tomador' : 'retido pelo intermediário') + '". Escolha manualmente na tela ou use outra opção de retenção.');
      }
      // Dedução/Redução da base de cálculo: só aparece em alguns municípios; a extensão sempre responde "Não"
      if (document.querySelector('input[type=radio][name="ISSQN.HaDeducaoReducao"]')) await radio('ISSQN.HaDeducaoReducao', /^Não$/);
      for (const nm of ['ISSQN.HaSuspensao', 'ISSQN.HaBeneficioMunicipal']) {
        const r = [...document.querySelectorAll('input[type=radio][name="' + nm + '"]')].find(i => /^Não$/.test(i.parentElement.textContent.trim()));
        if (r && !r.checked && !r.disabled) r.click();
      }
      await sleep(400);
      // Valor aproximado dos tributos: "Informar alíquota do Simples Nacional"
      await radio('ValorTributos.TipoValorTributos', /Informar al[ií]quota do Simples/i);
      const al = byId('ValorTributos_AliquotaSN');
      await waitFor(() => al && !al.readOnly && !al.disabled, 5000, 'Campo da alíquota do Simples não liberou');
      setText(al, c.aliquota || '6,00');
      await sleep(300);
      await calmo(500);
      const pend = pendentes();
      if (pend.length) throw new Error('Faltou responder no portal (a extensão ainda não preenche): ' + pend.join(' | '));
      return { valorNaTela: v.value, aliquota: al.value };
    },

    // Clica em Avançar e, se o portal perguntar se pode descartar os passos seguintes, confirma.
    async avancar() {
      const b = byId('btnAvancar') || [...document.querySelectorAll('button,a,input[type=submit]')].find(e => /^\s*Avançar\s*$/i.test(e.innerText || e.value));
      if (!b) throw new Error('Botão Avançar não encontrado');
      await calmo(800);
      b.click();
      await sleep(900);
      const sim = [...document.querySelectorAll('button,a')].find(e => e.offsetParent && /^\s*sim\s*$/i.test(e.textContent) && e.closest('.modal,.bootbox,.swal2-container,[role=dialog]'));
      if (sim) sim.click();
      return true;
    }
  };
  window.__NF = NF;

  const PERMITIDAS = ['ping', 'pessoas', 'servico', 'tributacao', 'avancar'];
  window.addEventListener('message', async ev => {
    if (ev.source !== window || !ev.data || ev.data.src !== 'nfse-ext') return;
    const { id, fn, args } = ev.data;
    if (!PERMITIDAS.includes(fn)) return;
    try {
      const result = await NF[fn](...(args || []));
      window.postMessage({ src: 'nfse-lib', id, ok: true, result }, '*');
    } catch (e) {
      window.postMessage({ src: 'nfse-lib', id, ok: false, error: e.message }, '*');
    }
  });
})();
