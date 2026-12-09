// Ficha de saúde ASSINADA (dez/2026, pedido da dona: "tudo é pra ser assinado"): nome completo + desenho, como o contrato
const { criar } = require('./simulador.cjs');
const END_TESTE = { cep: '60150-160', endereco: 'Rua Eduardo Salgado', numero: '448', bairro: 'Aldeota', cidade: 'Fortaleza', uf: 'CE' };
const R = require('path').join(__dirname, '..', 'apps-script');
const m = criar([R + '/Codigo.gs', R + '/Seguranca.gs', R + '/Vales.gs', R + '/Bancada.gs', R + '/Relatorios.gs', R + '/Servicos.gs', R + '/Gestao.gs', R + '/Clientes.gs', R + '/Marketing.gs', R + '/Substituicoes.gs', R + '/Espera.gs', R + '/Contrato.gs']);
const { ctx, chamar, emails } = m;
let falhas = 0;
const ok = (c, msg, extra) => { if (!c) { falhas++; console.log('  ✗', msg, extra !== undefined ? JSON.stringify(extra).slice(0, 500) : ''); } else console.log('  ✓', msg); };
const linkDe = (e) => (e.body.match(/t=([a-f0-9]+)/) || [])[1];
const DESENHO = 'data:image/png;base64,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'; // assinatura desenhada de teste (PNG)
const FICHA = { emergencia_nome: 'Mãe', emergencia_telefone: '85999998888', parq_1: 'nao', parq_2: 'nao', parq_3: 'nao', parq_4: 'nao', parq_5: 'nao', parq_6: 'nao', parq_7: 'nao', declaracao: true, consentimento: true, data_nascimento: '1990-05-12' };
ctx.configurarPlanilha();
ctx.autorizarEmails(); chamar('novaSenha', { t: linkDe(emails.at(-1)), senha: 'ambar2026adm' });
const adm = chamar('b_entrar', { email: 'contato@acasaambar.com.br', senha: 'ambar2026adm' }).dados.token;
const cadastrar = (cpf, nome) => chamar('cadastrar', { endereco: END_TESTE, cpf, nome, whatsapp: '85999990000', email: nome.split(' ')[0].toLowerCase() + '@gmail.com', senha: 'abc12345' }).dados;
const fichaDe = (cpf) => { ctx.novaExecucao(); return ctx.lerAba('Anamneses').find((f) => ctx.normCpf(f.cpf) === ctx.normCpf(cpf)); };
const aula = () => ctx.gerarAulas().find((a) => a.modalidade === 'Pilates' && ctx.inicio(a) > new Date(Date.now() + 3 * 3600e3));
let r;

console.log('— ficha antiga (antes da assinatura existir)');
ctx.FICHA_ASSINADA_OBRIGATORIA = false;
const antiga = cadastrar('529.982.247-25', 'Maria Souza');
r = chamar('salvarAnamnese', { token: antiga.token, ficha: FICHA });
ok(r.ok && !fichaDe('52998224725').assinada_em, 'ficha salva sem assinatura (como as que já existem)', r.erro);
ctx.FICHA_ASSINADA_OBRIGATORIA = true;
r = chamar('meuPlano', { token: antiga.token });
let login = chamar('entrar', { cpf: '52998224725', senha: 'abc12345' });
ok(login.ok && login.dados.aluno.anamnese === false && login.dados.aluno.fichaPreenchida === true, 'ao entrar: ficha preenchida, mas não pronta (falta assinar)', login.dados && login.dados.aluno);
r = chamar('reservar', { token: antiga.token, aulaId: aula().id });
ok(!r.ok && r.codigo === 'FICHA' && /assinar/.test(r.erro), 'reservar com a ficha sem assinatura: pede para assinar', r);
r = chamar('comprar', { token: antiga.token, planoId: 'yoga-mensal-2x' });
ok(!r.ok && r.codigo === 'FICHA', 'plano mensal também pede a assinatura', r);
r = chamar('minhaFicha', { token: antiga.token });
ok(r.ok && r.dados && r.dados.emergencia_nome === 'Mãe', 'o site abre a ficha já com as respostas para conferir', r.dados);

console.log('— assinar');
r = chamar('salvarAnamnese', { token: antiga.token, ficha: FICHA });
ok(!r.ok && /nome completo/.test(r.erro), 'sem o nome: recusado', r.erro);
r = chamar('salvarAnamnese', { token: antiga.token, ficha: FICHA, assinaturaNome: 'Maria', assinatura: DESENHO });
ok(!r.ok && /nome completo/.test(r.erro), 'nome diferente do cadastro: recusado', r.erro);
r = chamar('salvarAnamnese', { token: antiga.token, ficha: FICHA, assinaturaNome: 'Maria Souza' });
ok(!r.ok && /Desenhe/.test(r.erro), 'sem o desenho: recusado', r.erro);
r = chamar('salvarAnamnese', { token: antiga.token, ficha: FICHA, assinaturaNome: 'Maria Souza', assinatura: 'data:image/png;base64,AAAA' });
ok(!r.ok, 'desenho que não é PNG de verdade: recusado', r.erro);
r = chamar('salvarAnamnese', { token: antiga.token, ficha: FICHA, assinaturaNome: 'maria  souza', assinatura: DESENHO });
ok(r.ok, 'nome (sem ligar para maiúsculas e espaços) + desenho: ficha assinada', r.erro);
const f = fichaDe('52998224725');
ok(f && f.assinada_em && f.assinatura_nome === 'maria souza', 'grava quando e o nome digitado', f && [f.assinada_em, f.assinatura_nome]);
ok(f && /^https?:/.test(String(f.assinatura)) && /^https?:/.test(String(f.pdf)), 'guarda o desenho e o PDF no Drive (pasta privada)', f && [f.assinatura, f.pdf]);
login = chamar('entrar', { cpf: '52998224725', senha: 'abc12345' });
ok(login.ok && login.dados.aluno.anamnese === true, 'agora a ficha está pronta', login.dados && login.dados.aluno);
r = chamar('reservar', { token: antiga.token, aulaId: aula().id });
ok(r.ok || r.codigo === 'SEM_CREDITO', 'a ficha não barra mais a reserva (agora só falta o crédito da aula)', r);

console.log('— bancada');
r = chamar('b_ficha', { token: adm, cpf: '52998224725' });
ok(r.ok && r.dados.ficha.assinada_em && /^https?:/.test(r.dados.ficha.assinatura), 'a administração vê quando foi assinada e o desenho', r.dados && r.dados.ficha);

console.log('— primeira ficha já sai assinada');
const nova = cadastrar('111.444.777-35', 'Joana Lima');
r = chamar('salvarAnamnese', { token: nova.token, ficha: FICHA, assinaturaNome: 'Joana Lima', assinatura: DESENHO });
ok(r.ok && fichaDe('11144477735').assinada_em, 'ficha nova assinada de primeira', r.erro);

console.log('— excluir cliente leva o desenho da ficha para a lixeira');
const lixo = [];
const orig = ctx.lixeiraDrive; ctx.lixeiraDrive = (id) => { lixo.push(id); return orig(id); };
const urlAss = String(fichaDe('11144477735').assinatura);
r = chamar('b_excluirCliente', { token: adm, cpf: '11144477735', confirmacao: 'Joana' });
ok(r.ok && lixo.some((id) => urlAss.indexOf(id) >= 0), 'desenho da assinatura vai para a lixeira', r.erro || lixo);

console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
