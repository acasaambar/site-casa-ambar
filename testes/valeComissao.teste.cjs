// Comissão de serviço pago com vale-presente na comanda (dez/2026, caso Liv → José: vale de consulta de fisioterapia;
// o item ficava R$ 0,00 e a comissão de quem atendeu não saía). O vale vendido não gera comissão; ela nasce quando o serviço é feito.
// A parte paga com vale vale o líquido da venda do vale (vendido no cartão/link = menos a taxa da maquininha).
const { criar } = require('./simulador.cjs');
const END_TESTE = { cep: '60150-160', endereco: 'Rua Eduardo Salgado', numero: '448', bairro: 'Aldeota', cidade: 'Fortaleza', uf: 'CE' };
const R = require('path').join(__dirname, '..', 'apps-script');
const m = criar([R + '/Codigo.gs', R + '/Seguranca.gs', R + '/Vales.gs', R + '/Bancada.gs', R + '/Relatorios.gs', R + '/Servicos.gs', R + '/Gestao.gs', R + '/Clientes.gs', R + '/Marketing.gs', R + '/Substituicoes.gs', R + '/Espera.gs', R + '/Contrato.gs']);
const { ctx, chamar, emails } = m;
let falhas = 0;
const ok = (c, msg, extra) => { if (!c) { falhas++; console.log('  ✗', msg, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } else console.log('  ✓', msg); };
const linkDe = (e) => (e.body.match(/t=([a-f0-9]+)/) || [])[1];
const hoje = ctx.hojeTexto();
ctx.configurarPlanilha();
ctx.autorizarEmails(); chamar('novaSenha', { t: linkDe(emails.at(-1)), senha: 'ambar2026adm' });
const adm = chamar('b_entrar', { email: 'contato@acasaambar.com.br', senha: 'ambar2026adm' }).dados.token;
chamar('b_salvarMembro', { token: adm, membro: { email: 'bia@acasaambar.com.br', nome: 'Bia Santos', papel: 'recepcao' } });
chamar('novaSenha', { t: linkDe(emails.at(-1)), senha: 'recep2026ok' });
const rec = chamar('b_entrar', { email: 'bia@acasaambar.com.br', senha: 'recep2026ok' }).dados.token;
chamar('b_salvarProfissional', { token: adm, profissional: { nome: 'Lia Esteticista', categorias: ['Estética facial', 'Estética corporal'], dias: [0, 1, 2, 3, 4, 5, 6], inicio: '06:00', fim: '23:00', comissao: 40 } });
chamar('b_salvarProfissional', { token: adm, profissional: { nome: 'Mara Facial', categorias: ['Estética facial', 'Estética corporal'], dias: [0, 1, 2, 3, 4, 5, 6], inicio: '06:00', fim: '23:00', comissao: 30 } });
chamar('cadastrar', { endereco: END_TESTE, cpf: '529.982.247-25', nome: 'Liv Souza', whatsapp: '85999990000', email: 'liv@gmail.com', senha: 'abc12345' });
chamar('cadastrar', { endereco: END_TESTE, cpf: '111.444.777-35', nome: 'José Souza', whatsapp: '85999991111', email: 'jose@gmail.com', senha: 'abc12345' });
const preco = Number(ctx.listarServicos(true).find((s) => s.id === 'drenagem').preco);
const comissoes = (nome) => ctx.lerAba('Comissoes').filter((c) => c.profissional === nome && c.status !== 'cancelada');
let r;

console.log('— vale de um serviço vendido na comanda');
// vendido como a Liv: Link InfinitePay, Mastercard, 4x (taxa 7,91%)
const TAXA = Number(ctx.AJUSTES.taxas.link[3]);
const liq = (v) => Math.round(v * (1 - TAXA / 100) * 100) / 100;
const venderVale = (vale = { tipo: 'plano', planoId: 'drenagem', nome: 'José' }) => {
  const cv = chamar('b_salvarComanda', { token: rec, comanda: { cpf: '52998224725', itens: [{ tipo: 'vale', vale }] } }).dados;
  const f = chamar('b_fecharComanda', { token: rec, id: cv.id, pagamentos: [{ metodo: 'Link InfinitePay', bandeira: 'Mastercard', parcelas: 4, valor: cv.total }] });
  return f.ok ? f.dados.valesCriados[0].codigo : (console.log(f.erro), '');
};
const vale1 = venderVale();
ok(!!vale1, 'Liv compra o vale da drenagem para o José');
ok(comissoes('Lia Esteticista').length === 0, 'vender o vale não gera comissão (ninguém atendeu ainda)');

console.log('— José usa o vale no atendimento marcado na agenda');
let dia = ctx.somarDias(hoje, 1); while (new Date(dia + 'T12:00:00Z').getUTCDay() % 6 === 0) dia = ctx.somarDias(dia, 1);
const at = chamar('b_agendarServico', { token: rec, servicoId: 'drenagem', profissional: 'Lia Esteticista', data: dia, hora: '10:00', cpf: '11144477735', pagamento: 'no_dia' }).dados.id;
let cm = chamar('b_comandaDoAtendimento', { token: rec, atendimentoId: at }).dados;
cm = chamar('b_salvarComanda', { token: rec, comanda: { id: cm.id, itens: cm.itens, codigo: vale1 } }).dados;
ok(cm.total === 0 && cm.itens[0].vale, 'com o código do vale a comanda fica R$ 0,00', cm);
r = chamar('b_fecharComanda', { token: rec, id: cm.id, pagamentos: [] });
ok(r.ok, 'fecha a comanda sem receber nada', r.erro);
const atLinha = ctx.lerAba('Atendimentos').find((a) => a.id === at);
ok(Math.abs(ctx.fatorDoVale(vale1) - (1 - TAXA / 100)) < 1e-9, `o vale vendido no link 4x vale ${100 - TAXA}% (fator da venda)`, ctx.fatorDoVale(vale1));
ok(Number(atLinha.valor) === preco && atLinha.status === 'atendido', 'o atendimento guarda o valor cheio do serviço (pago pelo vale)', atLinha);
let k = comissoes('Lia Esteticista');
ok(TAXA > 0 && k.length === 1 && Number(k[0].base) === liq(preco) && Number(k[0].valor) === Math.round(liq(preco) * 40) / 100, `comissão da Lia sobre o líquido da venda do vale (${preco} − ${TAXA}% = ${liq(preco)})`, k);

console.log('— serviço feito na hora, pago com vale no item');
const vale2 = venderVale();
let cm2 = chamar('b_salvarComanda', { token: rec, comanda: { cpf: '11144477735', codigo: vale2, itens: [{ tipo: 'servico', id: 'drenagem', nome: 'Drenagem', qtd: 1, profissional: 'Mara Facial' }] } }).dados;
ok(cm2.total === 0, 'comanda de R$ 0,00 com o vale', cm2);
r = chamar('b_fecharComanda', { token: rec, id: cm2.id, pagamentos: [] });
k = comissoes('Mara Facial');
ok(r.ok && k.length === 1 && Number(k[0].base) === liq(preco), 'comissão da Mara sobre o líquido da venda do vale', r.erro || k);

console.log('— vale em R$ usado no Receber (forma Vale-presente)');
const valeR = venderVale({ tipo: 'valor', valor: preco, nome: 'José' });
const at2 = chamar('b_agendarServico', { token: rec, servicoId: 'drenagem', profissional: 'Lia Esteticista', data: dia, hora: '14:00', cpf: '11144477735', pagamento: 'no_dia' }).dados.id;
let cm3 = chamar('b_comandaDoAtendimento', { token: rec, atendimentoId: at2 }).dados;
r = chamar('b_fecharComanda', { token: rec, id: cm3.id, pagamentos: [{ metodo: 'Vale-presente', codigo: valeR, valor: cm3.total }] });
const k2 = ctx.lerAba('Comissoes').find((c) => c.ref === at2);
ok(r.ok && k2 && Number(k2.base) === liq(preco), 'comissão sobre o líquido da venda do vale', r.erro || k2);

console.log('— vale de cortesia (sem venda): conta o valor cheio');
ok(ctx.fatorDoVale('NAO-EXISTE') === 1, 'vale sem venda registrada = sem taxa');

console.log('— conserto dos casos antigos (atendimento ficou R$ 0,00 e sem comissão)');
ctx.atualizarLinha('Atendimentos', ctx.lerAba('Atendimentos').find((a) => a.id === at)._linha, { valor: 0 });
ctx.atualizarLinha('Comissoes', ctx.lerAba('Comissoes').find((c) => c.profissional === 'Lia Esteticista')._linha, { status: 'cancelada' });
ctx.atualizarLinha('Comissoes', ctx.lerAba('Comissoes').find((c) => c.profissional === 'Mara Facial')._linha, { status: 'cancelada' });
ok(!comissoes('Lia Esteticista').some((c) => c.ref === at) && comissoes('Mara Facial').length === 0, '(como estava antes da correção)');
r = chamar('b_comissoes', { token: adm, mes: hoje.slice(0, 7) });
m.props.REPARO_VALE_COMANDA = '1'; // a 1ª versão do conserto já rodou (base sem a taxa do vale)
ctx.atualizarLinha('Comissoes', ctx.lerAba('Comissoes').find((c) => c.ref === at2)._linha, { base: preco, valor: Math.round(preco * 40) / 100 });
ctx.novaExecucao();
r = chamar('b_comissoes', { token: adm, mes: hoje.slice(0, 7) });
const lia = comissoes('Lia Esteticista');
ok(r.ok && lia.length === 2 && lia.every((c) => Number(c.base) === liq(preco)), 'abrir Comissões refaz as comissões pagas com vale, sobre o líquido', lia);
ok(Number(ctx.lerAba('Atendimentos').find((a) => a.id === at).valor) === preco, 'e o atendimento volta a ter o valor cheio');
ok(comissoes('Mara Facial').length === 1 && Number(comissoes('Mara Facial')[0].base) === liq(preco), 'e a do serviço feito na hora', comissoes('Mara Facial'));
ctx.atualizarLinha('Comissoes', ctx.lerAba('Comissoes').find((c) => c.profissional === 'Mara Facial' && c.status !== 'cancelada')._linha, { status: 'cancelada' });
ctx.novaExecucao();
chamar('b_comissoes', { token: adm, mes: hoje.slice(0, 7) });
ok(comissoes('Mara Facial').length === 0, 'o conserto roda uma vez só (não refaz o que a administração cancelou depois)');

console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTUDO CERTO');
process.exit(falhas ? 1 : 0);
