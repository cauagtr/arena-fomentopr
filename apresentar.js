// ════════════════════════════════════════════════════════════
// ARENA FOMENTO · quem apresenta
// cria a sala → QR/link/código → lobby ao vivo → rodadas → pódio
// Funciona no celular (para comandar) e no notebook/projetor (telão).
// ════════════════════════════════════════════════════════════
const A = { perfil: null, nome: '', cfg: {}, jogos: [], salaId: null, p: null, chave: '', ch: null, loop: null, relogio: null, offset: 0, ultimoSeg: null, encerrando: false, nJog: 0, form: {} }
const agoraSrv = () => Date.now() + A.offset

async function iniciar() {
  if (!SESSAO) return telaLogin({ titulo: 'Área do apresentador', subtitulo: 'Entre para criar uma sala e comandar o jogo.', aoEntrar: iniciar })
  let pf
  try { pf = await perfilAtual() } catch (e) { return telaLogin({ titulo: 'Área do apresentador', subtitulo: 'Entre de novo para continuar.', aoEntrar: iniciar }) }
  if (!pf.perfil) return moldura(pf.pendente
    ? `<div class="cartao-e" style="max-width:520px;margin:40px auto;text-align:center"><div style="font-size:48px">⏳</div><h2>Esperando aprovação</h2><p class="sub">Sua conta <b>${esc(SESSAO.email)}</b> foi criada. Assim que o admin da Arena aprovar, você consegue criar salas.</p><button class="btn" onclick="location.reload()">Já aprovaram? Atualizar</button> <button class="btn" onclick="sair()">Sair</button></div>`
    : `<div class="cartao-e" style="max-width:520px;margin:40px auto;text-align:center"><div style="font-size:48px">🔒</div><h2>Sua conta ainda não tem acesso</h2><p class="sub">Peça ao admin da Arena para liberar <b>${esc(SESSAO.email)}</b> como apresentador.</p><button class="btn" onclick="sair()">Sair</button></div>`)
  if (pf.trocar) return telaSenhaNova(iniciar)
  A.perfil = pf.perfil; A.nome = pf.nome
  const id = new URLSearchParams(location.search).get('sala')
  if (id) return abrirSala(id)
  telaInicio()
}

function moldura(corpo, { topo = '' } = {}) {
  $('raiz').innerHTML = `<div class="ap">
    <div class="ap-topo">
      <span class="logo"><span class="logo-icone">⚡</span><span class="so-grande">Arena<b>Fomento</b></span></span>
      ${topo}<span class="esp"></span>
      <button class="btn btn-ico" id="b-som" title="Som" onclick="this.textContent = SOM.alternar() ? '🔊' : '🔇'">${SOM.ligado ? '🔊' : '🔇'}</button>
      <button class="btn btn-ico so-grande" title="Tela cheia" onclick="telaCheia()">⛶</button>
      <button class="btn btn-ico" title="Menu" onclick="menuConta()">☰</button>
    </div>
    <div class="ap-corpo">${corpo}</div></div>`
}
function telaCheia() { const d = document.documentElement; if (!document.fullscreenElement) (d.requestFullscreen || d.webkitRequestFullscreen || (() => {})).call(d); else document.exitFullscreen && document.exitFullscreen() }
function menuConta() {
  abrirModal(`<h2>${esc(A.nome)}</h2><p class="sub">${esc(SESSAO.email)} · ${A.perfil === 'admin' ? 'Admin' : 'Apresentador'}</p>
    <div style="display:grid;gap:8px">
      <button class="btn cheio" onclick="fecharModal();sairDaSala()">🏠 Início (criar outra sala)</button>
      ${A.perfil === 'admin' ? '<a class="btn cheio" href="admin.html">⚙️ Painel admin</a>' : ''}
      <button class="btn cheio" onclick="modalTrocarSenha()">🔑 Trocar senha</button>
      <button class="btn cheio" onclick="sair()">Sair</button>
    </div>`)
}

