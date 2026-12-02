// Conta nova no site com o mesmo WhatsApp ou e-mail de outro cadastro (dez/2026, migração do Avec: cliente importada sem CPF
// criava um segundo cadastro ao entrar pelo site) → aviso no sino da bancada e "Juntar cadastros" com um toque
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
const avisos = (tok = rec) => { ctx.novaExecucao(); return chamar('b_avisos', { token: tok }).dados.avisos.filter((a) => a.tipo === 'duplicado'); };
let r;

console.log('— cliente importada do Avec sem CPF cria conta no site');
r = chamar('b_importarClientes', { token: adm, linhas: [{ nome: 'Fernanda Lopes', whatsapp: '(85) 99777-1111', email: 'fe@gmail.com' }, { nome: 'Gabriela Rocha', whatsapp: '85997772222' }] });
ok(r.ok, 'importação do Avec', r.erro);
const fe = ctx.lerAba('Alunos').find((a) => a.nome === 'Fernanda Lopes');
const codigoFe = ctx.normCpf(fe.cpf);
ok(!ctx.temCpfReal(codigoFe), 'Fernanda ficou com código interno (sem CPF)');
// histórico do cadastro antigo: um atendimento
chamar('b_salvarProfissional', { token: adm, profissional: { nome: 'Lia Esteticista', categorias: ['Estética facial', 'Estética corporal'], dias: [0, 1, 2, 3, 4, 5, 6], inicio: '06:00', fim: '23:00', comissao: 40 } });
let dia = ctx.somarDias(ctx.hojeTexto(), 1); while (new Date(dia + 'T12:00:00Z').getUTCDay() % 6 === 0) dia = ctx.somarDias(dia, 1);
const at = chamar('b_agendarServico', { token: rec, servicoId: 'drenagem', profissional: 'Lia Esteticista', data: dia, hora: '10:00', cpf: codigoFe, pagamento: 'no_dia' });
ok(at.ok, 'atendimento marcado no cadastro antigo', at.erro);
r = chamar('cadastrar', { endereco: END_TESTE, cpf: '529.982.247-25', nome: 'Fernanda Lopes Silva', whatsapp: '85997771111', email: 'outro@gmail.com', senha: 'abc12345' });
ok(r.ok, 'conta nova no site com o mesmo WhatsApp (e-mail diferente)', r.erro);
let lista = avisos();
let av = lista[0];
ok(lista.length === 1 && av.nome === 'Fernanda Lopes Silva' && av.cpf === '52998224725' && av.outro === codigoFe && av.outroSemCpf && av.situacao === 'separado' && /WhatsApp/.test(av.descricao) && /Fernanda Lopes \(cadastro sem CPF\)/.test(av.descricao),
  'sino: "Cadastro repetido?" com a conta nova, o cadastro antigo e o motivo (mesmo WhatsApp)', lista);
ok(avisos(lia).length === 0, 'profissional não vê esse aviso');

console.log('— juntar com um toque');
r = chamar('b_juntarCadastros', { token: lia, semCpf: codigoFe, cpf: '52998224725' });
ok(!r.ok, 'profissional não junta cadastros');
r = chamar('b_juntarCadastros', { token: rec, semCpf: codigoFe, cpf: '52998224725' });
ok(r.ok, 'recepção junta', r.erro);
const atL = ctx.lerAba('Atendimentos').find((a) => a.id === at.dados.id);
ok(ctx.normCpf(atL.cpf) === '52998224725', 'o atendimento do cadastro antigo passou para a conta do site');
ok(/^unificado/.test(String(ctx.buscarAluno(codigoFe)?.origem_cadastro || 'unificado')), 'o cadastro antigo ficou como unificado');
av = avisos()[0];
ok(av.situacao === 'juntado', 'o aviso passa a mostrar "juntado"', av);
r = chamar('b_juntarCadastros', { token: rec, semCpf: codigoFe, cpf: '52998224725' });
ok(!r.ok && /já foram juntados/.test(r.erro), 'juntar de novo é recusado', r.erro);

console.log('— e-mail igual, e pessoas diferentes com o mesmo WhatsApp');
chamar('b_importarClientes', { token: adm, linhas: [{ nome: 'Helena Prado', whatsapp: '85997773333', email: 'helena@gmail.com' }] });
r = chamar('cadastrar', { endereco: END_TESTE, cpf: '111.444.777-35', nome: 'Helena Prado', whatsapp: '85988880000', email: 'Helena@Gmail.com', senha: 'abc12345' });
ok(r.ok && avisos().some((a) => a.cpf === '11144477735' && /e-mail/.test(a.descricao)), 'mesmo e-mail também avisa', avisos());
r = chamar('cadastrar', { endereco: END_TESTE, cpf: '935.411.347-80', nome: 'Marcos Prado', whatsapp: '85988880000', email: 'marcos@gmail.com', senha: 'abc12345' });
av = avisos().find((a) => a.cpf === '93541134780');
ok(r.ok && av && !av.outroSemCpf && /outro CPF/.test(av.descricao), 'dois CPFs com o mesmo WhatsApp (família): avisa para conferir, sem juntar', av);
r = chamar('b_juntarCadastros', { token: rec, semCpf: '11144477735', cpf: '93541134780' });
ok(!r.ok && /têm CPF/.test(r.erro), 'não junta dois cadastros com CPF', r.erro);
r = chamar('cadastrar', { endereco: END_TESTE, cpf: '153.509.460-56', nome: 'Paula Nova', whatsapp: '85911112222', email: 'paula@gmail.com', senha: 'abc12345' });
ok(r.ok && !avisos().some((a) => a.cpf === '15350946056'), 'cadastro sem nada igual: sem aviso');

console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTUDO CERTO');
process.exit(falhas ? 1 : 0);
