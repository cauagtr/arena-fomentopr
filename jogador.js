// ════════════════════════════════════════════════════════════
// ARENA FOMENTO · celular de quem joga (sem login)
// entrada (código / link / QR) → cadastro → espera → perguntas → resultado
// ════════════════════════════════════════════════════════════
const J = { token: null, codigo: null, est: null, chave: '', offset: 0, ch: null, rtOk: false, loop: null, relogio: null, enviando: false, avisouFim: false }
const chaveToken = c => 'arena_tk_' + c
const agoraServidor = () => Date.now() + J.offset

function iniciar() {
  const p = new URLSearchParams(location.search)
  const cod = (p.get('s') || p.get('sala') || '').replace(/\D/g, '')
  if (cod) {
    const tk = ler(chaveToken(cod))
    if (tk) return entrarNoJogo(cod, tk)
    return telaSala(cod)
  }
  telaEntrada()
}

function moldura(html, { topo = true } = {}) {
  $('raiz').innerHTML = `<div class="jog">${topo ? `<div class="jog-topo"><span class="logo"><span class="logo-icone">⚡</span><span>Arena<b>Fomento</b></span></span><span id="topo-dir"></span></div>` : ''}<div class="jog-meio">${html}</div></div>`
}

// ── 1. entrada: código ou QR ──
function telaEntrada(aviso) {
  pararJogo()
  history.replaceState(null, '', location.pathname)
  let ultimo = null; try { ultimo = JSON.parse(ler('arena_ultimo') || 'null') } catch (e) {}
  moldura(`<div class="entrada">
      <div style="text-align:center;margin-bottom:6px"><span class="logo grande"><span class="logo-icone">⚡</span></span></div>
      <h1>Bora jogar?</h1>
      <p class="sub">Digite o código da sala que aparece na tela.</p>
    </div>
    ${aviso ? `<div class="aviso">${esc(aviso)}</div>` : ''}
    <form id="f-cod" autocomplete="off">
      <input id="cod" class="codigo-input" inputmode="numeric" pattern="[0-9 ]*" maxlength="7" placeholder="000000" aria-label="Código da sala" autofocus>
      <div id="c-msg" class="msg"></div>
      <button class="btn pri enorme cheio" id="c-ok" type="submit">Entrar na sala</button>
    </form>
    <div class="ou">ou</div>
    <button class="btn grande cheio" onclick="lerQR()">📷 Escanear o QR Code</button>
    ${ultimo && ler(chaveToken(ultimo.codigo)) ? `<button class="link" onclick="entrarNoJogo('${esc(ultimo.codigo)}', ler(chaveToken('${esc(ultimo.codigo)}')))">↩ Voltar para a sala ${esc(codigoBonito(ultimo.codigo))}</button>` : ''}`)
  const inp = $('cod')
  inp.oninput = () => { const d = inp.value.replace(/\D/g, '').slice(0, 6); inp.value = d.length > 3 ? d.slice(0, 3) + ' ' + d.slice(3) : d }
  $('f-cod').onsubmit = e => {
    e.preventDefault()
    const c = inp.value.replace(/\D/g, '')
    if (c.length !== 6) { $('c-msg').textContent = 'O código tem 6 números.'; $('c-msg').className = 'msg erro'; return }
    telaSala(c)
  }
}

