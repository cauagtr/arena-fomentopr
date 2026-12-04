// ════════════════════════════════════════════════════════════
// ARENA FOMENTO · painel admin
// jogos e perguntas (imagem, vídeo) · regras do jogo · salas e resultados · acessos
// ════════════════════════════════════════════════════════════
const AD = { perfil: null, nome: '', jogos: [], cfg: {}, perfis: [] }
const CFG_PADRAO = { nome_jogo: 'Arena Fomento', tempo_padrao: 20, tempo_min: 10, tempo_max: 60, tempo_flexivel: true, pontos_padrao: 1, pontos_flexivel: true, bonus_rapidez_permitido: true, pede_cidade: true, funcoes: ['Agente de crédito', 'Estagiário', 'Equipe Fomento'], permite_entrar_depois: false, max_jogadores: 300, mostrar_pergunta_celular: true, cadastro_aberto: true }

async function iniciar() {
  if (!SESSAO) return telaLogin({ titulo: 'Painel admin', subtitulo: 'Jogos, perguntas, regras e acessos da Arena.', aoEntrar: iniciar })
  let pf
  try { pf = await perfilAtual() } catch (e) { return telaLogin({ titulo: 'Painel admin', subtitulo: 'Entre de novo para continuar.', aoEntrar: iniciar }) }
  if (pf.trocar) return telaSenhaNova(iniciar)
  if (pf.perfil !== 'admin') return ($('raiz').innerHTML = `<div class="login"><div class="login-caixa" style="text-align:center"><div style="font-size:48px">🔒</div><h2>Só para admins</h2><p class="sub">${pf.perfil === 'apresentador' ? 'Você é apresentador: crie salas pela área do apresentador.' : pf.pendente ? 'Sua conta foi criada e está <b>esperando a aprovação</b> de um admin.' : 'Sua conta não tem acesso a este painel.'}</p><div class="acoes" style="justify-content:center">${pf.perfil ? '<a class="btn pri" href="apresentar.html">Área do apresentador</a>' : ''}<button class="btn" onclick="sair()">Sair</button></div></div></div>`)
  AD.perfil = pf.perfil; AD.nome = pf.nome
  window.onhashchange = rota
  await carregar(); rota()
}
async function carregar() {
  const [jogos, cfg, perfis] = await Promise.all([
    api('jg_jogos?select=*,jg_perguntas(count)&order=criado_em'),
    api('jg_config?select=dados&id=eq.1'),
    api('jg_perfis?select=*&order=nome'),
  ])
  AD.jogos = jogos.map(j => ({ ...j, n: (j.jg_perguntas[0] || {}).count || 0 }))
  AD.cfg = { ...CFG_PADRAO, ...((cfg[0] && cfg[0].dados) || {}) }
  AD.perfis = perfis
}
async function recarregar() { try { await carregar() } catch (e) { toast(e.message, true) } rota() }
function rota() {
  const [, pag, id] = (location.hash || '#/jogos').split('/')
  if (pag === 'jogo' && id) return telaJogo(+id)
  if (pag === 'regras') return telaRegras()
  if (pag === 'salas') return telaSalas()
  if (pag === 'acessos') return telaAcessos()
  telaJogos()
}
function moldura(ativo, html) {
  const np = AD.perfis.filter(p => p.pendente).length
  const it = [['jogos', '🎮', 'Jogos e perguntas'], ['regras', '⚙️', 'Regras do jogo'], ['salas', '📊', 'Salas e resultados'], ['acessos', '🔐', 'Acessos' + (np ? ` <span class="chip ruim">${np}</span>` : '')]]
  $('raiz').innerHTML = `<div class="adm">
    <aside class="adm-lado">
      <span class="logo"><span class="logo-icone">⚡</span><span>Arena<b>Fomento</b></span></span>
      ${it.map(([k, e, t]) => `<button class="nav ${ativo === k ? 'on' : ''}" onclick="location.hash='#/${k}'">${e} <span>${t}</span></button>`).join('')}
      <div class="rodape"><span>${esc(SESSAO.email)}</span><a href="apresentar.html">▶ Área do apresentador</a><button onclick="modalTrocarSenha()">🔑 Trocar senha</button><button onclick="sair()">Sair</button></div>
    </aside>
    <main class="adm-corpo"><div class="menu-cel"><a class="btn p" href="apresentar.html">▶ Apresentar</a><button class="btn p" onclick="modalTrocarSenha()">🔑 Senha</button><button class="btn p" onclick="sair()">Sair</button></div>${html}</main></div>`
}