// ════════ INÍCIO: criar sala ════════
async function telaInicio() {
  pararSala()
  history.replaceState(null, '', location.pathname)
  moldura('<p class="sub">Carregando…</p>')
  try {
    const [cfg, jogos, salas] = await Promise.all([
      api('jg_config?select=dados&id=eq.1'),
      api('jg_jogos?select=id,titulo,emoji,descricao,publico,jg_perguntas(count)&ativo=eq.true&jg_perguntas.ativa=eq.true&order=titulo'),
      api(`jg_salas?select=id,codigo,nome,jogo_titulo,fase,criada_em&criada_por=eq.${encodeURIComponent(SESSAO.email)}&fase=neq.fechada&criada_em=gte.${new Date(Date.now() - 864e5).toISOString()}&order=criada_em.desc&limit=5`),
    ])
    A.cfg = (cfg[0] && cfg[0].dados) || {}
    A.jogos = jogos.map(j => ({ ...j, n: (j.jg_perguntas && j.jg_perguntas[0] && j.jg_perguntas[0].count) || 0 })).filter(j => j.n > 0)
    const c = A.cfg
    A.form = { jogo: A.jogos[0] && A.jogos[0].id, nome: '', tempo: c.tempo_padrao || 20, pontos: c.pontos_padrao || 1, bonus: false, aleatoria: false, limite: 0, depois: !!c.permite_entrar_depois, celular: c.mostrar_pergunta_celular !== false }
    desenharInicio(salas)
  } catch (e) { moldura(`<div class="aviso">Não consegui carregar: ${esc(e.message)}</div>`) }
}
function desenharInicio(salas) {
  const c = A.cfg, f = A.form
  const flexT = c.tempo_flexivel !== false, flexP = c.pontos_flexivel !== false, podeBonus = c.bonus_rapidez_permitido !== false
  moldura(`
    <h1>Olá, ${esc(primeiroNome(A.nome))}! 👋</h1>
    <p class="sub">Escolha o jogo, ajuste as regras e crie a sala. O QR Code aparece em seguida.</p>
    ${salas.length ? `<div class="cartao-e" style="margin:18px 0"><b>Suas salas abertas</b><div class="salas-hoje" style="margin-top:10px">${salas.map(s => `
      <div class="sala-li"><div class="q"><b>${esc(s.nome)}</b><small>${esc(s.jogo_titulo)} · código ${codigoBonito(s.codigo)} · ${dataHoraBR(s.criada_em)} · ${({ lobby: 'esperando', pergunta: 'em jogo', encerrada: 'em jogo', revelada: 'em jogo', fim: 'terminou' })[s.fase] || s.fase}</small></div>
      <button class="btn p pri" onclick="abrirSala('${s.id}')">Abrir</button></div>`).join('')}</div></div>` : ''}
    <div class="grade-2" style="margin-top:18px">
      <div class="cartao-e">
        <h3>1. Escolha o jogo</h3>
        ${A.jogos.length ? `<div class="jogos-lista" id="jogos">${A.jogos.map(j => `<button class="jogo-op ${j.id === f.jogo ? 'on' : ''}" data-id="${j.id}"><span class="em">${esc(j.emoji)}</span><span><b>${esc(j.titulo)}</b><small>${j.n} perguntas · ${esc(j.publico)}</small></span></button>`).join('')}</div>`
          : '<div class="aviso">Nenhum jogo com perguntas ativas. Peça ao admin para criar um.</div>'}
      </div>
      <div class="cartao-e">
        <h3>2. Regras da sala</h3>
        <label>Nome da sala <span class="dica">(aparece no celular de quem entra)</span><input id="f-nome" maxlength="80" placeholder="Ex.: Encontro de Agentes · Londrina" value="${esc(f.nome)}"></label>
        <div class="ajuste"><div class="q"><b>⏱️ Tempo por pergunta</b><small>${flexT ? `de ${c.tempo_min || 5} a ${c.tempo_max || 120} segundos` : 'definido pelo admin'}</small></div>
          <div style="display:flex;align-items:center;gap:10px;flex:1;max-width:260px">${flexT ? `<input type="range" id="f-tempo" min="${c.tempo_min || 5}" max="${c.tempo_max || 120}" step="5" value="${f.tempo}">` : ''}<span class="num-grande" id="f-tempo-v">${flexT ? f.tempo : c.tempo_padrao || 20}s</span></div></div>
        <div class="ajuste"><div class="q"><b>⭐ Pontos por acerto</b><small>${flexP ? 'você escolhe' : 'definido pelo admin'}</small></div>
          ${flexP ? `<input type="number" id="f-pontos" min="1" max="10000" value="${f.pontos}" style="max-width:110px;text-align:center;font-weight:800">` : `<span class="num-grande">${c.pontos_padrao || 1}</span>`}</div>
        ${podeBonus ? `<div class="ajuste"><div class="q"><b>⚡ Bônus de rapidez</b><small>quem acerta mais rápido ganha mais (até o valor cheio)</small></div><label class="troca"><input type="checkbox" id="f-bonus" ${f.bonus ? 'checked' : ''}><span></span></label></div>` : ''}
        <div class="ajuste"><div class="q"><b>🔀 Perguntas em ordem aleatória</b></div><label class="troca"><input type="checkbox" id="f-aleat" ${f.aleatoria ? 'checked' : ''}><span></span></label></div>
        <div class="ajuste"><div class="q"><b>🔢 Quantas perguntas</b><small>0 = todas do jogo</small></div><input type="number" id="f-limite" min="0" max="200" value="${f.limite}" style="max-width:110px;text-align:center;font-weight:800"></div>
        <div class="ajuste"><div class="q"><b>🚪 Deixar entrar depois de começar</b><small>quem chegar atrasado ainda joga</small></div><label class="troca"><input type="checkbox" id="f-depois" ${f.depois ? 'checked' : ''}><span></span></label></div>
        <div class="ajuste"><div class="q"><b>📱 Mostrar a pergunta no celular</b><small>desligado: o celular mostra só as letras (todos olham a tela)</small></div><label class="troca"><input type="checkbox" id="f-cel" ${f.celular ? 'checked' : ''}><span></span></label></div>
        <button class="btn pri enorme cheio" id="f-criar" style="margin-top:16px" ${A.jogos.length ? '' : 'disabled'}>Criar sala e mostrar QR Code</button>
      </div>
    </div>`)
  document.querySelectorAll('#jogos .jogo-op').forEach(b => b.onclick = () => { f.jogo = +b.dataset.id; document.querySelectorAll('#jogos .jogo-op').forEach(x => x.classList.toggle('on', x === b)) })
  if ($('f-tempo')) $('f-tempo').oninput = e => { f.tempo = +e.target.value; $('f-tempo-v').textContent = f.tempo + 's' }
  $('f-criar').onclick = criarSala
}
async function criarSala() {
  const f = A.form
  if (!f.jogo) return toast('Escolha um jogo.', true)
  const cfg = { tempo: f.tempo, pontos: $('f-pontos') ? +$('f-pontos').value || 1 : undefined, bonus: !!($('f-bonus') && $('f-bonus').checked), aleatoria: $('f-aleat').checked,
    limite: Math.max(0, +$('f-limite').value || 0), trancar: !$('f-depois').checked, mostrar_celular: $('f-cel').checked }
  $('f-criar').disabled = true
  try { const r = await rpc('jg_criar_sala', { p_jogo: f.jogo, p_nome: $('f-nome').value, p_config: cfg }); abrirSala(r.id) }
  catch (e) { toast(e.message, true); $('f-criar').disabled = false }
}

