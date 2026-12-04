// ════════════════════════════════════════════════════════════
// ARENA FOMENTO · base comum (jogador, apresentador e admin)
// ════════════════════════════════════════════════════════════
const SUPABASE_URL = 'https://byvqsjhslfdblmiymksf.supabase.co'
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ5dnFzamhzbGZkYmxtaXlta3NmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzMTI1OTIsImV4cCI6MjA5MTg4ODU5Mn0.DcwRiV_CePS4KmOG9I7SmqMl83pLQthNvNYQClLdL_4'
const BUCKET = 'arena-midia'
const CHAVE_SESSAO = 'arena_sessao'

// ── utilidades ──
const $ = id => document.getElementById(id)
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const md = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>')
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const dataHoraBR = d => d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'
const primeiroNome = n => String(n || '').trim().split(/\s+/)[0] || ''
const dormir = ms => new Promise(r => setTimeout(r, ms))
function guardar(k, v) { try { localStorage.setItem(k, v) } catch (e) {} }
function ler(k) { try { return localStorage.getItem(k) } catch (e) { return null } }
function apagar(k) { try { localStorage.removeItem(k) } catch (e) {} }
const codigoBonito = c => String(c || '').replace(/^(\d{3})(\d{3})$/, '$1 $2')
const LETRAS = ['A', 'B', 'C', 'D', 'E', 'F']
const FORMAS = ['▲', '◆', '●', '■', '★', '⬟']
const URL_JOGAR = () => location.origin + location.pathname.replace(/[^/]*$/, '')

// ── avisos e janelas ──
function toast(msg, erro) {
  let el = $('toast')
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el) }
  el.textContent = msg
  el.className = 'mostrar' + (erro ? ' erro' : '')
  clearTimeout(el._t); el._t = setTimeout(() => el.className = '', erro ? 5200 : 2600)
}
function abrirModal(html, { largo = false, fixo = false, aoFechar } = {}) {
  fecharModal()
  const fundo = document.createElement('div')
  fundo.id = 'modal-fundo'
  fundo.innerHTML = `<div class="modal${largo ? ' largo' : ''}" role="dialog" aria-modal="true">${fixo ? '' : '<button class="modal-x" onclick="fecharModal()" aria-label="Fechar">✕</button>'}${html}</div>`
  if (!fixo) fundo.addEventListener('mousedown', e => { if (e.target === fundo) fecharModal() })
  fundo._aoFechar = aoFechar
  document.body.appendChild(fundo)
  requestAnimationFrame(() => fundo.classList.add('aberto'))
}
function fecharModal() { const f = $('modal-fundo'); if (!f) return; f.remove(); if (f._aoFechar) f._aoFechar() }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.querySelector('#modal-fundo .modal-x')) fecharModal() })
function confirmar(titulo, texto, botao = 'Confirmar', perigo = false) {
  return new Promise(res => {
    abrirModal(`<h2>${titulo}</h2><p class="sub">${texto}</p><div class="acoes"><button class="btn" id="cf-nao">Cancelar</button><button class="btn ${perigo ? 'perigo' : 'pri'}" id="cf-sim">${botao}</button></div>`, { aoFechar: () => res(false) })
    $('cf-nao').onclick = () => fecharModal()
    $('cf-sim').onclick = () => { const f = $('modal-fundo'); f._aoFechar = null; fecharModal(); res(true) }
  })
}

