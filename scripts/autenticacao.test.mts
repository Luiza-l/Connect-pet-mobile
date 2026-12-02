import assert from 'node:assert/strict';
import test from 'node:test';
import { cadastroInicial, formatarNascimento, metadadosAdotante, validarCadastro, validarSenha } from '../src/auth/formulario.ts';
import { destinoEmail, identificarRetorno } from '../src/auth/retorno.ts';

const cadastro = { ...cadastroInicial, nome: 'ana da silva', nascimento: '01/10/1996', cpf: '52998224725',
  telefone: '11987654321', profissao: 'professora', email: 'teste@example.org', senha: 'Senha123', confirmacao: 'Senha123' };

test('produz os metadados esperados por handle_new_user', () => {
  assert.equal(validarCadastro(cadastro), '');
  assert.deepEqual(metadadosAdotante(cadastro), {
    role: 'adopter', name: 'Ana da Silva', birthDate: '1996-10-01', cpf: '529.982.247-25',
    primaryPhone: '(11) 98765-4321', profession: 'Professora', socialMedia: undefined,
  });
});

test('valida cada campo obrigatório e divergência entre as senhas', () => {
  for (const campo of ['nome', 'nascimento', 'cpf', 'telefone', 'profissao', 'email', 'senha', 'confirmacao']) {
    assert.ok(validarCadastro({ ...cadastro, [campo]: '' }), campo);
  }
  assert.ok(validarCadastro({ ...cadastro, cpf: '11111111111' }));
  assert.ok(validarCadastro({ ...cadastro, redeSocial: 'inválido' }));
  assert.ok(validarSenha('123456', '123457'));
});

test('confere o dia real do nascimento e a idade mínima', () => {
  const hoje = new Date();
  const ano = hoje.getFullYear() - 17;
  assert.ok(validarCadastro({ ...cadastro, nascimento: '31/02/1996' }));
  assert.match(validarCadastro({ ...cadastro, nascimento: '01/01/' + ano }) || '', /18 anos/);
  assert.equal(formatarNascimento('29022000'), '29/02/2000');
  assert.equal(validarCadastro({ ...cadastro, nascimento: '29/02/2000' }), '');
});

test('seleciona as rotas web existentes e identifica retornos PKCE do app fechado ou aberto', () => {
  assert.equal(destinoEmail('', 'recuperar'), 'https://connect-pet-app.vercel.app/redefinir-senha');
  assert.equal(destinoEmail('', 'confirmar'), 'https://connect-pet-app.vercel.app/login');
  for (const base of ['connectpet://auth', 'exp://127.0.0.1:8081/--/auth', 'https://app.example.org/auth']) {
    for (const finalidade of ['confirmar', 'recuperar'] as const) {
      const url = destinoEmail(base + '/', finalidade);
      assert.deepEqual(identificarRetorno(url + '?sb_flow_id=abc&code=ok', base), {
        finalidade, codigo: 'ok', fluxo: 'abc', invalido: false,
      });
      assert.equal(identificarRetorno(url + '#error=access_denied', base)?.invalido, true);
      assert.equal(identificarRetorno(url + '/outra?code=ok', base), null);
    }
  }
  assert.equal(identificarRetorno('https://fora.example/recuperar?code=ok', 'connectpet://auth'), null);
});