// ════════ SALA ════════
function pararSala() { clearTimeout(A.loop); clearInterval(A.relogio); A.loop = A.relogio = null; if (A.ch) { try { A.ch.unsubscribe() } catch (e) {} A.ch = null } A.salaId = null; A.p = null; A.chave = '' }
function sairDaSala() { telaInicio() }
async function abrirSala(id) {
  pararSala()
  A.salaId = id; A.nJog = -1
  history.replaceState(null, '', '?sala=' + id)
  moldura('<p class="sub">Abrindo a sala…</p>')
  await atualizar()
  if (!A.p) return
  A.ch = canalSala(A.p.sala.codigo, () => {}, () => {})
  const ciclo = () => { A.loop = setTimeout(async () => { await atualizar(); ciclo() }, A.p && A.p.sala.fase === 'pergunta' ? 1000 : A.p && A.p.sala.fase === 'lobby' ? 1800 : 3000) }
  ciclo()
  A.relogio = setInterval(tique, 200)
}
let _atualizando = false
async function atualizar() {
  if (!A.salaId || _atualizando) return
  _atualizando = true
  try {
    const t0 = Date.now(); const p = await rpc('jg_painel', { p_sala: A.salaId }); const t1 = Date.now()
    A.offset = new Date(p.sala.agora).getTime() - (t0 + t1) / 2
    A.p = p; desenharSala()
  } catch (e) {
    if (!A.p) { moldura(`<div class="aviso">${esc(e.message)}</div><p><button class="btn" onclick="telaInicio()">Voltar</button></p>`); pararSala() }
    else toast('Conexão instável… tentando de novo', true)
  } finally { _atualizando = false }
}
async function acao(nome, arg = {}) {
  try { await rpc('jg_acao', { p_sala: A.salaId, p_acao: nome, p_arg: arg }); avisarSala(A.ch, { t: Date.now() }); A.chave = ''; await atualizar() }
  catch (e) { toast(e.message, true) }
}
function topoSala() {
  const s = A.p.sala
  return `<span class="cod-mini" title="Código da sala">${codigoBonito(s.codigo)}</span><span class="so-grande sub" style="margin:0">${esc(s.nome)}</span>`
}
function desenharSala() {
  const s = A.p.sala
  const chave = [s.fase, s.idx, s.versao].join('|')
  if (chave === A.chave) return vivo()
  const antes = A.chave; A.chave = chave
  if (s.fase === 'lobby') return telaLobby()
  if (['pergunta', 'encerrada', 'revelada'].includes(s.fase)) return telaRodada(antes)
  if (s.fase === 'fim') return telaFim(antes)
  if (s.fase === 'fechada') { pararSala(); return moldura(`<div class="cartao-e" style="max-width:520px;margin:40px auto;text-align:center"><div style="font-size:48px">👋</div><h2>Sala encerrada</h2><p class="sub">Os resultados ficam guardados no painel admin.</p><button class="btn pri grande" onclick="telaInicio()">Criar outra sala</button></div>`) }
}
function vivo() {
  const p = A.p, s = p.sala
  if (s.fase === 'lobby') {
    if (p.jogadores.length !== A.nJog) { if (p.jogadores.length > A.nJog && A.nJog >= 0) SOM.pop(); A.nJog = p.jogadores.length; listaPessoas() }
    return
  }
  if (s.fase === 'pergunta' || s.fase === 'encerrada') {
    const tot = Math.max(1, p.responderam)
    ;(p.contagem || []).forEach((n, i) => { const c = $('conta-' + i); if (c) c.textContent = n; const b = $('barra-' + i); if (b) b.style.width = (n / tot * 100) + '%' })
    const r = $('resp-n'); if (r) r.textContent = `${p.responderam}/${p.ativos}`
  }
}