// ════════ JOGOS ════════
function telaJogos() {
  moldura('jogos', `<div class="cab"><div><h1>Jogos e perguntas</h1><p class="sub">Cada jogo é um banco de perguntas. Quem apresenta escolhe o jogo ao criar a sala.</p></div>
      <div class="dir"><button class="btn" onclick="importarJSON()">📥 Importar</button><button class="btn pri" onclick="novoJogo()">+ Novo jogo</button></div></div>
    <div class="grade-jogos">${AD.jogos.map(j => `<div class="jogo-card" onclick="location.hash='#/jogo/${j.id}'">
        <span class="em">${esc(j.emoji)}</span><h3>${esc(j.titulo)}</h3><p class="sub" style="margin:0">${esc(j.descricao)}</p>
        <div class="rod"><span class="chip roxo">${j.n} perguntas</span><span class="chip">${esc(j.publico)}</span>${j.ativo ? '' : '<span class="chip ruim">desativado</span>'}</div></div>`).join('') || '<p class="sub">Nenhum jogo ainda. Crie o primeiro!</p>'}</div>`)
}
function novoJogo() { modalJogo({ titulo: '', emoji: '🎯', descricao: '', publico: 'Agentes de crédito', ativo: true }) }
function modalJogo(j) {
  abrirModal(`<h2>${j.id ? 'Editar jogo' : 'Novo jogo'}</h2>
    <div class="duas"><label>Título<input id="j-tit" value="${esc(j.titulo)}" maxlength="80"></label><label>Emoji<input id="j-emo" value="${esc(j.emoji)}" maxlength="4"></label></div>
    <label>Descrição<input id="j-desc" value="${esc(j.descricao)}" maxlength="200" placeholder="Do que trata, em uma linha"></label>
    <label>Público<input id="j-pub" value="${esc(j.publico)}" list="publicos" maxlength="60"></label>
    <datalist id="publicos"><option>Agentes de crédito</option><option>Estagiários</option><option>Todos</option></datalist>
    <label class="campo-check"><input type="checkbox" id="j-ativo" ${j.ativo ? 'checked' : ''}> Ativo (aparece para quem apresenta)</label>
    <div class="acoes"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="j-ok">Salvar</button></div>`)
  $('j-ok').onclick = async () => {
    const body = { titulo: $('j-tit').value.trim(), emoji: $('j-emo').value.trim() || '🎯', descricao: $('j-desc').value.trim(), publico: $('j-pub').value.trim() || 'Todos', ativo: $('j-ativo').checked }
    if (!body.titulo) return toast('Dê um título.', true)
    try {
      if (j.id) await api(`jg_jogos?id=eq.${j.id}`, { method: 'PATCH', body })
      else { const r = await api('jg_jogos', { method: 'POST', body, prefer: 'return=representation' }); location.hash = '#/jogo/' + r[0].id }
      fecharModal(); toast('✓ Salvo'); recarregar()
    } catch (e) { toast(e.message, true) }
  }
}

