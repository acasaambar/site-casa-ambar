/**
 * ============================================================
 *  CASA ÂMBAR — ASSINATURA PELO LINK (dez/2026)
 * ============================================================
 *  Contratação no balcão (Yoga e Pilates): a recepção pede, na ficha do cliente (aba Saúde), que a pessoa
 *  assine a ficha de saúde e/ou o contrato do plano. O sistema cria um link (#/assinar/<id>.<assinatura>)
 *  que vai pelo WhatsApp do cadastro. A pessoa abre no celular, sem senha, e assina como no site:
 *  nome completo igual ao do cadastro + desenho no quadro. Grava nas mesmas abas e pastas do site
 *  (Anamneses + "Casa Âmbar · Anamneses"; Contratos + "Casa Âmbar · Contratos"), com a origem "link" no PDF.
 *
 *  O link vale ASSINATURA_DIAS dias e uma vez só (assinou tudo = fecha). Pedir de novo para a mesma pessoa
 *  troca o link anterior. A equipe vê no sino ("assinou") e na aba Saúde da ficha.
 *  Contrato de plano já pago no balcão: a cópia em PDF vai por e-mail assim que a pessoa assina.
 * ============================================================
 */
var ASSINATURA_DIAS = 7;

function tokenAssinatura(id) {
  var assin = Utilities.computeHmacSha256Signature('assinar:' + String(id), chaveConfirmacao());
  return String(id) + '.' + assin.slice(0, 12).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function linkAssinatura(id) { return AJUSTES.siteUrl + '#/assinar/' + tokenAssinatura(id); }

function situacaoDoPedido(p) {
  var st = String(p.status || 'aberto');
  if (st === 'aberto' && String(p.expira_em || '') < agoraTexto()) return 'vencido';
  return st;
}

// o que o link pede, em texto ("sua ficha de saúde e o contrato do plano Pilates · 2x na semana")
function oQueAssinar(p, praPessoa) {
  var ficha = String(p.ficha) === 'sim', plano = String(p.plano || '');
  var partes = [];
  if (ficha) partes.push((praPessoa ? 'sua ' : '') + 'ficha de saúde');
  if (plano) partes.push('o contrato do plano ' + plano);
  return partes.join(' e ');
}

function textoWhatsAssinatura(p) {
  var ate = String(p.expira_em || '').slice(0, 10).split('-').reverse().join('/');
  return 'Olá, ' + primeiroNome(p.nome) + '! Aqui é da Casa Âmbar. Para concluir, falta assinar ' + oQueAssinar(p, true) + '. ' +
    'É só abrir o link abaixo e assinar com o dedo na tela (leva uns 3 minutos):\n' + linkAssinatura(p.id) +
    '\nO link vale até ' + ate + '. Qualquer dúvida, é só responder esta mensagem.';
}

// para a bancada (aba Saúde da ficha do cliente)
function pedidoAssinaturaPublico(p) {
  var sit = situacaoDoPedido(p);
  var r = { id: String(p.id), criadoEm: String(p.criado_em), por: String(p.por || ''), ficha: String(p.ficha) === 'sim', planoId: String(p.plano_id || ''),
    plano: String(p.plano || ''), situacao: sit, expira: String(p.expira_em || ''), fichaEm: String(p.ficha_em || ''), contrato: !!String(p.contrato_id || ''),
    assinadoEm: String(p.assinado_em || ''), vistoEm: String(p.visto_em || '') };
  if (sit === 'aberto') { r.link = linkAssinatura(p.id); r.textoWhats = textoWhatsAssinatura(p); }
  return r;
}

function pedidosAssinaturaDe(cpf) {
  return linhasDoCpf('Assinaturas', normCpf(cpf)).filter(function (p) { return p.id; }).map(pedidoAssinaturaPublico)
    .sort(function (x, y) { return y.criadoEm.localeCompare(x.criadoEm); }).slice(0, 6);
}

// último plano com contrato (mensal/trimestral de Yoga ou Pilates) pago nos últimos 120 dias que ainda não tem contrato assinado depois do pagamento
function contratoPendenteDe(cpf) {
  if (!CONTRATO_PRONTO) return null;
  cpf = normCpf(cpf);
  var contratos = contratoAssinadoDe(cpf);
  var limite = somarDias(hojeTexto(), -DIAS_VENDA_PASSADA);
  var pagos = linhasDoCpf('Pagamentos', cpf).filter(function (p) {
    return p.status === 'pago' && p.plano_id && String(p.pago_em).slice(0, 10) >= limite && planoExigeContrato(buscarPlano(String(p.plano_id)));
  }).sort(function (x, y) { return String(y.pago_em).localeCompare(String(x.pago_em)); });
  for (var i = 0; i < pagos.length; i++) {
    var pg = pagos[i];
    var tem = contratos.some(function (c) {
      return String(c.order_nsu) === String(pg.order_nsu) || (String(c.plano_id) === String(pg.plano_id) && String(c.assinado_em).slice(0, 10) >= String(pg.pago_em).slice(0, 10));
    });
    if (!tem) return { planoId: String(pg.plano_id), plano: String(buscarPlano(String(pg.plano_id)).nome), pagoEm: String(pg.pago_em).slice(0, 10), pedido: String(pg.order_nsu) };
    return null; // o mais recente já tem contrato
  }
  return null;
}

// bancada: criar o pedido (e o link) para a pessoa assinar ficha de saúde e/ou contrato
function bancada_pedirAssinatura(d, m) {
  var cpf = normCpf(d.cpf || '');
  var a = cpf ? buscarAluno(cpf) : null;
  if (!a || String(a.nome) === NOME_EXCLUIDO) throw new Error('Cliente não encontrado.');
  var plano = null;
  if (d.planoId) {
    plano = buscarPlano(String(d.planoId));
    if (!planoExigeContrato(plano)) throw new Error('O contrato é dos planos mensal e trimestral de Yoga e Pilates. Escolha um deles.');
    if (!CONTRATO_PRONTO) throw new Error('O contrato ainda não está ligado no sistema.');
  }
  // contrato pede a ficha assinada antes: se ainda não tem, o link pede as duas
  var ficha = d.ficha === true || (!!plano && estadoFicha(cpf) !== 'ok');
  if (!ficha && !plano) throw new Error('Escolha o que a pessoa vai assinar: ficha de saúde e/ou contrato.');
  var pendente = plano ? contratoPendenteDe(cpf) : null;
  var p = { id: novoId('AS'), criado_em: agoraTexto(), por: m.email, cpf: cpf, nome: String(a.nome), ficha: ficha ? 'sim' : '',
    plano_id: plano ? plano.id : '', plano: plano ? plano.nome : '', order_nsu: pendente && pendente.planoId === String(plano.id) ? pendente.pedido : '',
    expira_em: somarDias(hojeTexto(), ASSINATURA_DIAS) + ' 23:59:59', status: 'aberto' };
  var trava = LockService.getScriptLock();
  esperarTrava(trava, 15000);
  try {
    // um link aberto por pessoa: o anterior deixa de valer
    linhasDoCpf('Assinaturas', cpf).forEach(function (x) {
      if (x.id && situacaoDoPedido(x) === 'aberto') atualizarLinha('Assinaturas', x._linha, { status: 'trocado' });
    });
    adicionarLinha('Assinaturas', p);
  } finally {
    soltarTrava(trava);
  }
  registrar(m, 'pediu assinatura pelo link', a.nome + ' · ' + oQueAssinar(p, false));
  return { pedido: pedidoAssinaturaPublico(p), whatsapp: soDigitos(a.whatsapp), pedidos: pedidosAssinaturaDe(cpf) };
}

function bancada_cancelarAssinatura(d, m) {
  var p = lerAba('Assinaturas').filter(function (x) { return x.id && String(x.id) === String(d.id || ''); })[0];
  if (!p) throw new Error('Pedido de assinatura não encontrado.');
  if (situacaoDoPedido(p) === 'aberto') {
    atualizarLinha('Assinaturas', p._linha, { status: 'cancelado' });
    registrar(m, 'cancelou link de assinatura', p.nome + ' · ' + oQueAssinar(p, false));
  }
  return { pedidos: pedidosAssinaturaDe(p.cpf) };
}

// ---------- público (link sem senha) ----------
function pedidoDoLink(t) {
  t = String(t || '');
  if (!/^AS\d{12}[A-Z0-9]{5}\.[a-f0-9]{24}$/.test(t) || tokenAssinatura(t.split('.')[0]) !== t) {
    throw erroCod('Este link de assinatura não é válido. Peça um novo à Casa Âmbar pelo WhatsApp.', 'LINK');
  }
  var id = t.split('.')[0];
  var p = lerAba('Assinaturas').filter(function (x) { return String(x.id) === id; })[0];
  if (!p) throw erroCod('Este link de assinatura não é válido. Peça um novo à Casa Âmbar pelo WhatsApp.', 'LINK');
  var sit = situacaoDoPedido(p);
  if (sit === 'vencido') throw erroCod('Este link venceu. Peça um novo à Casa Âmbar pelo WhatsApp.', 'LINK');
  if (sit === 'cancelado' || sit === 'trocado') throw erroCod('Este link não vale mais (a Casa Âmbar mandou outro ou cancelou). Confira a mensagem mais nova ou fale pelo WhatsApp.', 'LINK');
  var aluno = buscarAluno(p.cpf);
  if (!aluno || String(aluno.nome) === NOME_EXCLUIDO) throw erroCod('Este link não vale mais. Fale com a Casa Âmbar pelo WhatsApp.', 'LINK');
  return { p: p, aluno: aluno, situacao: sit };
}

function estadoDoLink(p, aluno) {
  var cpf = normCpf(aluno.cpf);
  var base = { nome: String(aluno.nome), primeiroNome: primeiroNome(aluno.nome), expira: String(p.expira_em || '').slice(0, 10) };
  if (situacaoDoPedido(p) === 'assinado') return Object.assign(base, { concluido: true, oQue: oQueAssinar(p, true) });
  var pedeFicha = String(p.ficha) === 'sim', fichaFeita = !!String(p.ficha_em || '');
  var plano = p.plano_id ? buscarPlano(String(p.plano_id)) : null;
  base.concluido = false;
  base.ficha = pedeFicha ? { feita: fichaFeita, anterior: fichaFeita ? null : fichaParaFormulario(cpf) } : null;
  base.contrato = plano ? { feito: !!String(p.contrato_id || ''), plano: { id: plano.id, nome: plano.nome, tipo: plano.tipo }, titulo: CONTRATO_TITULO, versao: CONTRATO_VERSAO,
    texto: contratoParaPlano(aluno, plano), nomeCadastro: String(aluno.nome) } : null;
  return base;
}

function verAssinatura(d) {
  var x = pedidoDoLink(d.t);
  limitarPorMinutos('verassin_' + x.p.id, 40, 10);
  if (x.situacao === 'aberto' && !String(x.p.visto_em || '')) {
    try { atualizarLinha('Assinaturas', x.p._linha, { visto_em: agoraTexto() }); } catch (e) { Logger.log('visto do link: ' + e.message); }
  }
  return estadoDoLink(x.p, x.aluno);
}

// parte = 'ficha' (ficha + assinaturaNome + assinatura) ou 'contrato' (nome, aceito, imagem, assinatura, dispositivo)
function assinarPeloLink(d) {
  var x = pedidoDoLink(d.t), p = x.p, aluno = x.aluno;
  if (x.situacao === 'assinado') return estadoDoLink(p, aluno);
  var parte = String(d.parte || ''), mud = {}, plano = null;
  if (parte === 'ficha') {
    if (String(p.ficha) !== 'sim') throw new Error('Este link não pede a ficha de saúde.');
    gravarFicha(aluno, d, 'link');
    mud.ficha_em = agoraTexto();
  } else if (parte === 'contrato') {
    plano = p.plano_id ? buscarPlano(String(p.plano_id)) : null;
    if (!plano || !planoExigeContrato(plano)) throw new Error('Este link não pede contrato.');
    if (!CONTRATO_PRONTO) throw new Error('O contrato ainda não está disponível. Fale com a recepção.');
    if (String(p.ficha) === 'sim' && !String(p.ficha_em || '')) throw new Error('Assine primeiro a ficha de saúde.');
    var c = gravarContrato(aluno, plano, { nome: d.nome, aceito: d.aceito, imagem: d.imagem, assinatura: d.assinatura, dispositivo: d.dispositivo }, 'link');
    mud.contrato_id = String(c.id);
  } else {
    throw new Error('Não deu para entender o pedido. Abra o link de novo.');
  }
  var fim = false, atual = p;
  var trava = LockService.getScriptLock();
  esperarTrava(trava, 15000);
  try {
    // relê: a outra parte pode ter sido assinada em outra aba
    atual = lerAba('Assinaturas').filter(function (y) { return String(y.id) === String(p.id); })[0] || p;
    var tudo = Object.assign({}, atual, mud);
    fim = (String(tudo.ficha) !== 'sim' || !!String(tudo.ficha_em || '')) && (!String(tudo.plano_id || '') || !!String(tudo.contrato_id || ''));
    if (fim) { mud.status = 'assinado'; mud.assinado_em = agoraTexto(); }
    atualizarLinha('Assinaturas', atual._linha, mud);
  } finally {
    soltarTrava(trava);
  }
  // plano já pago no balcão: a cópia do contrato vai por e-mail agora (senão, quando o pagamento for confirmado)
  if (parte === 'contrato') {
    try {
      var pg = linhasDoCpf('Pagamentos', normCpf(aluno.cpf)).filter(function (y) {
        return y.status === 'pago' && String(y.plano_id) === String(plano.id) && (!String(p.order_nsu || '') || String(y.order_nsu) === String(p.order_nsu));
      }).sort(function (y, z) { return String(z.pago_em).localeCompare(String(y.pago_em)); })[0];
      if (pg && String(pg.pago_em).slice(0, 10) >= somarDias(hojeTexto(), -DIAS_VENDA_PASSADA)) enviarContratoPago(pg);
    } catch (e) { Logger.log('cópia do contrato pelo link: ' + e.message); }
  }
  if (fim) avisarEquipe('assinou', { cpf: aluno.cpf, nome: aluno.nome, descricao: oQueAssinar(p, false) });
  return estadoDoLink(Object.assign({}, atual, mud), aluno);
}