// ── lobby: QR + quem entrou ──
function telaLobby() {
  const s = A.p.sala, link = URL_JOGAR() + '?s=' + s.codigo
  let svg = ''
  try { const q = qrcode(0, 'M'); q.addData(link); q.make(); svg = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true }) } catch (e) { svg = '<p>QR indisponível</p>' }
  moldura(`<div class="lobby">
      <div class="qr-caixa">
        ${svg}
        <div class="rot">Código da sala</div>
        <div class="codigo">${codigoBonito(s.codigo)}</div>
        <div class="url">${esc(link.replace(/^https?:\/\//, ''))}</div>
        <div class="acoes"><button class="btn p" onclick="copiarLink()">📋 Copiar link</button>${navigator.share ? '<button class="btn p" onclick="compartilhar()">📤 Enviar</button>' : ''}</div>
      </div>
      <div>
        <div class="faixa-info"><span>🎮 ${esc(s.jogo)}</span><span>· ${s.total} perguntas</span><span>· ⏱️ ${s.config.tempo}s</span><span>· ⭐ ${s.config.pontos} ${s.config.pontos == 1 ? 'ponto' : 'pontos'}${s.config.bonus ? ' + rapidez' : ''}</span></div>
        <h1 style="margin:6px 0 2px">${esc(s.nome)}</h1>
        <p class="sub">Aponte a câmera para o QR Code, ou entre no site e digite o código.</p>
        <div style="display:flex;align-items:flex-end;gap:14px;margin:18px 0 12px"><span class="contagem-grande" id="n-pessoas">0</span><span class="sub" style="font-size:18px;margin-bottom:8px">na sala <span class="ponto-vivo" style="display:inline-block;margin-left:6px"></span></span></div>
        <div class="pessoas" id="pessoas"></div>
        <div style="margin-top:22px;display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn verde enorme" id="b-comecar" onclick="comecar()">Todos na sala? Começar ▶</button>
        </div>
      </div>
    </div>`, { topo: topoSala() })
  A.nJog = A.p.jogadores.length; listaPessoas()
}
function listaPessoas() {
  const js = A.p.jogadores, el = $('pessoas'); if (!el) return
  $('n-pessoas').textContent = js.length
  el.innerHTML = js.length ? js.map(j => `<span class="pessoa"><span><b>${esc(j.nome)}</b><br><small>${esc([j.cidade, j.funcao].filter(Boolean).join(' · '))}</small></span><button class="x" title="Tirar da sala" onclick="remover('${j.id}', '${esc(j.nome).replace(/'/g, '')}')">✕</button></span>`).join('')
    : '<p class="sub">Esperando a primeira pessoa entrar… 👀</p>'
  const b = $('b-comecar'); if (b) b.disabled = !js.length
}
async function remover(id, nome) { if (await confirmar('Tirar da sala?', `<b>${esc(nome)}</b> sai da sala e do ranking.`, 'Tirar', true)) acao('remover', { jogador: id }) }
function copiarLink() { const l = URL_JOGAR() + '?s=' + A.p.sala.codigo; navigator.clipboard.writeText(l).then(() => toast('✓ Link copiado'), () => toast(l)) }
function compartilhar() { const s = A.p.sala; navigator.share({ title: 'Arena Fomento', text: `Entre na sala “${s.nome}” (código ${codigoBonito(s.codigo)})`, url: URL_JOGAR() + '?s=' + s.codigo }).catch(() => {}) }
async function comecar() {
  const p = A.p, s = p.sala
  if (!p.jogadores.length) return toast('Ninguém entrou ainda.', true)
  const ok = await confirmar('Todos estão na sala?', `<b>${p.jogadores.length}</b> ${p.jogadores.length === 1 ? 'pessoa está' : 'pessoas estão'} na sala. ${s.config.trancar ? 'Depois de começar, <b>ninguém mais entra</b>.' : 'Quem chegar depois ainda pode entrar.'}<br><br>A primeira pergunta aparece na hora em todos os celulares.`, 'Começar agora ▶')
  if (ok) { SOM.revela(); acao('comecar') }
}

