(() => {
  'use strict';

  const HARD_DEFAULT_CONFIG = {
    largura_mm: 90,
    altura_mm: 42,
    nome_loja: 'DILIONE FITNESS',
    cnpj: '',
    cor_faixa: '#000000',
    cor_texto_faixa: '#FFFFFF',
    cor_destaque: '#000000',
    logo_base64: null,
  };

  const PTMM = 0.3528; // 1pt em mm (equivalência usada também no PDF)

  // Mesma estrutura de app.py:LINHAS — mantenha as duas iguais.
  const DATA = [['ln', 2], ['t', '/'], ['ln', 2], ['t', '/'], ['ln', 3.2]];
  const HORA = [['ln', 1.8], ['t', ':'], ['ln', 1.8]];
  const LINHAS = [
    { seg: [['b', 'Produto:'], ['sp', 0.4], ['campo', 'produto', null]] },
    { seg: [['b', 'Fabricação/Abertura:'], ['sp', 0.4], ['campo', 'fabricacao', DATA], ['sp', 1],
            ['b', 'Hora:'], ['sp', 0.4], ['campo', 'hora', HORA]] },
    { seg: [['b', 'VALIDADE:'], ['sp', 0.4], ['campo', 'validade', DATA]], destaque: true },
    { seg: [['b', 'Conservação:'], ['sp', 0.5],
            ['box', 'Refrigerado'], ['t', 'Refrigerado'], ['sp', 0.7],
            ['box', 'Congelado'], ['t', 'Congelado'], ['sp', 0.7],
            ['box', 'Ambiente'], ['t', 'Ambiente']] },
  ];
  const CAIXA_EM = 0.75, CAIXA_GAP_EM = 0.3, FILL_MIN_EM = 3;

  const state = {
    config: { ...HARD_DEFAULT_CONFIG },
    logoImgEl: null,
    dados: { produto: '', fabricacao: '', hora: '', validade: '', conservacao: '' },
  };

  const el = (id) => document.getElementById(id);

  // ── Config panel ────────────────────────────────────────────────
  function preencherCamposConfig() {
    el('nome-loja').value = state.config.nome_loja || '';
    el('cnpj').value = state.config.cnpj || '';
    el('largura-mm').value = state.config.largura_mm;
    el('altura-mm').value = state.config.altura_mm;
    el('cor-faixa').value = state.config.cor_faixa || '#000000';
    el('cor-texto-faixa').value = state.config.cor_texto_faixa || '#ffffff';
    el('cor-destaque').value = state.config.cor_destaque || '#000000';
    if (state.config.logo_base64) {
      el('logo-preview').src = state.config.logo_base64;
      el('logo-preview-wrap').hidden = false;
    } else {
      el('logo-preview-wrap').hidden = true;
    }
  }

  function bindConfigInputs() {
    el('nome-loja').addEventListener('input', (e) => { state.config.nome_loja = e.target.value; renderPreview(); });
    el('cnpj').addEventListener('input', (e) => { state.config.cnpj = e.target.value; renderPreview(); });
    el('largura-mm').addEventListener('input', (e) => { state.config.largura_mm = Number(e.target.value) || HARD_DEFAULT_CONFIG.largura_mm; renderPreview(); });
    el('altura-mm').addEventListener('input', (e) => { state.config.altura_mm = Number(e.target.value) || HARD_DEFAULT_CONFIG.altura_mm; renderPreview(); });
    el('cor-faixa').addEventListener('input', (e) => { state.config.cor_faixa = e.target.value; renderPreview(); });
    el('cor-texto-faixa').addEventListener('input', (e) => { state.config.cor_texto_faixa = e.target.value; renderPreview(); });
    el('cor-destaque').addEventListener('input', (e) => { state.config.cor_destaque = e.target.value; renderPreview(); });

    el('logo-input').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        state.config.logo_base64 = reader.result;
        const img = new Image();
        img.onload = renderPreview;
        img.src = reader.result;
        state.logoImgEl = img;
        el('logo-preview').src = reader.result;
        el('logo-preview-wrap').hidden = false;
      };
      reader.readAsDataURL(file);
    });

    el('logo-remove').addEventListener('click', () => {
      state.config.logo_base64 = null;
      state.logoImgEl = null;
      el('logo-input').value = '';
      el('logo-preview-wrap').hidden = true;
      renderPreview();
    });

    el('restaurar-padrao').addEventListener('click', () => {
      state.config = { ...HARD_DEFAULT_CONFIG };
      state.logoImgEl = null;
      el('logo-input').value = '';
      preencherCamposConfig();
      renderPreview();
    });
  }

  // ── Preenchimento ───────────────────────────────────────────────
  // <input type="date"> dá AAAA-MM-DD; a etiqueta usa DD/MM/AAAA.
  const dataBR = (v) => (v ? v.split('-').reverse().join('/') : '');

  function bindDadosInputs() {
    el('d-produto').addEventListener('input', (e) => { state.dados.produto = e.target.value; renderPreview(); });
    el('d-fabricacao').addEventListener('input', (e) => { state.dados.fabricacao = dataBR(e.target.value); renderPreview(); });
    el('d-hora').addEventListener('input', (e) => { state.dados.hora = e.target.value; renderPreview(); });
    el('d-validade').addEventListener('input', (e) => { state.dados.validade = dataBR(e.target.value); renderPreview(); });
    el('d-conservacao').addEventListener('change', (e) => { state.dados.conservacao = e.target.value; renderPreview(); });
    el('limpar-dados').addEventListener('click', () => {
      ['d-produto', 'd-fabricacao', 'd-hora', 'd-validade'].forEach((id) => { el(id).value = ''; });
      document.querySelector('input[name="conservacao"][value=""]').checked = true;
      state.dados = { produto: '', fabricacao: '', hora: '', validade: '', conservacao: '' };
      renderPreview();
    });
  }

  // ── Preview (canvas) — espelha exatamente app.py:desenhar_etiqueta ─
  function wrapTextCanvas(ctx, text, maxWidth) {
    const words = text.split(' ').filter(Boolean);
    const lines = [];
    let current = '';
    for (const w of words) {
      const test = (current + ' ' + w).trim();
      if (ctx.measureText(test).width <= maxWidth) current = test;
      else { if (current) lines.push(current); current = w; }
    }
    if (current) lines.push(current);
    return lines;
  }

  function renderPreview() {
    const canvas = el('preview-canvas');
    const ctx = canvas.getContext('2d');
    const cfg = state.config;

    const PXPERMM = 8;
    const mmpx = (v) => v * PXPERMM;
    const Wmm = Number(cfg.largura_mm) || 90;
    const Hmm = Number(cfg.altura_mm) || 42;
    canvas.width = Math.max(1, Math.round(mmpx(Wmm)));
    canvas.height = Math.max(1, Math.round(mmpx(Hmm)));
    const W = canvas.width, H = canvas.height;
    const pt = PTMM * PXPERMM; // 1pt em px

    const MARGEM = mmpx(2);
    const AREA_W = W - 2 * MARGEM;
    const FAIXA_H = H * 0.24;
    const FONT = 'Helvetica, Arial, sans-serif';
    const fontB = (px) => `bold ${px}px ${FONT}`;
    const fontR = (px) => `${px}px ${FONT}`;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = cfg.cor_faixa || '#000000';
    ctx.fillRect(0, 0, W, FAIXA_H);
    ctx.textBaseline = 'alphabetic';

    // Título à esquerda (2 linhas), loja/logo à direita
    const fonteTitulo = FAIXA_H * 0.32;
    ctx.fillStyle = cfg.cor_texto_faixa || '#ffffff';
    ctx.font = fontB(fonteTitulo);
    ctx.textAlign = 'left';
    ctx.fillText('IDENTIFICAÇÃO DO', MARGEM, FAIXA_H * 0.44);
    ctx.fillText('ALIMENTO', MARGEM, FAIXA_H * 0.84);
    const tituloW = ctx.measureText('IDENTIFICAÇÃO DO').width;
    const direitaMax = W - MARGEM - (MARGEM + tituloW + mmpx(3));
    const cnpj = (cfg.cnpj || '').trim();

    const logoImg = state.logoImgEl;
    let desenhouLogo = false;
    if (cfg.logo_base64 && logoImg && logoImg.complete && logoImg.naturalWidth) {
      const ratio = logoImg.naturalWidth / logoImg.naturalHeight;
      // Com CNPJ, o logo ocupa só a parte de cima da faixa.
      let logoH = cnpj ? FAIXA_H * 0.60 - mmpx(1) : FAIXA_H - mmpx(2);
      const logoW = Math.min(logoH * ratio, direitaMax);
      logoH = logoW / ratio;
      const logoY = cnpj ? mmpx(1) : (FAIXA_H - logoH) / 2;
      ctx.drawImage(logoImg, W - MARGEM - logoW, logoY, logoW, logoH);
      desenhouLogo = true;
    }

    const nomeLoja = (cfg.nome_loja || '').toUpperCase();
    if (nomeLoja && !desenhouLogo && direitaMax > 0) {
      let f = FAIXA_H * 0.42; // maior que o título; encolhe só se não couber
      const minF = 4 * pt, passo = 0.25 * pt;
      ctx.font = fontB(f);
      let linhas = wrapTextCanvas(ctx, nomeLoja, direitaMax);
      const maxLinhas = cnpj ? 1 : 2;
      while (f > minF && (linhas.length > maxLinhas || linhas.some((l) => ctx.measureText(l).width > direitaMax))) {
        f -= passo;
        ctx.font = fontB(f);
        linhas = wrapTextCanvas(ctx, nomeLoja, direitaMax);
      }
      ctx.textAlign = 'right';
      const bases = cnpj ? [0.50] : (linhas.length === 1 ? [0.66] : [0.44, 0.86]);
      linhas.slice(0, maxLinhas).forEach((l, i) => ctx.fillText(l, W - MARGEM, FAIXA_H * bases[i]));
      ctx.textAlign = 'left';
    }

    // CNPJ logo abaixo do nome/logo, em fonte menor (igual ao PDF)
    if (cnpj && direitaMax > 0) {
      const txt = 'CNPJ: ' + cnpj;
      let f = FAIXA_H * 0.26;
      ctx.font = `${f}px ${FONT}`;
      while (f > 3 * pt && ctx.measureText(txt).width > direitaMax) {
        f -= 0.25 * pt;
        ctx.font = `${f}px ${FONT}`;
      }
      ctx.textAlign = 'right';
      ctx.fillText(txt, W - MARGEM, FAIXA_H * 0.86);
      ctx.textAlign = 'left';
    }

    // Corpo: linhas distribuídas por igual; a fonte acompanha a altura
    // da etiqueta e só encolhe se alguma linha não couber na largura.
    const corpoTopo = FAIXA_H + mmpx(0.8);
    const corpoBase = H - mmpx(1.2);
    const linhaH = (corpoBase - corpoTopo) / LINHAS.length;
    let fs = linhaH * 0.46;

    const larguraSeg = (s) => {
      switch (s[0]) {
        case 'b': ctx.font = fontB(fs); return ctx.measureText(s[1]).width;
        case 't': ctx.font = fontR(fs); return ctx.measureText(s[1]).width;
        case 'ln': case 'sp': return s[1] * fs;
        case 'box': return (CAIXA_EM + CAIXA_GAP_EM) * fs;
        case 'campo': return s[2] ? s[2].reduce((acc, sub) => acc + larguraSeg(sub), 0) : FILL_MIN_EM * fs;
        default: return 0;
      }
    };

    const dados = state.dados;
    const xFim = W - MARGEM;
    const linhaEmBranco = (x1, x2, y) => {
      ctx.beginPath(); ctx.moveTo(x1, y + 0.6 * pt); ctx.lineTo(x2, y + 0.6 * pt); ctx.stroke();
    };
    const desenharSeg = (s, x, y) => {
      if (s[0] === 'b' || s[0] === 't') {
        ctx.font = s[0] === 'b' ? fontB(fs) : fontR(fs);
        ctx.fillText(s[1], x, y);
      } else if (s[0] === 'ln') {
        linhaEmBranco(x, x + s[1] * fs, y);
      } else if (s[0] === 'box') {
        const lado = CAIXA_EM * fs;
        const topo = y + 0.5 * pt - lado;
        ctx.strokeRect(x, topo, lado, lado);
        if (dados.conservacao === s[1]) {
          const p = lado * 0.2;
          ctx.beginPath();
          ctx.moveTo(x + p, topo + p); ctx.lineTo(x + lado - p, topo + lado - p);
          ctx.moveTo(x + p, topo + lado - p); ctx.lineTo(x + lado - p, topo + p);
          ctx.stroke();
        }
      } else if (s[0] === 'campo') {
        const largura = s[2] ? larguraSeg(s) : xFim - x;
        const valor = String(dados[s[1]] || '').trim();
        if (!valor) {
          if (!s[2]) { linhaEmBranco(x, xFim, y); return; }
          let xs = x;
          for (const sub of s[2]) { desenharSeg(sub, xs, y); xs += larguraSeg(sub); }
          return;
        }
        // Valor digitado sobre a linha; encolhe a fonte se não couber.
        let f = fs;
        const maxW = largura - 0.3 * fs;
        ctx.font = fontR(f);
        const w = ctx.measureText(valor).width;
        if (w > maxW && maxW > 0) f = Math.max(fs * 0.5, f * maxW / w);
        ctx.font = fontR(f);
        ctx.fillText(valor, x + 0.15 * fs, y);
        linhaEmBranco(x, x + largura, y);
      }
    };
    const maior = Math.max(...LINHAS.map((l) => l.seg.reduce((acc, s) => acc + larguraSeg(s), 0)));
    if (maior > AREA_W) fs *= AREA_W / maior;

    ctx.lineWidth = 0.6 * pt;
    LINHAS.forEach((linha, i) => {
      const cor = linha.destaque ? (cfg.cor_destaque || '#000000') : '#000000';
      ctx.fillStyle = cor;
      ctx.strokeStyle = cor;
      const y = corpoTopo + linhaH * (i + 0.5) + fs * 0.35;
      let x = MARGEM;
      for (const s of linha.seg) {
        desenharSeg(s, x, y);
        x += larguraSeg(s);
      }
    });
  }

  // ── Gerar PDF ───────────────────────────────────────────────────
  function statusMsg(texto, tipo) {
    const p = el('gerar-status');
    p.textContent = texto;
    p.className = 'status-msg' + (tipo ? ' ' + tipo : '');
  }

  el('gerar-pdf').addEventListener('click', async () => {
    const qtde = Number(el('qtde').value);
    if (!Number.isInteger(qtde) || qtde < 1) { statusMsg('Informe a quantidade de etiquetas.', 'erro'); return; }

    const btn = el('gerar-pdf');
    btn.disabled = true;
    statusMsg('Gerando PDF…');
    try {
      const resp = await fetch('/gerar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: state.config, qtde, dados: state.dados }),
      });
      if (!resp.ok) {
        const data = await resp.json().catch(() => ({}));
        throw new Error(data.erro || 'Falha ao gerar PDF');
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'etiquetas.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      statusMsg('PDF gerado com sucesso.', 'ok');
      carregarHistorico();
    } catch (e) {
      statusMsg(e.message, 'erro');
    } finally {
      btn.disabled = false;
    }
  });

  // ── Histórico ───────────────────────────────────────────────────
  async function carregarHistorico() {
    const wrap = el('historico-lista');
    try {
      const resp = await fetch('/historico');
      const lista = await resp.json();
      wrap.innerHTML = '';
      if (!lista.length) {
        wrap.innerHTML = '<p class="vazio">Nenhuma geração ainda.</p>';
        return;
      }
      lista.forEach((h) => {
        const item = document.createElement('div');
        item.className = 'historico-item';
        item.innerHTML = `
          <div class="linha1"><span>${h.data || ''}</span></div>
          <div class="resumo"></div>
          <div class="acoes">
            <a href="/historico/download/${encodeURIComponent(h.nome_arquivo || h.id)}">baixar</a>
            <button type="button" class="excluir">excluir</button>
          </div>`;
        item.querySelector('.resumo').textContent =
          `${h.etiquetas || 0} etiqueta(s)` + (h.produto ? ` · ${h.produto}` : '');
        item.querySelector('.excluir').addEventListener('click', async () => {
          await fetch(`/historico/${encodeURIComponent(h.id)}`, { method: 'DELETE' });
          carregarHistorico();
        });
        wrap.appendChild(item);
      });
    } catch (e) {
      wrap.innerHTML = '<p class="vazio">Não foi possível carregar o histórico.</p>';
    }
  }

  // ── Inicialização ───────────────────────────────────────────────
  async function init() {
    try {
      const resp = await fetch('/config/default');
      const cfg = await resp.json();
      state.config = { ...HARD_DEFAULT_CONFIG, ...cfg };
    } catch (e) {
      state.config = { ...HARD_DEFAULT_CONFIG };
    }
    bindConfigInputs();
    bindDadosInputs();
    preencherCamposConfig();
    renderPreview();
    carregarHistorico();
  }

  init();
})();
