// Receber a aula (e aula avulsa já paga) em Permuta ou Cortesia (dez/2026, pedido da recepção: influenciadora veio em permuta)
// Permuta: não entra no caixa nem na maquininha, aparece em "Permutas do dia" e a comissão da professora sai sobre o valor cheio.
const { m, adm } = require('./servidor.cjs');
const { ctx, chamar } = m;
let falhas = 0;
const ok = (c, msg, extra) => { if (!c) { falhas++; console.log('  ✗', msg, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } else console.log('  ✓', msg); };
const hoje = ctx.hojeTexto();
const rec = chamar('b_entrar', { email: 'bia@acasaambar.com.br', senha: 'recep2026ok' }).dados.token;
const reservaDe = (id) => { ctx.novaExecucao(); return ctx.lerAba('Reservas').find((r) => String(r.id) === String(id)); };
const pagamentosDe = (cpf) => { ctx.novaExecucao(); return ctx.lerAba('Pagamentos').filter((p) => ctx.normCpf(p.cpf) === ctx.normCpf(cpf)); };

// aulas de Pilates que já terminaram (a comissão só conta depois da aula)
const pilatesPassadas = ctx.gerarAulas(ctx.somarDias(hoje, -20), 14).filter((a) => a.modalidade === 'Pilates' && a.professor);
const a1 = pilatesPassadas[0], a2 = pilatesPassadas[1];
ok(a1 && a2, 'há aulas de Pilates passadas no simulador');
const prof = a1.professor;
const avulsa = ctx.buscarPlano('pilates-avulsa');
ok(avulsa && avulsa.preco > 0, 'existe aula avulsa de Pilates', avulsa);
chamar('b_salvarPagamentoAulas', { token: adm, wellhubValor: 0, professoras: [...new Set(pilatesPassadas.map((a) => a.professor))].map((nome) => ({
  nome, pilatesPct: 50, desde: ctx.somarDias(hoje, -60), modalidades: ['Pilates'], ativo: true })) });

const cpfA = chamar('b_novoAluno', { token: rec, nome: 'Influenciadora Permuta Teste', whatsapp: '85977771111' }).dados.cpf;
const cpfB = chamar('b_novoAluno', { token: rec, nome: 'Parceira Agendada Teste', whatsapp: '85977772222' }).dados.cpf;
const cpfC = chamar('b_novoAluno', { token: rec, nome: 'Convidada Cortesia Teste', whatsapp: '85977773333' }).dados.cpf;

console.log('— receber a aula em permuta');
let r = chamar('b_agendar', { token: rec, aulaId: a1.id, cpf: cpfA, forma: 'pagar', encaixe: true });
ok(r.ok, 'aula de Pilates marcada para pagar depois', r.erro);
const resA = r.dados.id;
const caixaAntes = ctx.resumoCaixa(hoje);
r = chamar('b_receberAula', { token: rec, reservaId: resA, metodo: 'Permuta' });
ok(!r.ok && /com quem/.test(r.erro), 'permuta sem dizer com quem é recusada', r.erro);
r = chamar('b_receberAula', { token: rec, reservaId: resA, metodo: 'Permuta', parceiro: 'ab' });
ok(!r.ok, 'parceiro com menos de 3 letras é recusado', r.erro);
r = chamar('b_receberAula', { token: rec, reservaId: resA, metodo: 'Permuta', parceiro: '@perfil.teste', formas: [{ metodo: 'Pix', valor: 10 }, { metodo: 'Dinheiro' }] });
ok(!r.ok && /não se divide/.test(r.erro), 'permuta não se divide em formas', r.erro);
r = chamar('b_receberAula', { token: rec, reservaId: resA, metodo: 'Permuta', parceiro: '@perfil.teste' });
ok(r.ok && /Permuta/.test(r.dados.forma), 'recebeu em permuta', r.erro || r.dados);
const pgA = pagamentosDe(cpfA).find((p) => p.plano_id === 'pilates-avulsa');
ok(pgA && pgA.status === 'pago' && ctx.numero(pgA.valor) === 0 && ctx.numero(pgA.permuta) === avulsa.preco, 'venda paga com valor 0 no caixa e a permuta com o valor cheio', pgA);
ok(pgA && /perfil\.teste/.test(ctx.semAspaDeFormula(pgA.permuta_com)) && /Permuta com/.test(pgA.observacao), 'guarda com quem foi a permuta', pgA && [pgA.permuta_com, pgA.observacao]);
ok(String(reservaDe(resA).credito_id) === 'C' + String(pgA.order_nsu).slice(1), 'a reserva fica ligada à venda (não está mais "a pagar")', reservaDe(resA).credito_id);
const caixaDepois = ctx.resumoCaixa(hoje);
ok(caixaDepois.permutas.some((x) => /Influenciadora/.test(x.nome) && x.valor === avulsa.preco && /perfil/.test(x.com)), 'aparece em "Permutas do dia"', caixaDepois.permutas);
ok(!caixaDepois.lancamentos.some((l) => /Influenciadora/.test(l.nome)), 'não aparece nos lançamentos do caixa', caixaDepois.lancamentos.slice(-2));
ok(JSON.stringify(caixaDepois.porForma || caixaDepois.formas || null) === JSON.stringify(caixaAntes.porForma || caixaAntes.formas || null), 'as formas do caixa não mudam');

console.log('— comissão da professora sobre o valor cheio');
r = chamar('b_comissoes', { token: adm, mes: a1.data.slice(0, 7) });
const kA = (r.dados && r.dados.lista || []).find((c) => String(c.id) === 'Kaula:' + resA);
ok(kA && kA.base === avulsa.preco && kA.valor === ctx.dinheiro(avulsa.preco * 0.5), 'comissão do Pilates = 50% de ' + avulsa.preco, kA || (r.dados && r.dados.lista || []).filter((c) => c.origem === 'aula').slice(0, 3));

console.log('— recibo da permuta');
r = chamar('b_recibo', { token: rec, ref: pgA.order_nsu });
ok(r.ok && r.dados.recibo.total === avulsa.preco && r.dados.recibo.formas.some((f) => f.forma === 'Permuta'), 'recibo mostra o valor da aula e "Permuta"', r.erro || r.dados.recibo);

console.log('— aula avulsa "já pagou" em permuta ao agendar');
r = chamar('b_agendar', { token: rec, aulaId: a2.id, cpf: cpfB, forma: 'avulsa', metodo: 'Permuta', parceiro: 'Blog Parceiro', encaixe: true });
ok(r.ok && /Permuta/.test(r.dados.forma), 'agendou já paga em permuta', r.erro || r.dados);
const pgB = pagamentosDe(cpfB).find((p) => p.plano_id === 'pilates-avulsa');
ok(pgB && ctx.numero(pgB.valor) === 0 && ctx.numero(pgB.permuta) === avulsa.preco, 'venda em permuta, fora do caixa', pgB);
const resB = r.dados.id;
r = chamar('b_comissoes', { token: adm, mes: a2.data.slice(0, 7) });
const kB = (r.dados && r.dados.lista || []).find((c) => String(c.id) === 'Kaula:' + resB);
ok(kB && kB.base === avulsa.preco, 'comissão também sobre o valor cheio', kB);

console.log('— permuta só onde a tela oferece');
r = chamar('b_vender', { token: rec, cpf: cpfB, planoId: 'pilates-avulsa', metodo: 'Permuta', parceiro: 'Blog Parceiro' });
ok(!r.ok && /Escolha como foi pago/.test(r.erro), 'Vender (balcão) não aceita permuta', r.erro);

console.log('— receber a aula como cortesia');
r = chamar('b_agendar', { token: rec, aulaId: a2.id, cpf: cpfC, forma: 'pagar', encaixe: true });
const resC = r.dados && r.dados.id;
const antesC = pagamentosDe(cpfC).length;
r = chamar('b_receberAula', { token: rec, reservaId: resC, metodo: 'Cortesia' });
ok(r.ok && r.dados.forma === 'Cortesia', 'recebeu como cortesia', r.erro || r.dados);
ok(String(reservaDe(resC).credito_id) === 'CORTESIA' && pagamentosDe(cpfC).length === antesC, 'a reserva vira cortesia, sem venda', reservaDe(resC).credito_id);
r = chamar('b_receberAula', { token: rec, reservaId: resC, metodo: 'Pix' });
ok(!r.ok && /já está paga/.test(r.erro), 'receber de novo é recusado', r.erro);

console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