// ── rodada: pergunta, contagem, revelação ──
function telaRodada(antes) {
  const p = A.p, s = p.sala, q = p.pergunta, rev = s.fase === 'revelada'
  const certa = q.alternativas.findIndex(a => a.correta)
  const tot = Math.max(1, p.responderam)
  const ultima = s.idx + 1 >= s.total
  const media = q.video ? `<div class="media-telao">${htmlVideo(q.video, s.fase === 'pergunta' && !antes.startsWith('pergunta|' + s.idx))}</div>` : q.imagem ? `<div class="media-telao"><img src="${esc(q.imagem)}" alt=""></div>` : ''
  moldura(`<div class="telao">
      <div>
        <div class="faixa-info"><span>Pergunta ${s.idx + 1} de ${s.total}</span>${q.dobro ? '<span class="dobro">VALE DOBRO</span>' : ''}</div>
        <div class="telao-enun">${md(q.enunciado)}</div>
        ${media}
        <div class="alts">${q.alternativas.map((a, i) => `
          <div class="alt ${rev ? (i === certa ? 'certa' : 'apagada') : ''}"><span class="forma">${FORMAS[i]}<small>${LETRAS[i]}</small></span><span class="txt">${esc(a.texto)}</span>
            <span class="conta" id="conta-${i}" title="quantas pessoas escolheram">${(p.contagem || [])[i] || 0}</span><span class="barra" id="barra-${i}" style="width:${((p.contagem || [])[i] || 0) / tot * 100}%"></span></div>`).join('')}</div>
        ${rev && q.explicacao ? `<div class="explica" style="margin-top:16px;font-size:18px"><b>Por quê?</b> ${md(q.explicacao)}</div>` : ''}
        ${rev ? `<div style="margin-top:16px"><b>✅ Acertaram (${p.acertaram.length} de ${p.ativos})</b><div class="acertaram" style="margin-top:8px">${p.acertaram.length ? p.acertaram.map(a => `<span>${esc(a.nome)} <small>+${a.pontos}</small></span>`).join('') : '<span style="background:rgba(255,255,255,.08);border-color:var(--linha-e);color:#fff">Ninguém acertou essa 😅</span>'}</div></div>` : ''}
      </div>
      <div class="lado">
        ${rev ? '' : `<div class="relogio" id="relogio"><svg viewBox="0 0 180 180"><circle class="fundo" cx="90" cy="90" r="78"/><circle class="arco" id="arco" cx="90" cy="90" r="78" stroke-dasharray="490" stroke-dashoffset="0"/></svg><div class="n" id="rel-n"></div></div>`}
        <div class="cartao-e" style="text-align:center;padding:14px"><div class="sub" style="margin:0">Responderam</div><div class="contagem-grande" style="font-size:44px" id="resp-n">${p.responderam}/${p.ativos}</div></div>
        ${s.fase === 'pergunta' ? `<button class="btn enorme cheio" onclick="encerrarAgora()">⏹ Encerrar agora</button>` : ''}
        ${s.fase === 'encerrada' ? `<button class="btn pri enorme cheio" onclick="revelar()">Revelar resposta ✨</button>` : ''}
        ${rev ? `<div><b>🏆 Ranking</b><div class="rank" style="margin-top:8px">${p.ranking.slice(0, 8).map(r => `<div class="rank-li"><span class="pos">${r.pos}</span><span class="quem"><b>${esc(r.nome)}</b><small>${esc(r.cidade)}</small></span><span class="pt">${r.pontos}</span>${r.ganhou ? `<span class="ganho">+${r.ganhou}</span>` : ''}</div>`).join('')}</div></div>
          <button class="btn pri enorme cheio" onclick="proxima()">${ultima ? 'Ver resultado final 🏆' : 'Próxima pergunta →'}</button>` : ''}
      </div>
    </div>`, { topo: topoSala() })
  if (s.fase === 'pergunta') { A.ultimoSeg = null; A.encerrando = false; tique() }
  if (s.fase === 'encerrada' && antes.startsWith('pergunta|')) SOM.fim()
  if (rev && antes && !antes.startsWith('revelada|')) { SOM.revela(); if (p.acertaram.length) confete(80) }
  if (!rev) desenharRelogioParado()
}
function desenharRelogioParado() { if (A.p.sala.fase !== 'pergunta') { const n = $('rel-n'), r = $('relogio'), a = $('arco'); if (n) n.textContent = '⏰'; if (r) r.classList.add('fim'); if (a) a.style.strokeDashoffset = 490 } }
async function encerrarAgora() { if (await confirmar('Encerrar a pergunta agora?', 'Quem ainda não respondeu fica sem ponto nessa.', 'Encerrar')) acao('encerrar') }
function revelar() { acao('revelar') }
function proxima() { acao('proxima') }
function tique() {
  const p = A.p; if (!p || p.sala.fase !== 'pergunta') return
  const s = p.sala, fim = new Date(s.fim).getTime(), ini = new Date(s.inicio).getTime()
  const resta = Math.max(0, fim - agoraSrv()), seg = Math.ceil(resta / 1000)
  const n = $('rel-n'), a = $('arco'), r = $('relogio')
  if (n) n.textContent = seg
  if (a) a.style.strokeDashoffset = 490 * (1 - resta / Math.max(1, fim - ini))
  if (r) r.classList.toggle('urgente', resta <= 5000 && resta > 0)
  if (seg !== A.ultimoSeg && resta > 0) { A.ultimoSeg = seg; seg % 2 ? SOM.tic(seg <= 5) : SOM.tac(seg <= 5) }
  const todos = p.ativos > 0 && p.responderam >= p.ativos
  if ((resta <= 0 || todos) && !A.encerrando) { A.encerrando = true; setTimeout(() => acao('encerrar'), todos && resta > 0 ? 700 : 0) }
}