// ── leitor de QR pela câmera ──
let _stream = null
async function lerQR() {
  abrirModal(`<h2>📷 Aponte para o QR Code</h2><div class="leitor"><video id="qr-v" playsinline muted></video><div class="mira"></div></div><p class="sub" id="qr-msg" style="margin-top:12px">Pedindo acesso à câmera…</p>`, { aoFechar: pararCamera })
  try {
    _stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
    const v = $('qr-v'); v.srcObject = _stream; await v.play(); $('qr-msg').textContent = 'Segure o celular parado em frente ao código.'
    let detector = null
    if ('BarcodeDetector' in window) { try { detector = new BarcodeDetector({ formats: ['qr_code'] }) } catch (e) {} }
    if (!detector && !window.jsQR) await carregarScript('assets/vendor/jsQR.js')
    const cv = document.createElement('canvas'), ctx = cv.getContext('2d', { willReadFrequently: true })
    const passo = async () => {
      if (!_stream || !$('qr-v')) return
      let texto = null
      try {
        if (detector) { const r = await detector.detect(v); if (r[0]) texto = r[0].rawValue }
        else if (v.videoWidth) {
          cv.width = v.videoWidth; cv.height = v.videoHeight; ctx.drawImage(v, 0, 0)
          const r = window.jsQR(ctx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, { inversionAttempts: 'dontInvert' }); if (r) texto = r.data
        }
      } catch (e) {}
      const cod = texto && codigoDoTexto(texto)
      if (cod) { navigator.vibrate && navigator.vibrate(60); fecharModal(); return telaSala(cod) }
      setTimeout(passo, 180)
    }
    passo()
  } catch (e) {
    $('qr-msg') && ($('qr-msg').innerHTML = 'Não consegui abrir a câmera. Você pode usar a <b>câmera do próprio celular</b> no QR Code, ou digitar o código.')
  }
}
function pararCamera() { if (_stream) { _stream.getTracks().forEach(t => t.stop()); _stream = null } }
function codigoDoTexto(t) {
  try { const u = new URL(t); const c = (u.searchParams.get('s') || u.searchParams.get('sala') || '').replace(/\D/g, ''); if (c.length === 6) return c } catch (e) {}
  const d = String(t).replace(/\D/g, ''); return d.length === 6 ? d : null
}
function carregarScript(src) { return new Promise((ok, erro) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = erro; document.head.appendChild(s) }) }

// ── 2. sala encontrada: nome, cidade e função ──
async function telaSala(codigo) {
  history.replaceState(null, '', '?s=' + codigo)
  moldura(`<div class="espera"><div class="grande-emoji">🔎</div><p class="sub">Procurando a sala ${esc(codigoBonito(codigo))}…</p></div>`)
  let info
  try { info = await rpcPublico('jg_sala_info', { p_codigo: codigo }) }
  catch (e) { return telaEntrada('Sem conexão com a sala agora. Confira a internet e tente de novo.') }
  if (info.erro) return telaEntrada(info.erro)
  if (!info.aceita) return telaEntrada(info.fase === 'fim' ? 'Essa partida já terminou.' : 'Essa partida já começou e a sala está fechada para novas pessoas.')
  const nome = ler('arena_nome') || '', cidade = ler('arena_cidade') || '', funcao = ler('arena_funcao') || ''
  moldura(`<div class="cartao-e sala-card">
      <div class="emoji">🎮</div>
      <div class="chip">Sala ${esc(codigoBonito(info.codigo))}</div>
      <h2>${esc(info.nome)}</h2>
      <p class="sub" style="margin:0">${esc(info.jogo)} · ${info.perguntas} perguntas</p>
      <div style="margin-top:12px"><span class="contador-pessoas"><span class="ponto-vivo"></span>${info.jogadores} ${info.jogadores === 1 ? 'pessoa já entrou' : 'pessoas já entraram'}</span></div>
    </div>
    <form id="f-ent" autocomplete="on">
      <label>Seu nome<input id="e-nome" maxlength="40" autocomplete="name" placeholder="Como quer aparecer no ranking" value="${esc(nome)}" required></label>
      ${info.pede_cidade ? `<label>Sua cidade<input id="e-cid" maxlength="60" autocomplete="address-level2" placeholder="Ex.: Londrina" value="${esc(cidade)}" required></label>` : ''}
      ${info.funcoes.length ? `<label style="margin-bottom:6px">Sua função</label><div class="funcoes" id="e-fun">${info.funcoes.map(f => `<button type="button" class="${f === funcao ? 'on' : ''}" data-f="${esc(f)}">${esc(f)}</button>`).join('')}</div>` : ''}
      <div id="e-msg" class="msg" style="margin-top:12px"></div>
      <button class="btn pri enorme cheio" id="e-ok" type="submit" style="margin-top:12px">Entrar na sala 🚀</button>
      <button class="link" type="button" style="width:100%" onclick="telaEntrada()">Não é essa sala</button>
    </form>`)
  let fn = info.funcoes.includes(funcao) ? funcao : ''
  document.querySelectorAll('#e-fun button').forEach(b => b.onclick = () => { fn = b.dataset.f; document.querySelectorAll('#e-fun button').forEach(x => x.classList.toggle('on', x === b)) })
  $('f-ent').onsubmit = async e => {
    e.preventDefault()
    const msg = t => { $('e-msg').textContent = t; $('e-msg').className = 'msg erro' }
    const n = $('e-nome').value.trim(), c = $('e-cid') ? $('e-cid').value.trim() : ''
    if (n.length < 2) return msg('Escreva o seu nome.')
    if (info.pede_cidade && c.length < 2) return msg('Escreva a sua cidade.')
    if (info.funcoes.length && !fn) return msg('Escolha a sua função.')
    $('e-ok').disabled = true
    try {
      const r = await rpcPublico('jg_entrar', { p_codigo: codigo, p_nome: n, p_cidade: c, p_funcao: fn })
      guardar('arena_nome', n); guardar('arena_cidade', c); guardar('arena_funcao', fn)
      guardar(chaveToken(r.codigo), r.token); guardar('arena_ultimo', JSON.stringify({ codigo: r.codigo }))
      SOM.pop(); entrarNoJogo(r.codigo, r.token)
    } catch (er) { msg(er.message); $('e-ok').disabled = false }
  }
}

