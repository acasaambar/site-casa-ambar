// Recibo de compra (dez/2026): comanda fechada ou venda fora de comanda → link público assinado, texto para o WhatsApp e envio por e-mail
const { criar } = require('./simulador.cjs');
const END_TESTE = { cep: '60150-160', endereco: 'Rua Eduardo Salgado', numero: '448', bairro: 'Aldeota', cidade: 'Fortaleza', uf: 'CE' };
const R = require('path').join(__dirname, '..', 'apps-script');
const m = criar([R + '/Codigo.gs', R + '/Seguranca.gs', R + '/Vales.gs', R + '/Bancada.gs', R + '/Relatorios.gs', R + '/Servicos.gs', R + '/Gestao.gs', R + '/Clientes.gs', R + '/Marketing.gs', R + '/Substituicoes.gs', R + '/Espera.gs', R + '/Contrato.gs']);
const { ctx, chamar, emails } = m;
let falhas = 0;
const ok = (c, msg, extra) => { if (!c) { falhas++; console.log('  ✗', msg, extra !== undefined ? JSON.stringify(extra).slice(0, 700) : ''); } else console.log('  ✓', msg); };
const linkDe = (e) => (e.body.match(/t=([a-f0-9]+)/) || [])[1];
ctx.configurarPlanilha();
ctx.autorizarEmails(); chamar('novaSenha', { t: linkDe(emails.at(-1)), senha: 'ambar2026adm' });
const adm = chamar('b_entrar', { email: 'contato@acasaambar.com.br', senha: 'ambar2026adm' }).dados.token;
chamar('b_salvarMembro', { token: adm, membro: { email: 'bia@acasaambar.com.br', nome: 'Bia Santos', papel: 'recepcao' } });
chamar('novaSenha', { t: linkDe(emails.at(-1)), senha: 'recep2026ok' });
const rec = chamar('b_entrar', { email: 'bia@acasaambar.com.br', senha: 'recep2026ok' }).dados.token;
chamar('b_salvarMembro', { token: adm, membro: { email: 'lia@gmail.com', nome: 'Lia Esteticista', papel: 'professora', professorNome: 'Lia Esteticista' } });
chamar('novaSenha', { t: linkDe(emails.at(-1)), senha: 'liamoura2026' });
const lia = chamar('b_entrar', { email: 'lia@gmail.com', senha: 'liamoura2026' }).dados.token;
chamar('b_salvarProfissional', { token: adm, profissional: { nome: 'Lia Esteticista', categorias: ['Estética facial', 'Estética corporal'], dias: [0, 1, 2, 3, 4, 5, 6], inicio: '06:00', fim: '23:00', comissao: 40 } });
chamar('cadastrar', { endereco: END_TESTE, cpf: '529.982.247-25', nome: 'Maria Souza', whatsapp: '85999990000', email: 'maria@gmail.com', senha: 'abc12345' });
const MARIA = '52998224725';
const tokenDe = (link) => link.split('#/recibo/')[1];
let r;