let PERG = []
async function telaJogo(id) {
  const j = AD.jogos.find(x => x.id === id)
  if (!j) return telaJogos()
  moldura('jogos', '<p class="sub">Carregando…</p>')
  try { PERG = await api(`jg_perguntas?select=*&jogo_id=eq.${id}&order=ordem,id`) } catch (e) { return toast(e.message, true) }
  const ativas = PERG.filter(p => p.ativa).length
  moldura('jogos', `<button class="link" style="padding-left:0" onclick="location.hash='#/jogos'">← Jogos</button>
    <div class="cab"><div><h1>${esc(j.emoji)} ${esc(j.titulo)}</h1><p class="sub">${esc(j.descricao)} · ${ativas} perguntas ativas · ${esc(j.publico)} ${j.ativo ? '' : '· <b>desativado</b>'}</p></div>
      <div class="dir"><button class="btn" onclick='modalJogo(${JSON.stringify(j).replace(/'/g, '&#39;')})'>Editar jogo</button><button class="btn" onclick="exportarJogo(${id})">📤 Exportar</button><button class="btn" onclick="excluirJogo(${id})">🗑</button><button class="btn pri" onclick="editarPergunta(null, ${id})">+ Nova pergunta</button></div></div>
    <div style="display:grid;gap:10px">${PERG.map((p, i) => `<div class="perg-li ${p.ativa ? '' : 'inativa'}">
        <span class="num">${i + 1}</span>
        <div class="q"><b>${esc(p.enunciado)}</b>
          <div class="mini-alts">${p.alternativas.map((a, k) => `<span class="${a.correta ? 'ok' : ''}">${LETRAS[k]}) ${esc(a.texto)}</span>`).join('')}</div>
          <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">${p.imagem ? '<span class="chip">🖼️ imagem</span>' : ''}${p.video ? '<span class="chip">🎬 vídeo</span>' : ''}${p.tempo ? `<span class="chip">⏱️ ${p.tempo}s</span>` : ''}${p.dobro ? '<span class="chip ok">vale dobro</span>' : ''}${p.ativa ? '' : '<span class="chip ruim">desativada</span>'}${p.explicacao ? '' : '<span class="chip ruim">sem explicação</span>'}</div></div>
        <div class="bts"><button class="btn p" title="Subir" onclick="moverPergunta(${i}, -1)" ${i ? '' : 'disabled'}>↑</button><button class="btn p" title="Descer" onclick="moverPergunta(${i}, 1)" ${i < PERG.length - 1 ? '' : 'disabled'}>↓</button>
          <button class="btn p" onclick="editarPergunta(${p.id}, ${id})">Editar</button><button class="btn p" title="Duplicar" onclick="duplicarPergunta(${p.id})">⧉</button><button class="btn p" title="Excluir" onclick="excluirPergunta(${p.id})">🗑</button></div></div>`).join('') || '<div class="cartao vazio">Sem perguntas ainda. Clique em <b>+ Nova pergunta</b>.</div>'}</div>`)
}
function editarPergunta(pid, jogoId) {
  const p = pid ? PERG.find(x => x.id === pid) : { enunciado: '', alternativas: [{ texto: '', correta: true }, { texto: '', correta: false }, { texto: '', correta: false }, { texto: '', correta: false }], explicacao: '', imagem: '', video: '', tempo: null, dobro: false, ativa: true, fonte: '' }
  let alts = p.alternativas.map(a => ({ ...a }))
  abrirModal(`<h2>${pid ? 'Editar pergunta' : 'Nova pergunta'}</h2>
    <label>Pergunta<textarea id="q-enun" maxlength="400" placeholder="Escreva a pergunta como vai aparecer na tela">${esc(p.enunciado)}</textarea></label>
    <label style="margin-bottom:6px">Alternativas <span class="dica">(marque a certa · de 2 a 6)</span></label>
    <div id="q-alts"></div>
    <button class="btn p" id="q-mais" style="margin-bottom:16px">+ Alternativa</button>
    <label>Explicação <span class="dica">(aparece depois que a resposta é revelada)</span><textarea id="q-exp" maxlength="600" style="min-height:70px">${esc(p.explicacao)}</textarea></label>
    <div class="duas">
      <label>Imagem <span class="dica">(opcional)</span><div class="linha-campo"><input id="q-img" placeholder="Link da imagem" value="${esc(p.imagem)}"><button class="btn" type="button" onclick="enviarArquivoPara('q-img', 'image/*')">⬆️</button></div><div class="prev-midia" id="q-img-prev"></div></label>
      <label>Vídeo <span class="dica">(YouTube ou arquivo; toca no telão)</span><div class="linha-campo"><input id="q-vid" placeholder="Link do YouTube ou do vídeo" value="${esc(p.video)}"><button class="btn" type="button" onclick="enviarArquivoPara('q-vid', 'video/*')">⬆️</button></div></label>
    </div>
    <div class="tres">
      <label>Tempo próprio <span class="dica">(segundos; vazio = o da sala)</span><input type="number" id="q-tempo" min="5" max="300" value="${p.tempo || ''}"></label>
      <label>Fonte <span class="dica">(de onde veio)</span><input id="q-fonte" value="${esc(p.fonte || '')}" maxlength="200"></label>
      <div><label class="campo-check" style="margin-top:28px"><input type="checkbox" id="q-dobro" ${p.dobro ? 'checked' : ''}> Vale dobro</label><label class="campo-check"><input type="checkbox" id="q-ativa" ${p.ativa ? 'checked' : ''}> Ativa</label></div>
    </div>
    <div class="acoes"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="q-ok">Salvar pergunta</button></div>`, { largo: true })
  const cores = ['var(--a)', 'var(--b)', 'var(--c)', 'var(--d)', 'var(--e)', 'var(--f)']
  const desenharAlts = () => {
    $('q-alts').innerHTML = alts.map((a, i) => `<div class="alt-ed"><span class="cor" style="background:${cores[i]}">${LETRAS[i]}</span>
      <input type="text" data-i="${i}" value="${esc(a.texto)}" maxlength="160" placeholder="Alternativa ${LETRAS[i]}">
      <label class="certa"><input type="radio" name="certa" data-i="${i}" ${a.correta ? 'checked' : ''}> certa</label>
      <button class="btn p" data-x="${i}" ${alts.length <= 2 ? 'disabled' : ''}>✕</button></div>`).join('')
    $('q-alts').querySelectorAll('input[type=text]').forEach(inp => inp.oninput = () => alts[+inp.dataset.i].texto = inp.value)
    $('q-alts').querySelectorAll('input[type=radio]').forEach(r => r.onchange = () => alts.forEach((a, k) => a.correta = k === +r.dataset.i))
    $('q-alts').querySelectorAll('[data-x]').forEach(b => b.onclick = () => { const era = alts[+b.dataset.x].correta; alts.splice(+b.dataset.x, 1); if (era) alts[0].correta = true; desenharAlts() })
    $('q-mais').disabled = alts.length >= 6
  }
  desenharAlts()
  $('q-mais').onclick = () => { if (alts.length < 6) { alts.push({ texto: '', correta: false }); desenharAlts() } }
  const prev = () => { const u = $('q-img').value.trim(); $('q-img-prev').innerHTML = u ? `<img src="${esc(u)}" alt="">` : '' }
  $('q-img').oninput = prev; prev()
  $('q-ok').onclick = async () => {
    const enun = $('q-enun').value.trim()
    const limpas = alts.map(a => ({ texto: a.texto.trim(), correta: !!a.correta }))
    if (!enun) return toast('Escreva a pergunta.', true)
    if (limpas.some(a => !a.texto)) return toast('Preencha todas as alternativas (ou remova as vazias).', true)
    if (limpas.filter(a => a.correta).length !== 1) return toast('Marque uma alternativa certa.', true)
    const body = { enunciado: enun, alternativas: limpas, explicacao: $('q-exp').value.trim(), imagem: $('q-img').value.trim(), video: $('q-vid').value.trim(),
      tempo: +$('q-tempo').value || null, dobro: $('q-dobro').checked, ativa: $('q-ativa').checked, fonte: $('q-fonte').value.trim() }
    try {
      if (pid) await api(`jg_perguntas?id=eq.${pid}`, { method: 'PATCH', body })
      else await api('jg_perguntas', { method: 'POST', body: { ...body, jogo_id: jogoId, ordem: (PERG.length ? Math.max(...PERG.map(x => x.ordem)) : 0) + 1 } })
      fecharModal(); toast('✓ Pergunta salva'); recarregar()
    } catch (e) { toast(e.message, true) }
  }
}
function enviarArquivoPara(campo, tipo) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = tipo
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return
    if (f.size > 50 * 1024 * 1024) return toast('Arquivo maior que 50 MB. Para vídeos grandes, use um link do YouTube.', true)
    toast('Enviando ' + f.name + '…')
    try { $(campo).value = await enviarMidia(f); $(campo).dispatchEvent(new Event('input')); toast('✓ Arquivo enviado') }
    catch (e) { toast('Não consegui enviar: ' + e.message, true) }
  }
  inp.click()
}
async function moverPergunta(i, d) {
  const a = PERG[i], b = PERG[i + d]; if (!a || !b) return
  try {
    const oa = a.ordem === b.ordem ? i + 1 : a.ordem, ob = a.ordem === b.ordem ? i + 1 + d : b.ordem
    await Promise.all([api(`jg_perguntas?id=eq.${a.id}`, { method: 'PATCH', body: { ordem: ob } }), api(`jg_perguntas?id=eq.${b.id}`, { method: 'PATCH', body: { ordem: oa } })])
    rota()
  } catch (e) { toast(e.message, true) }
}
async function duplicarPergunta(pid) {
  const p = PERG.find(x => x.id === pid); const { id, ...resto } = p
  try { await api('jg_perguntas', { method: 'POST', body: { ...resto, enunciado: p.enunciado + ' (cópia)', ordem: p.ordem } }); toast('✓ Duplicada'); recarregar() } catch (e) { toast(e.message, true) }
}
async function excluirPergunta(pid) {
  if (!await confirmar('Excluir pergunta?', 'Salas que já foram jogadas guardam uma cópia, então os resultados não somem.', 'Excluir', true)) return
  try { await api(`jg_perguntas?id=eq.${pid}`, { method: 'DELETE' }); toast('✓ Excluída'); recarregar() } catch (e) { toast(e.message, true) }
}
async function excluirJogo(id) {
  const j = AD.jogos.find(x => x.id === id)
  if (!await confirmar('Excluir o jogo inteiro?', `<b>${esc(j.titulo)}</b> e todas as ${j.n} perguntas serão apagados. Se só quer esconder, edite e desmarque “Ativo”.`, 'Excluir jogo', true)) return
  try { await api(`jg_jogos?id=eq.${id}`, { method: 'DELETE' }); location.hash = '#/jogos'; recarregar() } catch (e) { toast(e.message, true) }
}
async function exportarJogo(id) {
  const j = AD.jogos.find(x => x.id === id)
  const dados = [{ titulo: j.titulo, emoji: j.emoji, descricao: j.descricao, publico: j.publico, perguntas: PERG.map(p => ({ enunciado: p.enunciado, alternativas: p.alternativas, explicacao: p.explicacao, imagem: p.imagem, video: p.video, tempo: p.tempo, dobro: p.dobro, ativa: p.ativa, fonte: p.fonte })) }]
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 1)], { type: 'application/json' })); a.download = `arena-${norm(j.titulo).replace(/[^a-z0-9]+/g, '-')}.json`; a.click()
}
function importarJSON() {
  abrirModal(`<h2>📥 Importar jogos</h2><p class="sub">Use um arquivo exportado daqui (📤 Exportar) ou no mesmo formato. Cada jogo do arquivo entra como um jogo novo.</p>
    <pre class="mono" style="background:#F5F4FB;padding:12px;border-radius:12px;font-size:12px;overflow:auto">[{ "titulo": "Meu jogo", "emoji": "🎯", "perguntas": [
  { "enunciado": "Pergunta?", "explicacao": "Porque…",
    "alternativas": [{ "texto": "Certa", "correta": true }, { "texto": "Errada", "correta": false }] } ] }]</pre>
    <input type="file" id="imp-f" accept=".json,application/json">
    <div class="acoes"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="imp-ok">Importar</button></div>`)
  $('imp-ok').onclick = async () => {
    const f = $('imp-f').files[0]; if (!f) return toast('Escolha o arquivo.', true)
    let dados
    try { dados = JSON.parse(await f.text()); if (!Array.isArray(dados)) dados = [dados] } catch (e) { return toast('Arquivo inválido: ' + e.message, true) }
    $('imp-ok').disabled = true
    try {
      let nj = 0, np = 0
      for (const j of dados) {
        if (!j.titulo || !Array.isArray(j.perguntas)) continue
        const r = await api('jg_jogos', { method: 'POST', prefer: 'return=representation', body: { titulo: String(j.titulo).slice(0, 80), emoji: j.emoji || '🎯', descricao: j.descricao || '', publico: j.publico || 'Todos', ativo: true } })
        const ps = j.perguntas.filter(p => p.enunciado && Array.isArray(p.alternativas) && p.alternativas.length >= 2 && p.alternativas.filter(a => a.correta).length === 1)
          .map((p, i) => ({ jogo_id: r[0].id, ordem: i + 1, enunciado: p.enunciado, alternativas: p.alternativas.slice(0, 6).map(a => ({ texto: String(a.texto), correta: !!a.correta })), explicacao: p.explicacao || '', imagem: p.imagem || '', video: p.video || '', tempo: p.tempo || null, dobro: !!p.dobro, ativa: p.ativa !== false, fonte: p.fonte || '' }))
        if (ps.length) await api('jg_perguntas', { method: 'POST', body: ps })
        nj++; np += ps.length
      }
      fecharModal(); toast(`✓ ${nj} jogo(s) e ${np} perguntas importados`); recarregar()
    } catch (e) { toast(e.message, true); $('imp-ok').disabled = false }
  }
}