// ── chamadas sem login (quem joga) ──
async function rpcPublico(nome, args = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${nome}`, {
    method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) })
  const txt = await res.text(); let j = null
  try { j = txt ? JSON.parse(txt) : null } catch (e) {}
  if (!res.ok) throw new Error((j && (j.message || j.hint)) || `Erro ${res.status}`)
  return j
}

// ── login (apresentador e admin) ──
let SESSAO = null
try { SESSAO = JSON.parse(ler(CHAVE_SESSAO) || 'null') } catch (e) {}
async function authReq(metodo, caminho, corpo, token) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/${caminho}`, {
    method: metodo, headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: metodo === 'GET' ? undefined : JSON.stringify(corpo || {}) })
  const txt = await res.text(); let j = null
  try { j = txt ? JSON.parse(txt) : null } catch (e) {}
  if (!res.ok) throw new Error((j && (j.error_description || j.msg || j.message || j.error)) || `Erro ${res.status}`)
  return j
}
// contas próprias da Arena: no Supabase o login fica como nome+arena@dominio (senha diferente da Trilha)
const emailArena = e => String(e || '').trim().toLowerCase().replace('@', '+arena@')
const emailReal = e => String(e || '').toLowerCase().replace('+arena@', '@')
function salvarSessao(j) {
  SESSAO = { access_token: j.access_token, refresh_token: j.refresh_token, expira: Date.now() + (j.expires_in || 3600) * 1000 - 60000, email: emailReal(j.user && j.user.email) }
  guardar(CHAVE_SESSAO, JSON.stringify(SESSAO))
}
async function entrarComSenha(email, senha) { salvarSessao(await authReq('POST', 'token?grant_type=password', { email: emailArena(email), password: senha })) }
async function tokenValido() {
  if (!SESSAO) throw new Error('Sessão expirada: entre de novo.')
  if (Date.now() < SESSAO.expira) return SESSAO.access_token
  try { salvarSessao(await authReq('POST', 'token?grant_type=refresh_token', { refresh_token: SESSAO.refresh_token })) }
  catch (e) { sair(); throw new Error('Sessão expirada: entre de novo.') }
  return SESSAO.access_token
}
function sair() { SESSAO = null; apagar(CHAVE_SESSAO); location.href = location.pathname }
async function trocarSenha(nova) { await authReq('PUT', 'user', { password: nova }, await tokenValido()) }
async function api(caminho, { method = 'GET', body, prefer } = {}) {
  const token = await tokenValido()
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${caminho}`, {
    method, headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body) })
  const txt = await res.text(); let j = null
  try { j = txt ? JSON.parse(txt) : null } catch (e) {}
  if (!res.ok) throw new Error((j && (j.message || j.hint || j.details)) || `Erro ${res.status}`)
  return j
}
const rpc = (nome, args = {}) => api(`rpc/${nome}`, { method: 'POST', body: args })
async function enviarMidia(file) {
  const nome = `${Date.now()}-${norm(file.name).replace(/[^a-z0-9.\-_]+/g, '-')}`
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${nome}`, {
    method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${await tokenValido()}`, 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'true' }, body: file })
  if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j.message || j.error || `Erro ${res.status} ao enviar`) }
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${nome}`
}

function telaLogin({ titulo, subtitulo, aoEntrar }) {
  document.body.classList.add('tela-login')
  $('raiz').innerHTML = `<div class="login"><div class="login-caixa">
      <div class="logo grande"><span class="logo-icone">⚡</span><span>Arena<b>Fomento</b></span></div>
      <h1>${esc(titulo)}</h1><p class="sub">${esc(subtitulo)}</p>
      <form id="f-login">
        <label>E-mail<input type="email" id="l-email" autocomplete="username" required></label>
        <label>Senha<input type="password" id="l-senha" autocomplete="current-password" required></label>
        <div id="l-msg" class="msg"></div>
        <button class="btn pri grande cheio" id="l-btn" type="submit">Entrar</button>
        <button class="link" type="button" id="l-esqueci">Esqueci minha senha</button>
      </form>
      <div class="criar-conta"><span>Ainda não tem conta na Arena?</span><button class="btn cheio" type="button" id="l-criar">Criar conta</button></div>
      </div></div>`
  const msg = (t, tipo = 'erro') => { const m = $('l-msg'); m.textContent = t; m.className = 'msg ' + tipo }
  $('f-login').onsubmit = async e => {
    e.preventDefault(); $('l-btn').disabled = true
    try { await entrarComSenha($('l-email').value, $('l-senha').value); document.body.classList.remove('tela-login'); aoEntrar() }
    catch (er) { msg(/invalid/i.test(er.message) ? 'E-mail ou senha incorretos. Lembre: a conta da Arena é separada (a senha da Trilha não vale aqui).' : er.message); $('l-btn').disabled = false }
  }
  $('l-criar').onclick = () => telaCriarConta({ titulo, subtitulo, aoEntrar })
  rpcPublico('jg_cadastro_aberto').then(ok => { if (ok === false && document.querySelector('.criar-conta')) document.querySelector('.criar-conta').remove() }).catch(() => {})
  $('l-esqueci').onclick = () => msg('Peça ao admin da Arena uma senha provisória nova: ele gera na hora pelo painel.', 'info')
}
// criar conta: a pessoa se cadastra e o admin aprova (e escolhe se é apresentador ou admin)
function telaCriarConta(volta) {
  document.body.classList.add('tela-login')
  $('raiz').innerHTML = `<div class="login"><div class="login-caixa">
      <div class="logo grande"><span class="logo-icone">⚡</span><span>Arena<b>Fomento</b></span></div>
      <h1>Criar conta</h1><p class="sub">Para quem vai apresentar ou administrar. Quem só vai jogar não precisa de conta: é só entrar pelo código da sala.</p>
      <form id="f-conta">
        <label>Seu nome<input id="k-nome" autocomplete="name" maxlength="60" required></label>
        <label>E-mail<input type="email" id="k-email" autocomplete="username" required></label>
        <label>Senha da Arena (mínimo 8 caracteres)<input type="password" id="k-1" minlength="8" autocomplete="new-password" required></label>
        <label>Repita a senha<input type="password" id="k-2" minlength="8" autocomplete="new-password" required></label>
        <p class="dica" style="margin-top:-4px">Use uma senha diferente da Trilha e dos outros sistemas.</p>
        <div id="k-msg" class="msg"></div>
        <button class="btn pri grande cheio" id="k-ok" type="submit">Criar conta</button>
        <button class="link" type="button" id="k-volta">← Já tenho conta</button>
      </form></div></div>`
  $('k-volta').onclick = () => telaLogin(volta)
  const msg = (t, tipo = 'erro') => { const m = $('k-msg'); m.textContent = t; m.className = 'msg ' + tipo }
  $('f-conta').onsubmit = async e => {
    e.preventDefault()
    const nome = $('k-nome').value.trim(), email = $('k-email').value.trim().toLowerCase(), a = $('k-1').value
    if (nome.length < 2) return msg('Escreva o seu nome.')
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return msg('E-mail inválido.')
    if (a.length < 8) return msg('A senha precisa de pelo menos 8 caracteres.')
    if (a !== $('k-2').value) return msg('As duas senhas não são iguais.')
    $('k-ok').disabled = true
    try {
      await rpcPublico('jg_cadastrar', { p_email: email, p_nome: nome, p_senha: a })
      $('raiz').querySelector('.login-caixa').innerHTML = `<div class="logo grande"><span class="logo-icone">⚡</span><span>Arena<b>Fomento</b></span></div>
        <div style="font-size:52px">⏳</div><h1>Conta criada!</h1>
        <p class="sub">Agora o admin da Arena precisa <b>aprovar</b> o seu acesso. Assim que ele aprovar, é só entrar com <b>${esc(email)}</b> e a senha que você acabou de criar.</p>
        <button class="btn pri grande cheio" id="k-entrar">Ir para o login</button>`
      $('k-entrar').onclick = () => telaLogin(volta)
    } catch (er) { msg(er.message); $('k-ok').disabled = false }
  }
}
function telaSenhaNova(aoConcluir) {
  document.body.classList.add('tela-login')
  $('raiz').innerHTML = `<div class="login"><div class="login-caixa">
      <div class="logo grande"><span class="logo-icone">⚡</span><span>Arena<b>Fomento</b></span></div>
      <h1>Crie a sua senha</h1><p class="sub">Você entrou com uma senha provisória. Escolha uma só sua.</p>
      <form id="f-nova">
        <label>Nova senha (mínimo 8 caracteres)<input type="password" id="n-1" minlength="8" autocomplete="new-password" required></label>
        <label>Repita a senha<input type="password" id="n-2" minlength="8" autocomplete="new-password" required></label>
        <div id="n-msg" class="msg"></div>
        <button class="btn pri grande cheio" id="n-ok" type="submit">Salvar e continuar</button>
        <button class="link" type="button" onclick="sair()">Sair</button>
      </form></div></div>`
  $('f-nova').onsubmit = async e => {
    e.preventDefault()
    const a = $('n-1').value, b = $('n-2').value, m = $('n-msg')
    if (a.length < 8) { m.textContent = 'Use pelo menos 8 caracteres.'; m.className = 'msg erro'; return }
    if (a !== b) { m.textContent = 'As duas senhas não são iguais.'; m.className = 'msg erro'; return }
    $('n-ok').disabled = true
    try { await trocarSenha(a); await rpc('jg_senha_trocada'); document.body.classList.remove('tela-login'); toast('✓ Senha criada'); aoConcluir() }
    catch (er) { m.textContent = 'Não consegui salvar: ' + (/different|same/i.test(er.message) ? 'escolha uma senha diferente da provisória.' : er.message); m.className = 'msg erro'; $('n-ok').disabled = false }
  }
}
function modalTrocarSenha() {
  abrirModal(`<h2>🔑 Trocar senha</h2>
    <label>Nova senha (mínimo 8 caracteres)<input type="password" id="ts-1" minlength="8" autocomplete="new-password"></label>
    <label>Repita<input type="password" id="ts-2" autocomplete="new-password"></label>
    <div class="acoes"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="ts-ok">Salvar</button></div>`)
  $('ts-ok').onclick = async () => {
    const a = $('ts-1').value
    if (a.length < 8) return toast('Use pelo menos 8 caracteres.', true)
    if (a !== $('ts-2').value) return toast('As senhas não são iguais.', true)
    try { await trocarSenha(a); fecharModal(); toast('✓ Senha trocada') } catch (e) { toast(e.message, true) }
  }
}
// confere o login e o perfil; devolve 'admin' | 'apresentador' | null
async function perfilAtual() {
  const p = await rpc('jg_perfil')
  let meu = []
  try { meu = await api(`jg_perfis?select=nome,perfil,trocar_senha,pendente,ativo&email=eq.${encodeURIComponent(SESSAO.email)}`) } catch (e) {}
  return { perfil: p, nome: (meu[0] && meu[0].nome) || primeiroNome(SESSAO.email.split('@')[0]), trocar: !!(meu[0] && meu[0].trocar_senha), pendente: !!(meu[0] && (meu[0].pendente || !meu[0].ativo)) }
}

// ── tempo real (Supabase Realtime) com plano B por consulta periódica ──
let _cliente = null
function clienteRT() {
  if (_cliente !== null) return _cliente
  try { _cliente = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }) : false }
  catch (e) { _cliente = false }
  return _cliente
}
// canal da sala: o apresentador avisa "mudou algo" e cada celular busca o estado oficial no banco
function canalSala(codigo, aoAviso, aoStatus) {
  const c = clienteRT(); if (!c) { aoStatus && aoStatus(false); return null }
  const ch = c.channel('arena-' + codigo, { config: { broadcast: { self: false, ack: false } } })
  ch.on('broadcast', { event: 'v' }, m => aoAviso(m.payload || {}))
  ch.subscribe(st => aoStatus && aoStatus(st === 'SUBSCRIBED'))
  return ch
}
function avisarSala(ch, payload) { try { ch && ch.send({ type: 'broadcast', event: 'v', payload }) } catch (e) {} }