// ── 3. o jogo ──
function entrarNoJogo(codigo, token) {
  pararJogo()
  J.codigo = codigo; J.token = token; J.chave = ''; J.est = null
  history.replaceState(null, '', '?s=' + codigo)
  moldura(`<div class="espera"><div class="grande-emoji">⚡</div><p class="sub">Conectando…</p></div>`)
  J.ch = canalSala(codigo, () => setTimeout(buscar, Math.random() * 700), ok => { J.rtOk = ok })
  buscar()
  const ciclo = () => { J.loop = setTimeout(async () => { await buscar(); ciclo() }, J.rtOk ? 12000 : 2500) }
  ciclo()
  J.relogio = setInterval(tique, 200)
  document.onvisibilitychange = () => { if (!document.hidden) buscar() }
}
function pararJogo() {
  clearTimeout(J.loop); clearInterval(J.relogio); J.loop = J.relogio = null
  if (J.ch) { try { J.ch.unsubscribe() } catch (e) {} J.ch = null }
  document.onvisibilitychange = null
}
let _buscando = false
async function buscar() {
  if (!J.token || _buscando) return
  _buscando = true
  try {
    const t0 = Date.now()
    const e = await rpcPublico('jg_estado', { p_token: J.token })
    const t1 = Date.now()
    if (e.erro === 'sem_jogador') { apagar(chaveToken(J.codigo)); return telaEntrada('Você saiu dessa sala. Entre de novo pelo código.') }
    if (e.erro === 'removido') { pararJogo(); apagar(chaveToken(J.codigo)); return moldura(`<div class="espera"><div class="grande-emoji">🚪</div><h2>Você saiu da sala</h2><p class="sub">Quem está apresentando tirou você da sala “${esc(e.sala)}”. Se foi engano, entre de novo.</p><button class="btn pri grande cheio" onclick="telaEntrada()">Entrar de novo</button></div>`) }
    if (e.sala && e.sala.agora) J.offset = new Date(e.sala.agora).getTime() - (t0 + t1) / 2
    J.est = e; desenhar()
  } catch (er) {
    const d = $('topo-dir'); if (d) d.innerHTML = '<span class="chip" style="background:rgba(229,72,77,.3)">sem conexão…</span>'
  } finally { _buscando = false }
}
function desenhar() {
  const e = J.est, s = e.sala
  const chave = [s.fase, s.idx, e.minha ? e.minha.opcao : '-', s.versao].join('|')
  const d = $('topo-dir')
  if (d) d.innerHTML = `<span class="chip"><span class="ponto-vivo"></span>${esc(primeiroNome(e.eu.nome))}</span>`
  if (chave === J.chave) return atualizarVivos()
  const antes = J.chave; J.chave = chave
  if (s.fase === 'lobby') return telaEspera()
  if (s.fase === 'pergunta') return e.minha ? telaEnviada() : telaPergunta()
  if (s.fase === 'encerrada') return telaTempoAcabou()
  if (s.fase === 'revelada') return telaRevelada(antes)
  if (s.fase === 'fim') return telaFim()
  if (s.fase === 'fechada') { pararJogo(); apagar(chaveToken(J.codigo)); return moldura(`<div class="espera"><div class="grande-emoji">👋</div><h2>Sala encerrada</h2><p class="sub">Obrigado por jogar!</p><button class="btn grande cheio" onclick="telaEntrada()">Entrar em outra sala</button></div>`) }
}
function atualizarVivos() {
  const e = J.est
  const n = $('vivo-n'); if (n) n.textContent = e.jogadores
  const r = $('vivo-r'); if (r && e.pergunta) r.textContent = `${e.responderam} de ${e.jogadores} já responderam`
}
function cabecalhoPergunta() {
  const s = J.est.sala, p = J.est.pergunta
  return `<div class="faixa-info"><span>Pergunta ${s.idx + 1} de ${s.total}</span>${p.dobro ? '<span class="dobro">VALE DOBRO</span>' : ''}<span style="flex:1"></span><span class="tempo-num" id="t-num"></span></div>
    <div class="tempo-barra" id="t-barra"><i style="width:100%"></i></div>`
}