// ════════ REGRAS ════════
function telaRegras() {
  const c = AD.cfg
  let funcoes = [...(c.funcoes || [])]
  moldura('regras', `<div class="cab"><div><h1>Regras do jogo</h1><p class="sub">Valem para todas as salas novas. Quem apresenta só consegue mexer no que estiver liberado aqui.</p></div></div>
    <div class="cartao" style="display:grid;gap:6px;max-width:820px">
      <h3>⏱️ Tempo por pergunta (segundos)</h3>
      <div class="tres"><label>Padrão<input type="number" id="r-tp" min="5" max="300" value="${c.tempo_padrao}"></label><label>Mínimo<input type="number" id="r-tmin" min="5" max="300" value="${c.tempo_min}"></label><label>Máximo<input type="number" id="r-tmax" min="5" max="300" value="${c.tempo_max}"></label></div>
      <label class="campo-check"><input type="checkbox" id="r-tflex" ${c.tempo_flexivel ? 'checked' : ''}> Tempo flexível: quem apresenta escolhe entre o mínimo e o máximo <span class="dica">(desmarcado = sempre o padrão)</span></label>
      <h3 style="margin-top:10px">⭐ Pontuação</h3>
      <div class="duas"><label>Pontos por acerto (padrão)<input type="number" id="r-pp" min="1" max="10000" value="${c.pontos_padrao}"></label><div></div></div>
      <label class="campo-check"><input type="checkbox" id="r-pflex" ${c.pontos_flexivel ? 'checked' : ''}> Quem apresenta pode mudar os pontos</label>
      <label class="campo-check"><input type="checkbox" id="r-bonus" ${c.bonus_rapidez_permitido ? 'checked' : ''}> Permitir bônus de rapidez <span class="dica">(acertou rápido = mais pontos; o mais lento leva metade)</span></label>
      <h3 style="margin-top:10px">🙋 Quem entra na sala</h3>
      <label class="campo-check"><input type="checkbox" id="r-cid" ${c.pede_cidade ? 'checked' : ''}> Pedir a cidade</label>
      <label style="margin-bottom:4px">Funções para escolher <span class="dica">(vazio = não pergunta a função)</span></label>
      <div class="linha-campo"><input id="r-fn-novo" placeholder="Ex.: Gerente regional" maxlength="40"><button class="btn" id="r-fn-add">Adicionar</button></div>
      <div class="tags" id="r-fns" style="margin-bottom:14px"></div>
      <div class="duas"><label>Máximo de pessoas por sala<input type="number" id="r-max" min="2" max="2000" value="${c.max_jogadores}"></label><div></div></div>
      <label class="campo-check"><input type="checkbox" id="r-depois" ${c.permite_entrar_depois ? 'checked' : ''}> Por padrão, deixar entrar depois que o jogo começou</label>
      <label class="campo-check"><input type="checkbox" id="r-cel" ${c.mostrar_pergunta_celular ? 'checked' : ''}> Por padrão, mostrar a pergunta no celular</label>
      <h3 style="margin-top:10px">🔐 Contas</h3>
      <label class="campo-check"><input type="checkbox" id="r-cad" ${c.cadastro_aberto !== false ? 'checked' : ''}> Mostrar “Criar conta” na tela de login <span class="dica">(a conta só funciona depois que um admin aprovar)</span></label>
      <div class="acoes" style="justify-content:flex-start"><button class="btn pri grande" id="r-ok">Salvar regras</button></div>
    </div>`)
  const fns = () => { $('r-fns').innerHTML = funcoes.map((f, i) => `<span>${esc(f)}<button title="Tirar" data-i="${i}">✕</button></span>`).join('') || '<span class="dica">Nenhuma: não pergunta a função.</span>'; $('r-fns').querySelectorAll('button').forEach(b => b.onclick = () => { funcoes.splice(+b.dataset.i, 1); fns() }) }
  fns()
  $('r-fn-add').onclick = () => { const v = $('r-fn-novo').value.trim(); if (v && !funcoes.includes(v)) { funcoes.push(v); $('r-fn-novo').value = ''; fns() } }
  $('r-ok').onclick = async () => {
    const n = id => +$(id).value
    const d = { nome_jogo: c.nome_jogo || 'Arena Fomento', tempo_padrao: n('r-tp'), tempo_min: n('r-tmin'), tempo_max: n('r-tmax'), tempo_flexivel: $('r-tflex').checked,
      pontos_padrao: Math.max(1, n('r-pp')), pontos_flexivel: $('r-pflex').checked, bonus_rapidez_permitido: $('r-bonus').checked, pede_cidade: $('r-cid').checked, funcoes,
      max_jogadores: Math.max(2, n('r-max')), permite_entrar_depois: $('r-depois').checked, mostrar_pergunta_celular: $('r-cel').checked, cadastro_aberto: $('r-cad').checked }
    if (!(d.tempo_min >= 5 && d.tempo_min <= d.tempo_padrao && d.tempo_padrao <= d.tempo_max)) return toast('O tempo padrão precisa ficar entre o mínimo e o máximo (mínimo de 5 s).', true)
    try { await api('jg_config?on_conflict=id', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { id: 1, dados: d, atualizado_em: new Date().toISOString() } }); toast('✓ Regras salvas'); recarregar() }
    catch (e) { toast(e.message, true) }
  }
}