// ── sons (gerados no navegador, sem arquivos) ──
const SOM = {
  ligado: ler('arena_som') !== '0', ctx: null,
  _c() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)() } catch (e) { this.ctx = null } } if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx },
  tom(freq, dur = 0.06, tipo = 'square', vol = 0.06, quando = 0) {
    if (!this.ligado) return; const c = this._c(); if (!c) return
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + quando
    o.type = tipo; o.frequency.setValueAtTime(freq, t)
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02)
  },
  tic(urgente) { this.tom(urgente ? 1500 : 1000, 0.035, 'square', urgente ? 0.07 : 0.045) },
  tac(urgente) { this.tom(urgente ? 1200 : 760, 0.035, 'square', urgente ? 0.07 : 0.045) },
  fim() { [0, 0.18, 0.36].forEach((q, i) => this.tom(220 - i * 30, 0.22, 'sawtooth', 0.08, q)) },
  revela() { [523, 659, 784, 1047].forEach((f, i) => this.tom(f, 0.16, 'triangle', 0.09, i * 0.09)) },
  pop() { this.tom(880, 0.05, 'sine', 0.08); this.tom(1320, 0.06, 'sine', 0.06, 0.05) },
  certo() { [660, 990].forEach((f, i) => this.tom(f, 0.14, 'triangle', 0.1, i * 0.1)) },
  errado() { this.tom(180, 0.25, 'sawtooth', 0.07) },
  alternar() { this.ligado = !this.ligado; guardar('arena_som', this.ligado ? '1' : '0'); if (this.ligado) this.pop(); return this.ligado },
}