console.log('— venda do balcão');
r = chamar('b_vender', { token: rec, cpf: MARIA, planoId: 'yoga-avulsa', metodo: 'Cartão de crédito', bandeira: 'Visa', parcelas: 2 });
const nsu = r.dados.orderNsu || r.dados.vendas?.[0]?.orderNsu;
ok(r.ok && nsu, 'venda registrada', r.erro || r.dados);
r = chamar('b_recibo', { token: rec, ref: nsu });
const rb = r.dados;
ok(r.ok && rb.recibo.itens.length === 1 && rb.recibo.total === 63 && rb.recibo.formas[0].forma === 'Cartão de crédito Visa 2x', 'recibo com o item, o total e a forma (cartão Visa 2x)', r.erro || rb && rb.recibo);
ok(rb.email === 'maria@gmail.com' && rb.whatsapp === '85999990000' && !('cpf' in rb.recibo), 'traz o e-mail e o WhatsApp do cadastro (CPF não vai)', rb);
ok(/#\/recibo\/[A-Z0-9]+\.[a-f0-9]{24}$/.test(rb.link) && rb.textoWhats.includes(rb.link) && /Maria/.test(rb.textoWhats) && /R\$\s?63,00/.test(rb.textoWhats), 'link assinado e texto pronto para o WhatsApp', rb.textoWhats);

console.log('— link público');
r = chamar('verRecibo', { t: tokenDe(rb.link) });
ok(r.ok && r.dados.total === 63 && r.dados.nome === 'Maria Souza' && !('whatsapp' in r.dados) && !('cpf' in r.dados), 'abre sem senha, sem CPF nem contato', r.erro || r.dados);
const t = tokenDe(rb.link);
r = chamar('verRecibo', { t: t.slice(0, -1) + (t.endsWith('0') ? '1' : '0') });
ok(!r.ok && /não é válido/.test(r.erro), 'assinatura trocada é recusada');
r = chamar('verRecibo', { t: 'B123456789012.' + t.split('.')[1] });
ok(!r.ok, 'número de outra venda com a assinatura desta é recusado');

console.log('— e-mail');
const antes = emails.length;
r = chamar('b_enviarRecibo', { token: rec, ref: nsu, email: 'Maria@Gmail.com ' });
const em = emails.at(-1);
ok(r.ok && emails.length === antes + 1 && em.to === 'maria@gmail.com' && /recibo/i.test(em.subject) && em.htmlBody.includes('Yoga') && em.htmlBody.includes(rb.link), 'manda o recibo por e-mail com os itens e o link', r.erro || em && em.subject);
r = chamar('b_enviarRecibo', { token: rec, ref: nsu, email: 'nao-e-email' });
ok(!r.ok && /e-mail válido/.test(r.erro), 'e-mail inválido é recusado');
ok(ctx.lerAba('Registro').some((x) => x.acao === 'enviou recibo por e-mail'), 'o envio fica no Registro');

console.log('— comanda: desconto, pagamento dividido e vale no item');
const cv = chamar('b_salvarComanda', { token: rec, comanda: { cpf: MARIA, itens: [{ tipo: 'vale', vale: { tipo: 'plano', planoId: 'drenagem', nome: 'José' } }] } }).dados;
const vale = chamar('b_fecharComanda', { token: rec, id: cv.id, pagamentos: [{ metodo: 'Pix', valor: cv.total }] }).dados.valesCriados[0].codigo;
const precoDren = Number(ctx.listarServicos(true).find((s) => s.id === 'drenagem').preco);
let cm = chamar('b_salvarComanda', { token: rec, comanda: { cpf: MARIA, codigo: vale, itens: [
  { tipo: 'servico', id: 'drenagem', nome: 'Drenagem', qtd: 1, profissional: 'Lia Esteticista' },
  { tipo: 'plano', id: 'pilates-avulsa', nome: 'Pilates', qtd: 1, descontoTipo: 'valor', descontoValor: 5, motivoDesconto: 'cliente antiga' }] } }).dados;
r = chamar('b_recibo', { token: rec, ref: cm.id });
ok(!r.ok && /aberta/.test(r.erro), 'comanda aberta ainda não tem recibo');
r = chamar('b_fecharComanda', { token: rec, id: cm.id, pagamentos: [{ metodo: 'Pix', valor: 30 }, { metodo: 'Dinheiro', valor: cm.total - 30 }] });
ok(r.ok, 'comanda fechada', r.erro);
r = chamar('b_recibo', { token: rec, ref: cm.id });
const rc = r.dados && r.dados.recibo;
ok(r.ok && rc.itens.length === 2 && rc.desconto === 5 && rc.total === precoDren + 70, 'recibo da comanda: 2 itens, desconto de R$ 5 e total com o vale', r.erro || rc);
ok(rc.itens[0].obs === 'pago com vale-presente' && rc.formas.map((f) => f.forma).join('+') === 'Pix+Dinheiro+Vale-presente' && rc.formas.find((f) => f.forma === 'Vale-presente').valor === precoDren, 'o vale aparece como forma de pagamento (não como desconto)', rc.formas);
ok(!JSON.stringify(rc).includes(vale), 'o código do vale não aparece no recibo');
const linhaCm = ctx.lerAba('Pagamentos').find((p) => p.comanda === cm.id);
r = chamar('b_recibo', { token: rec, ref: linhaCm.order_nsu });
ok(r.ok && r.dados.ref === cm.id, 'venda de comanda abre o recibo da comanda inteira', r.erro || r.dados.ref);

console.log('— venda do balcão com vários itens');
r = chamar('b_vender', { token: rec, cpf: MARIA, itens: [{ planoId: 'pilates-avulsa' }, { planoId: 'yoga-avulsa' }], metodo: 'Pix', confirmarRepetida: [], motivoRepetida: 'teste' });
ok(r.ok, 'venda com 2 itens', r.erro);
const ultima = ctx.lerAba('Pagamentos').filter((p) => /^Venda com 2 itens/.test(String(p.observacao)));
r = chamar('b_recibo', { token: rec, ref: ultima[0].order_nsu });
ok(r.ok && r.dados.recibo.itens.length === 2 && r.dados.recibo.total === 138 && r.dados.recibo.formas.length === 1 && r.dados.recibo.formas[0].valor === 138, 'um recibo só com os 2 itens e a forma somada', r.erro || r.dados.recibo);

console.log('— quem pode e quando');
r = chamar('b_recibo', { token: lia, ref: nsu });
ok(!r.ok, 'profissional não emite recibo');
r = chamar('b_recibo', { token: adm, ref: nsu });
ok(r.ok, 'administração emite');
chamar('b_estornar', { token: adm, orderNsu: nsu, motivo: 'teste do recibo' });
r = chamar('b_recibo', { token: adm, ref: nsu });
ok(!r.ok && /estornado/.test(r.erro), 'venda estornada não tem recibo', r.erro);
r = chamar('verRecibo', { t });
ok(!r.ok && /não vale mais/.test(r.erro), 'o link de uma venda estornada avisa que não vale mais', r.erro);
r = chamar('b_recibo', { token: rec, ref: 'X123' });
ok(!r.ok, 'número inválido é recusado');

console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTUDO CERTO');
process.exit(falhas ? 1 : 0);
