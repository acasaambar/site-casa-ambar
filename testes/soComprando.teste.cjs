// Comanda: serviço "só comprando" (dez/2026, pedido da recepção: a pessoa paga agora e faz depois; o sistema exigia quem atendeu)
// + serviço feito na hora não deixa mais uma sessão sobrando no crédito (dava para usar de novo sem pagar)
const { criar } = require('./simulador.cjs');
const END_TESTE = { cep: '60150-160', endereco: 'Rua Eduardo Salgado', numero: '448', bairro: 'Aldeota', cidade: 'Fortaleza', uf: 'CE' };
const R = require('path').join(__dirname, '..', 'apps-script');
const m = criar([R + '/Codigo.gs', R + '/Seguranca.gs', R + '/Vales.gs', R + '/Bancada.gs', R + '/Relatorios.gs', R + '/Servicos.gs', R + '/Gestao.gs', R + '/Clientes.gs', R + '/Marketing.gs', R + '/Substituicoes.gs', R + '/Espera.gs', R + '/Contrato.gs']);
const { ctx, chamar, emails } = m;
let falhas = 0;
const ok = (c, msg, extra) => { if (!c) { falhas++; console.log('  ✗', msg, extra !== undefined ? JSON.stringify(extra).slice(0, 700) : ''); } else console.log('  ✓', msg); };
const linkDe = (e) => (e.body.match(/t=([a-f0-9]+)/) || [])[1];
const hoje = ctx.hojeTexto();
ctx.configurarPlanilha();
ctx.autorizarEmails(); chamar('novaSenha', { t: linkDe(emails.at(-1)), senha: 'ambar2026adm' });
const adm = chamar('b_entrar', { email: 'contato@acasaambar.com.br', senha: 'ambar2026adm' }).dados.token;
chamar('b_salvarMembro', { token: adm, membro: { email: 'bia@acasaambar.com.br', nome: 'Bia Santos', papel: 'recepcao' } });
chamar('novaSenha', { t: linkDe(emails.at(-1)), senha: 'recep2026ok' });
const rec = chamar('b_entrar', { email: 'bia@acasaambar.com.br', senha: 'recep2026ok' }).dados.token;
chamar('b_salvarProfissional', { token: adm, profissional: { nome: 'Lia Esteticista', categorias: ['Estética facial', 'Estética corporal'], dias: [0, 1, 2, 3, 4, 5, 6], inicio: '06:00', fim: '23:00', comissao: 40 } });
chamar('cadastrar', { endereco: END_TESTE, cpf: '529.982.247-25', nome: 'Maria Souza', whatsapp: '85999990000', email: 'maria@gmail.com', senha: 'abc12345' });
const MARIA = '52998224725';
const preco = Number(ctx.listarServicos(true).find((s) => s.id === 'drenagem').preco);
const credito = () => { ctx.novaExecucao(); return ctx.creditoDeServico(MARIA, 'drenagem', hoje); };
const comissoesLia = () => ctx.lerAba('Comissoes').filter((c) => c.profissional === 'Lia Esteticista' && c.status !== 'cancelada');
let r;

console.log('— serviço feito na hora não deixa sessão sobrando');
let cm = chamar('b_salvarComanda', { token: rec, comanda: { cpf: MARIA, itens: [{ tipo: 'servico', id: 'drenagem', nome: 'Drenagem', qtd: 1, profissional: 'Lia Esteticista' }] } }).dados;
r = chamar('b_fecharComanda', { token: rec, id: cm.id, pagamentos: [{ metodo: 'Pix', valor: cm.total }] });
ok(r.ok && comissoesLia().length === 1, 'fecha com comissão da Lia', r.erro);
ok(!credito(), 'nenhum crédito de sessão sobrando (antes ficava 1 sessão de graça)', credito());