// ── vídeo: YouTube vira "embed"; arquivo vira <video> ──
function htmlVideo(url, auto = false) {
  const yt = String(url || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{11})/)
  if (yt) return `<div class="video-box"><iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0${auto ? '&autoplay=1' : ''}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe></div>`
  return `<div class="video-box"><video src="${esc(url)}" controls playsinline ${auto ? 'autoplay' : ''}></video></div>`
}

// ── confete ──
function confete(n = 140) {
  const cv = document.createElement('canvas'); cv.className = 'confete'; document.body.appendChild(cv)
  const ctx = cv.getContext('2d'); const W = cv.width = innerWidth, H = cv.height = innerHeight
  const cores = ['#FF5A5F', '#3D7BFF', '#FFC233', '#22C55E', '#A855F7', '#14B8A6']
  const ps = Array.from({ length: n }, () => ({ x: Math.random() * W, y: -20 - Math.random() * H * 0.5, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 4, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3, w: 6 + Math.random() * 8, h: 4 + Math.random() * 6, c: cores[Math.floor(Math.random() * cores.length)] }))
  let t = 0
  ;(function passo() {
    ctx.clearRect(0, 0, W, H)
    ps.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.04; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore() })
    if (++t < 260) requestAnimationFrame(passo); else cv.remove()
  })()
}