// ════════ SALAS E RESULTADOS ════════
let SALAS = []
async function telaSalas() {
  moldura('salas', '<p class="sub">Carregando…</p>')
  try { SALAS = await api('jg_salas?select=id,codigo,nome,jogo_titulo,criada_por,fase,criada_em,config,jg_jogadores(id)&order=criada_em.desc&limit=200') } catch (e) { return toast(e.message, true) }
  const tot = SALAS.reduce((s, x) => s + x.jg_jogadores.length, 0)
  const fase = f => ({ lobby: ['esperando', ''], pergunta: ['em jogo', 'roxo'], encerrada: ['em jogo', 'roxo'], revelada: ['em jogo', 'roxo'], fim: ['terminou', 'ok'], fechada: ['encerrada', ''] })[f] || [f, '']
  moldura('salas', `<div class="cab"><div><h1>Salas e resultados</h1><p class="sub">Toda partida fica guardada: quem participou, de onde, e o que mais erraram.</p></div></div>
    <div class="kpis"><div class="kpi"><b>${SALAS.length}</b><span>salas criadas</span></div><div class="kpi"><b>${tot}</b><span>participações</span></div><div class="kpi"><b>${SALAS.filter(s => ['fim', 'fechada'].includes(s.fase)).length}</b><span>partidas terminadas</span></div></div>
    <div class="tabela-wrap"><table class="t"><thead><tr><th>Quando</th><th>Sala</th><th>Jogo</th><th>Quem apresentou</th><th>Pessoas</th><th>Situação</th></tr></thead><tbody>
    ${SALAS.map(s => `<tr class="clica" onclick="verSala('${s.id}')"><td>${dataHoraBR(s.criada_em)}</td><td><b>${esc(s.nome)}</b><br><span class="dica mono">${codigoBonito(s.codigo)}</span></td><td>${esc(s.jogo_titulo)}</td><td>${esc(s.criada_por)}</td><td>${s.jg_jogadores.length}</td><td><span class="chip ${fase(s.fase)[1]}">${fase(s.fase)[0]}</span></td></tr>`).join('') || '<tr><td colspan="6" class="vazio">Nenhuma sala ainda.</td></tr>'}
    </tbody></table></div>`)
}
async function verSala(id) {
  abrirModal('<p class="sub">Carregando…</p>', { largo: true })
  try {
    const [p, sala, resps] = await Promise.all([rpc('jg_painel', { p_sala: id }), api(`jg_salas?select=perguntas&id=eq.${id}`), api(`jg_respostas?select=idx,correta&sala_id=eq.${id}&limit=100000`)])
    const perg = sala[0].perguntas, s = p.sala
    const porIdx = perg.map((q, i) => { const r = resps.filter(x => x.idx === i); return { q, n: r.length, ok: r.filter(x => x.correta).length } })
    const linhas = [['Posição', 'Nome', 'Cidade', 'Função', 'Pontos', 'Acertos']].concat(p.ranking.map(r => [r.pos, r.nome, r.cidade, r.funcao, r.pontos, r.acertos]))
    window._csvSala = { nome: `arena-${s.codigo}-${norm(s.nome).replace(/[^a-z0-9]+/g, '-')}.csv`, linhas }
    abrirModal(`<h2>${esc(s.nome)}</h2><p class="sub">${esc(s.jogo)} · código ${codigoBonito(s.codigo)} · ${dataHoraBR(s.criada_em)} · ${p.ativos} participantes · ⏱️ ${s.config.tempo}s · ⭐ ${s.config.pontos}${s.config.bonus ? ' + rapidez' : ''}</p>
      <div class="duas" style="margin-top:14px;align-items:start">
        <div><h3>🏆 Ranking</h3><div class="tabela-wrap"><table class="t"><thead><tr><th>#</th><th>Nome</th><th>Cidade</th><th>Pts</th></tr></thead><tbody>${p.ranking.map(r => `<tr><td>${r.pos}</td><td><b>${esc(r.nome)}</b><br><span class="dica">${esc(r.funcao)}</span></td><td>${esc(r.cidade)}</td><td><b>${r.pontos}</b></td></tr>`).join('') || '<tr><td colspan="4" class="vazio">Ninguém jogou.</td></tr>'}</tbody></table></div></div>
        <div><h3>❗ Acerto por pergunta</h3><div class="tabela-wrap"><table class="t"><tbody>${porIdx.map((x, i) => `<tr><td style="width:30px"><b>${i + 1}</b></td><td>${esc(x.q.enunciado)}</td><td style="width:120px">${x.n ? `<div class="barrinha"><i style="width:${x.ok / x.n * 100}%;background:${x.ok / x.n < .5 ? 'var(--verm)' : 'var(--verde)'}"></i></div><span class="dica">${Math.round(x.ok / x.n * 100)}% de ${x.n}</span>` : '<span class="dica">não jogada</span>'}</td></tr>`).join('')}</tbody></table></div></div>
      </div>
      <div class="acoes"><button class="btn perigo" onclick="apagarSala('${id}')">Apagar sala</button><button class="btn" onclick="fecharModal()">Fechar</button><button class="btn pri" onclick="baixarCSVSala()">⬇️ Baixar participantes</button></div>`, { largo: true })
  } catch (e) { fecharModal(); toast(e.message, true) }
}
function baixarCSVSala() {
  const { nome, linhas } = window._csvSala
  const csv = '﻿' + linhas.map(l => l.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\n')
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = nome; a.click()
}
async function apagarSala(id) {
  if (!await confirmar('Apagar a sala?', 'Os participantes e as respostas dessa sala são apagados de vez.', 'Apagar', true)) return
  try { await api(`jg_salas?id=eq.${id}`, { method: 'DELETE' }); fecharModal(); toast('✓ Sala apagada'); telaSalas() } catch (e) { toast(e.message, true) }
}

// ════════ ACESSOS ════════
function gerarSenha() {
  const p = ['arena', 'quiz', 'giro', 'micro', 'pinhao', 'capivara', 'curitiba', 'parana', 'trilha', 'foguete', 'placar', 'trofeu', 'medalha', 'apito']
  const r = new Uint32Array(3); crypto.getRandomValues(r)
  return `${p[r[0] % p.length]}-${p[r[1] % p.length]}-${String(r[2] % 10000).padStart(4, '0')}`
}
async function telaAcessos() {
  const semAdmin = !AD.perfis.some(p => p.perfil === 'admin' && p.ativo)
  let logins = null
  try { logins = Object.fromEntries((await rpc('jg_logins')).map(l => [l.email, l])) } catch (e) {}
  const sit = p => {
    if (!logins) return ''
    const l = logins[p.email]
    if (!l || !l.tem_login) return '<span class="chip ruim">sem login</span>'
    if (p.trocar_senha) return '<span class="chip">senha provisória</span>'
    return l.ultimo_acesso ? `<span class="chip ok">entrou ${dataHoraBR(l.ultimo_acesso)}</span>` : '<span class="chip">nunca entrou</span>'
  }
  moldura('acessos', `<div class="cab"><div><h1>Acessos</h1><p class="sub"><b>Admin</b> mexe em tudo deste painel. <b>Apresentador</b> só cria salas e conduz o jogo. Quem joga não precisa de login.</p></div>
      <div class="dir"><button class="btn pri" onclick="modalPessoa()">+ Pessoa</button></div></div>
    ${AD.perfis.some(p => p.pendente) ? `<div class="cartao" style="margin-bottom:16px;border-color:#F5D78E;background:#FFFBEF"><h3>⏳ Esperando aprovação</h3><p class="sub">Criaram conta pela tela de login. Escolha o perfil e aprove, ou recuse.</p>
      <div style="display:grid;gap:8px">${AD.perfis.filter(p => p.pendente).map(p => `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 12px;background:#fff;border:1px solid var(--linha);border-radius:14px">
        <div style="flex:1;min-width:200px"><b>${esc(p.nome)}</b><br><span class="dica mono">${esc(p.email)}</span> <span class="dica">· ${dataHoraBR(p.criado_em)}</span></div>
        <select id="ap-${esc(p.email)}" style="width:auto"><option value="apresentador">Apresentador</option><option value="admin">Admin</option></select>
        <button class="btn p verde" onclick="aprovar('${esc(p.email)}')">✓ Aprovar</button><button class="btn p" onclick="recusar('${esc(p.email)}')">Recusar</button></div>`).join('')}</div></div>` : ''}
    ${semAdmin ? `<div class="aviso" style="margin-bottom:16px">⚠️ Ainda não há admin cadastrado: enquanto isso, <b>qualquer login entra como admin</b>. <button class="btn p pri" onclick="meCadastrar()">Me cadastrar como admin</button></div>` : ''}
    <div class="tabela-wrap"><table class="t"><thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Login</th><th>Situação</th><th></th></tr></thead><tbody>
    ${AD.perfis.filter(p => !p.pendente).map(p => `<tr style="${p.ativo ? '' : 'opacity:.5'}"><td><b>${esc(p.nome)}</b>${p.email === SESSAO.email ? ' <span class="chip ok">você</span>' : ''}</td><td class="mono">${esc(p.email)}</td>
      <td>${p.perfil === 'admin' ? '<span class="chip roxo">Admin</span>' : '<span class="chip">Apresentador</span>'}</td><td>${sit(p)}</td><td>${p.ativo ? '<span class="chip ok">ativo</span>' : '<span class="chip">desativado</span>'}</td>
      <td style="white-space:nowrap;text-align:right"><button class="btn p" onclick="modalPessoa('${esc(p.email)}')">Editar</button>${p.email === SESSAO.email ? '' : `<button class="btn p" onclick="modalSenha('${esc(p.email)}')">🔑 Nova senha</button><button class="btn p" title="Excluir" onclick="excluirPessoa('${esc(p.email)}')">🗑</button>`}</td></tr>`).join('') || '<tr><td colspan="6" class="vazio">Ninguém cadastrado.</td></tr>'}
    </tbody></table></div>`)
}
async function aprovar(email) {
  const perfil = document.getElementById('ap-' + email).value
  try { await api(`jg_perfis?email=eq.${encodeURIComponent(email)}`, { method: 'PATCH', body: { ativo: true, pendente: false, perfil } }); toast(`✓ Aprovado como ${perfil === 'admin' ? 'admin' : 'apresentador'}`); recarregar() }
  catch (e) { toast(e.message, true) }
}
async function recusar(email) {
  if (!await confirmar('Recusar o cadastro?', `A conta de <b>${esc(email)}</b> é apagada.`, 'Recusar', true)) return
  try { await rpc('jg_excluir_pessoa', { p_email: email }); toast('✓ Cadastro recusado'); recarregar() } catch (e) { toast(e.message, true) }
}
const unicoAdmin = email => { const a = AD.perfis.filter(p => p.perfil === 'admin' && p.ativo); return a.length === 1 && a[0].email === email }
async function meCadastrar() {
  try { await api('jg_perfis?on_conflict=email', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { email: SESSAO.email, nome: AD.nome || SESSAO.email.split('@')[0], perfil: 'admin', ativo: true, pendente: false } }); toast('✓ Você é admin'); recarregar() }
  catch (e) { toast(e.message, true) }
}
function modalPessoa(email) {
  const p = email ? AD.perfis.find(x => x.email === email) : { email: '', nome: '', perfil: 'apresentador', ativo: true }
  abrirModal(`<h2>${email ? 'Editar pessoa' : 'Nova pessoa'}</h2>
    <div class="duas"><label>Nome<input id="p-nome" value="${esc(p.nome)}"></label><label>E-mail<input id="p-email" type="email" value="${esc(p.email)}" ${email ? 'disabled' : ''}></label></div>
    <label>Perfil<select id="p-perfil"><option value="apresentador" ${p.perfil === 'apresentador' ? 'selected' : ''}>Apresentador (cria salas e conduz)</option><option value="admin" ${p.perfil === 'admin' ? 'selected' : ''}>Admin (mexe em tudo)</option></select></label>
    ${email ? `<label class="campo-check"><input type="checkbox" id="p-ativo" ${p.ativo ? 'checked' : ''}> Ativo (pode entrar)</label>`
      : `<label>Senha provisória<div class="linha-campo"><input id="p-senha" class="mono" value="${gerarSenha()}"><button class="btn" type="button" onclick="$('p-senha').value=gerarSenha()">↻</button></div></label><p class="dica">No primeiro acesso a pessoa cria a senha dela.</p>`}
    <div class="acoes"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="p-ok">${email ? 'Salvar' : 'Criar acesso'}</button></div>`)
  $('p-ok').onclick = async () => {
    const em = (email || $('p-email').value).trim().toLowerCase(), nome = $('p-nome').value.trim(), perfil = $('p-perfil').value, ativo = email ? $('p-ativo').checked : true
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(em)) return toast('E-mail inválido.', true)
    if (!nome) return toast('Coloque o nome.', true)
    if (email && unicoAdmin(em) && (perfil !== 'admin' || !ativo)) return toast('Este é o único admin: cadastre outro antes.', true)
    if (!email && AD.perfis.some(x => x.email === em)) return toast('Esse e-mail já está cadastrado.', true)
    const senha = email ? '' : $('p-senha').value.trim()
    if (!email && senha.length < 8) return toast('A senha precisa de 8 caracteres.', true)
    $('p-ok').disabled = true
    try {
      await api('jg_perfis?on_conflict=email', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { email: em, nome, perfil, ativo, pendente: false } })
      if (email) { fecharModal(); toast('✓ Salvo'); return recarregar() }
      const r = await rpc('jg_definir_login', { p_email: em, p_senha: senha })
      await recarregar()
      modalCredenciais(em, nome, senha, perfil)
    } catch (e) { toast(e.message, true); if ($('p-ok')) $('p-ok').disabled = false }
  }
}
function modalSenha(email) {
  const p = AD.perfis.find(x => x.email === email)
  abrirModal(`<h2>🔑 Nova senha provisória</h2><p class="sub">${esc(p.nome)} · ${esc(email)}</p>
    <label>Senha provisória<div class="linha-campo"><input id="s-senha" class="mono" value="${gerarSenha()}"><button class="btn" type="button" onclick="$('s-senha').value=gerarSenha()">↻</button></div></label>
    <div class="acoes"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="s-ok">Definir senha</button></div>`)
  $('s-ok').onclick = async () => {
    const senha = $('s-senha').value.trim(); if (senha.length < 8) return toast('Use pelo menos 8 caracteres.', true)
    try {
      const r = await rpc('jg_definir_login', { p_email: email, p_senha: senha }); await recarregar()
      modalCredenciais(email, p.nome, senha, p.perfil)
    } catch (e) { toast(e.message, true) }
  }
}
function modalCredenciais(email, nome, senha, perfil) {
  const base = URL_JOGAR(), pag = perfil === 'admin' ? 'admin.html' : 'apresentar.html'
  const texto = `Oi, ${primeiroNome(nome)}! Seu acesso à Arena Fomento (${perfil === 'admin' ? 'admin' : 'apresentador'}):\n${base}${pag}\nE-mail: ${email}\nSenha provisória: ${senha}\nNo primeiro acesso você cria a sua própria senha.`
  abrirModal(`<h2>✓ Acesso criado</h2><p class="sub">Passe estes dados para a pessoa. A senha não aparece de novo.</p>
    <div class="cartao mono" style="white-space:pre-wrap;line-height:1.7;background:#F5F4FB">${esc(texto)}</div>
    <div class="acoes"><button class="btn" onclick="fecharModal()">Fechar</button><button class="btn pri" id="c-cop">📋 Copiar mensagem</button></div>`)
  $('c-cop').onclick = () => navigator.clipboard.writeText(texto).then(() => toast('✓ Copiado'), () => toast('Selecione o texto e copie.', true))
}
async function excluirPessoa(email) {
  if (unicoAdmin(email)) return toast('Este é o único admin: cadastre outro antes.', true)
  if (!await confirmar('Excluir pessoa?', `${esc(email)} perde o acesso. Se o login foi criado aqui, ele é apagado. As salas que ela conduziu continuam no histórico.`, 'Excluir', true)) return
  try { await rpc('jg_excluir_pessoa', { p_email: email }); toast('✓ Excluída'); recarregar() } catch (e) { toast(e.message, true) }
}

iniciar()