// ── final ──
function telaFim(antes) {
  const p = A.p, r = p.ranking, pod = [r[1], r[0], r[2]]
  moldura(`<div style="text-align:center"><div style="font-size:64px">🏆</div><h1>Resultado final</h1><p class="sub">${esc(p.sala.nome)} · ${esc(p.sala.jogo)} · ${p.ativos} participantes</p></div>
    <div class="podio" style="max-width:640px;margin:20px auto">${pod.map((x, k) => x ? `<div class="degrau p${[2, 1, 3][k]}"><div class="nome" style="font-size:18px">${k === 1 ? '<span class="coroa">👑</span>' : ''}${esc(x.nome)}</div><div class="bloco">${[2, 1, 3][k]}º<span>${x.pontos} pts · ${esc(x.cidade)}</span></div></div>` : '<div></div>').join('')}</div>
    <div style="max-width:720px;margin:0 auto"><div class="rank">${r.map(x => `<div class="rank-li"><span class="pos">${x.pos}</span><span class="quem"><b>${esc(x.nome)}</b><small>${esc([x.cidade, x.funcao].filter(Boolean).join(' · '))} · ${x.acertos} ${x.acertos === 1 ? 'acerto' : 'acertos'}</small></span><span class="pt">${x.pontos}</span></div>`).join('')}</div>
    <div class="acoes" style="justify-content:center;margin-top:22px"><button class="btn grande" onclick="baixarCSV()">⬇️ Baixar resultado</button><button class="btn perigo grande" onclick="fecharSala()">Encerrar sala</button></div></div>`, { topo: topoSala() })
  if (antes) { SOM.revela(); confete(220) }
}
function baixarCSV() {
  const p = A.p, linhas = [['Posição', 'Nome', 'Cidade', 'Função', 'Pontos', 'Acertos']].concat(p.ranking.map(r => [r.pos, r.nome, r.cidade, r.funcao, r.pontos, r.acertos]))
  const csv = '﻿' + linhas.map(l => l.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\n')
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = `arena-${p.sala.codigo}-${norm(p.sala.nome).replace(/[^a-z0-9]+/g, '-')}.csv`; a.click()
}
async function fecharSala() { if (await confirmar('Encerrar a sala?', 'O código para de funcionar. O resultado fica salvo no painel admin.', 'Encerrar', true)) acao('fechar') }

iniciar()