function telaEspera() {
  const e = J.est
  moldura(`<div class="espera">
      <div class="grande-emoji">🎉</div>
      <h1 style="font-size:34px">Você está dentro, ${esc(primeiroNome(e.eu.nome))}!</h1>
      <p class="sub">Sala <b>${esc(e.sala.nome)}</b> · ${esc(e.sala.jogo)}</p>
      <p><span class="contador-pessoas"><span class="ponto-vivo"></span><span id="vivo-n">${e.jogadores}</span>&nbsp;na sala</span></p>
    </div>
    <div class="cartao-e"><b>Como funciona</b><p class="sub" style="margin:6px 0 0">Olhe para a tela: quando o apresentador começar, a pergunta aparece aqui. Toque na resposta antes do tempo acabar. ${e.sala.bonus ? 'Quanto mais rápido acertar, mais pontos.' : ''}</p></div>
    <p class="sub" style="text-align:center;font-size:13px">${esc(e.eu.cidade)}${e.eu.funcao ? ' · ' + esc(e.eu.funcao) : ''}</p>`)
}
function telaPergunta() {
  const e = J.est, p = e.pergunta, mostrar = e.sala.mostrar_celular
  moldura(`${cabecalhoPergunta()}
    ${mostrar ? `<div class="p-enunciado">${md(p.enunciado)}</div>` : '<div class="olhe-tela">👀 Leia a pergunta na tela e escolha aqui</div>'}
    ${mostrar && p.imagem ? `<img class="p-img" src="${esc(p.imagem)}" alt="">` : ''}
    ${p.tem_video ? '<div class="olhe-tela">📺 Tem vídeo nessa pergunta: olhe para a tela</div>' : ''}
    <div class="alts" id="alts">${p.alternativas.map((t, i) => `<button class="alt" data-i="${i}"><span class="forma">${FORMAS[i]}<small>${LETRAS[i]}</small></span><span class="txt">${mostrar ? esc(t) : 'Alternativa ' + LETRAS[i]}</span></button>`).join('')}</div>
    <p class="sub" style="text-align:center;margin:0" id="vivo-r">${e.responderam} de ${e.jogadores} já responderam</p>`)
  document.querySelectorAll('#alts .alt').forEach(b => b.onclick = () => responder(+b.dataset.i))
  J.avisouFim = false; tique()
}
async function responder(i) {
  if (J.enviando) return
  const s = J.est.sala
  if (agoraServidor() > new Date(s.fim).getTime() + 1200) return toast('O tempo acabou!', true)
  J.enviando = true
  navigator.vibrate && navigator.vibrate(30)
  document.querySelectorAll('#alts .alt').forEach(b => { b.disabled = true; b.classList.toggle('escolhida', +b.dataset.i === i); b.classList.toggle('apagada', +b.dataset.i !== i) })
  $('alts').classList.add('travadas')
  try {
    const r = await rpcPublico('jg_responder', { p_token: J.token, p_idx: s.idx, p_opcao: i })
    if (!r.ok) toast(r.motivo, true)
    J.est.minha = r.ok ? { opcao: i } : J.est.minha
  } catch (er) { toast('Não consegui enviar: ' + er.message, true) }
  J.enviando = false
  J.chave = ''; await buscar()
}
function telaEnviada() {
  const e = J.est, p = e.pergunta, i = e.minha.opcao
  moldura(`${cabecalhoPergunta()}
    <div class="espera" style="margin-top:6px"><div class="grande-emoji">🤞</div><h2>Resposta enviada!</h2><p class="sub">Agora é torcer. A resposta certa aparece quando o tempo acabar.</p></div>
    <div class="alts travadas"><button class="alt escolhida" style="--cor:var(--${'abcdef'[i]})" disabled><span class="forma">${FORMAS[i]}<small>${LETRAS[i]}</small></span><span class="txt">${esc(p.alternativas[i])}</span></button></div>
    <p class="sub" style="text-align:center;margin:0" id="vivo-r">${e.responderam} de ${e.jogadores} já responderam</p>`)
  tique()
}
function telaTempoAcabou() {
  const e = J.est
  if (e.minha) {
    const i = e.minha.opcao
    moldura(`<div class="espera"><div class="grande-emoji">⏰</div><h2>Tempo esgotado!</h2><p class="sub">Você respondeu:</p></div>
      <div class="alts travadas"><button class="alt escolhida" style="--cor:var(--${'abcdef'[i]})" disabled><span class="forma">${FORMAS[i]}<small>${LETRAS[i]}</small></span><span class="txt">${esc(e.pergunta.alternativas[i])}</span></button></div>
      <p class="sub" style="text-align:center">Olhe para a tela: a resposta certa vem aí…</p>`)
  } else {
    moldura(`<div class="espera"><div class="grande-emoji">🐢</div><h2>Não deu tempo!</h2><p class="sub">Essa passou. Fique esperto na próxima: a resposta certa vem aí…</p></div>`)
  }
}
function telaRevelada(antes) {
  const e = J.est, rv = e.revelacao, p = e.pergunta, pos = e.posicao
  const tipo = !rv.respondi ? 'neutro' : rv.acertei ? 'acertou' : 'errou'
  const frasesOk = ['Mandou bem!', 'Na mosca!', 'Acertou!', 'É isso aí!', 'Show!']
  const frasesErr = ['Não foi dessa vez', 'Quase!', 'Passou perto', 'Errou, mas aprendeu']
  const fr = tipo === 'acertou' ? frasesOk[e.sala.idx % frasesOk.length] : tipo === 'errou' ? frasesErr[e.sala.idx % frasesErr.length] : 'Você não respondeu'
  moldura(`<div class="resultado ${tipo}">
      <div class="ico">${tipo === 'acertou' ? '🎯' : tipo === 'errou' ? '😬' : '🐢'}</div>
      <h2>${fr}</h2>
      ${tipo === 'acertou' ? `<div class="pts">+${rv.ganhei} ${rv.ganhei === 1 ? 'ponto' : 'pontos'}</div>` : ''}
    </div>
    ${tipo !== 'acertou' ? `<div class="alts travadas"><button class="alt certa" style="--cor:var(--${'abcdef'[rv.certa]})" disabled><span class="forma">${FORMAS[rv.certa]}<small>${LETRAS[rv.certa]}</small></span><span class="txt">${esc(p.alternativas[rv.certa])}</span></button></div>` : ''}
    ${rv.explicacao ? `<div class="explica"><b>Por quê?</b> ${md(rv.explicacao)}</div>` : ''}
    ${pos ? `<div class="minha-pos"><div><div class="sub" style="margin:0">Sua posição</div><div class="n">${pos.pos}º <span class="sub" style="font-size:16px">de ${e.jogadores}</span></div></div><div style="text-align:right"><div class="sub" style="margin:0">Pontos</div><div class="n">${pos.pontos}</div></div></div>` : ''}
    <p class="sub" style="text-align:center;margin:0">Aguarde a próxima pergunta…</p>`)
  if (antes) { if (tipo === 'acertou') { SOM.certo(); navigator.vibrate && navigator.vibrate([40, 60, 40]); confete(70) } else if (tipo === 'errou') { SOM.errado(); navigator.vibrate && navigator.vibrate(200) } }
}
function telaFim() {
  const e = J.est, pos = e.posicao, top = e.top || []
  const pod = [top[1], top[0], top[2]]
  moldura(`<div class="espera"><div class="grande-emoji">🏆</div><h1 style="font-size:36px">Fim de jogo!</h1></div>
    ${top.length ? `<div class="podio">${pod.map((r, k) => r ? `<div class="degrau p${[2, 1, 3][k]}"><div class="nome">${k === 1 ? '<span class="coroa">👑</span>' : ''}${esc(primeiroNome(r.nome))}</div><div class="bloco">${[2, 1, 3][k]}º<span>${r.pontos} pts</span></div></div>` : '<div></div>').join('')}</div>` : ''}
    ${pos ? `<div class="minha-pos"><div><div class="sub" style="margin:0">Você ficou em</div><div class="n">${pos.pos}º <span class="sub" style="font-size:16px">de ${e.jogadores}</span></div></div><div style="text-align:right"><div class="sub" style="margin:0">${pos.acertos} ${pos.acertos === 1 ? 'acerto' : 'acertos'}</div><div class="n">${pos.pontos} pts</div></div></div>` : ''}
    <p class="sub" style="text-align:center">Valeu por jogar, ${esc(primeiroNome(e.eu.nome))}! 👏</p>`)
  if (pos && pos.pos <= 3) confete(160)
}

// relógio local (sincronizado com o servidor)
function tique() {
  const e = J.est; if (!e || e.sala.fase !== 'pergunta') return
  const fim = new Date(e.sala.fim).getTime(), ini = new Date(e.sala.inicio).getTime()
  const resta = Math.max(0, fim - agoraServidor()), tot = Math.max(1, fim - ini)
  const n = $('t-num'), b = $('t-barra')
  if (n) { n.textContent = Math.ceil(resta / 1000) + 's'; n.classList.toggle('urgente', resta <= 5000 && resta > 0) }
  if (b) { b.firstElementChild.style.width = (resta / tot * 100) + '%'; b.classList.toggle('urgente', resta <= 5000) }
  if (resta <= 0 && !J.avisouFim) { J.avisouFim = true; setTimeout(() => { J.chave = ''; buscar() }, 900) }
}

iniciar()