console.log('— só comprando');
cm = chamar('b_salvarComanda', { token: rec, comanda: { cpf: MARIA, itens: [{ tipo: 'servico', id: 'drenagem', nome: 'Drenagem', qtd: 1 }] } }).dados;
r = chamar('b_fecharComanda', { token: rec, id: cm.id, pagamentos: [{ metodo: 'Pix', valor: cm.total }] });
ok(!r.ok && /Só comprando/.test(r.erro), 'sem quem atendeu, a mensagem indica "Só comprando"', r.erro);
cm = chamar('b_salvarComanda', { token: rec, comanda: { id: cm.id, itens: cm.itens.map((i) => ({ ...i, paraDepois: true })) } }).dados;
ok(cm.itens[0].paraDepois && !cm.itens[0].profissional && cm.total === preco, 'o item fica "só comprando", com o preço normal', cm.itens[0]);
r = chamar('b_fecharComanda', { token: rec, id: cm.id, pagamentos: [{ metodo: 'Cartão de crédito', bandeira: 'Visa', parcelas: 3, valor: cm.total }] });
ok(r.ok, 'fecha sem escolher profissional', r.erro);
ok(comissoesLia().length === 1, 'nenhuma comissão agora (ninguém atendeu ainda)');
const c1 = credito();
ok(c1 && c1.restantes === 1, 'a pessoa fica com 1 sessão de Drenagem para agendar', c1);
console.log('— depois, a sessão é agendada e feita');
let dia = ctx.somarDias(hoje, 1); while (new Date(dia + 'T12:00:00Z').getUTCDay() % 6 === 0) dia = ctx.somarDias(dia, 1);
r = chamar('b_agendarServico', { token: rec, servicoId: 'drenagem', profissional: 'Lia Esteticista', data: dia, hora: '10:00', cpf: MARIA, pagamento: 'pacote' });
ok(r.ok && ctx.lerAba('Atendimentos').find((a) => a.id === r.dados.id).credito_id === c1.id, 'o horário usa a sessão comprada', r.erro || r.dados);
ok(!ctx.creditoDeServico(MARIA, 'drenagem', dia), 'a sessão foi usada');
const at = ctx.lerAba('Atendimentos').find((a) => a.id === r.dados.id);
chamar('b_atualizarAtendimento', { token: rec, id: at.id, status: 'atendido' });
const k = ctx.lerAba('Comissoes').find((x) => x.ref === at.id);
ok(k && Number(k.base) > 0 && Number(k.base) < preco, 'ao ser feita, a Lia ganha a comissão (sobre o líquido do cartão)', k);

console.log('— conserto dos créditos que sobraram (uma vez)');
// imita o jeito antigo: serviço feito na hora com crédito de 1 sessão ativo
cm = chamar('b_salvarComanda', { token: rec, comanda: { cpf: MARIA, itens: [{ tipo: 'servico', id: 'drenagem', nome: 'Drenagem', qtd: 1, profissional: 'Lia Esteticista' }] } }).dados;
chamar('b_fecharComanda', { token: rec, id: cm.id, pagamentos: [{ metodo: 'Pix', valor: cm.total }], confirmarRepetida: [], motivoRepetida: 'teste' });
const pgNaHora = ctx.lerAba('Pagamentos').filter((p) => p.comanda === cm.id)[0];
ctx.novaExecucao();
ctx.adicionarLinha('Creditos', { id: 'C' + String(pgNaHora.order_nsu).slice(1), cpf: MARIA, nome: 'Maria Souza', plano_id: 'drenagem', descricao: 'Drenagem Linfática', modalidade: 'Serviço', tipo: 'servico',
  aulas_semana: 0, aulas_total: 1, inicio: hoje, fim: ctx.somarDias(hoje, 90), origem: 'comanda ' + pgNaHora.order_nsu, ativo: 'SIM' });
ctx.confirmarGravacoes && ctx.confirmarGravacoes();
ok(!!credito(), '(crédito sobrando, como era antes)', { pg: pgNaHora && pgNaHora.order_nsu, cred: ctx.lerAba('Creditos').filter((c) => c.plano_id === 'drenagem').map((c) => [c.id, c.ativo, c.inicio, c.fim, c.aulas_total]) });
delete m.props.REPARO_SERVICO_NA_HORA;
ctx.novaExecucao();
r = chamar('b_resumo', { token: adm });
ok(r.ok && !credito(), 'abrir a bancada desativa o crédito que sobrou', credito());
ok(m.props.REPARO_SERVICO_NA_HORA === '1', 'o conserto roda uma vez só');

console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTUDO CERTO');
process.exit(falhas ? 1 : 0);
