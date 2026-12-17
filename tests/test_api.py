"""Fluxos de regressão do sistema migrado de JavaFX para web + cadeia de custódia."""
import importlib
import os
import sys
import tempfile
from datetime import date
from pathlib import Path
from fastapi.testclient import TestClient

with tempfile.TemporaryDirectory() as tmp:
    os.environ['ACHADOS_DB'] = str(Path(tmp) / 'test.sqlite3')
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    srv = importlib.import_module('server')
    client = TestClient(srv.app)

    def ok(method, url, body=None, expected=200):
        r = client.request(method, url, json=body)
        assert r.status_code == expected, (method, url, r.status_code, r.text)
        return r.json() if r.headers.get('content-type', '').startswith('application/json') else r

    assert client.get('/api/pessoas').status_code == 401
    user = ok('POST', '/api/auth/registrar', {
        'nome': 'Admin Teste',
        'email': 'admin@teste.com',
        'senha': 'senha-de-teste-123',
        'lembrar': True,
    })['usuario']
    assert user['perfil'] == 'Administrador'

    other = TestClient(srv.app)
    r = other.post('/api/auth/registrar', json={
        'nome': 'Operador Teste',
        'email': 'operador@teste.com',
        'senha': 'senha-de-teste-123',
    })
    assert r.status_code == 200 and r.json()['usuario']['perfil'] == 'Operador'
    assert other.delete('/api/objetos/1').status_code == 403

    # Configuração do contrato blockchain no servidor
    contract_addr = '0x1234567890abcdef1234567890abcdef12345678'
    assert other.put('/api/config/blockchain', json={'contrato_endereco': contract_addr}).status_code == 403
    ok('PUT', '/api/config/blockchain', {'contrato_endereco': contract_addr})
    assert ok('GET', '/api/config/blockchain')['contrato_endereco'] == contract_addr

    people = ok('GET', '/api/pessoas')
    assert len(people) >= 5
    compartments = ok('GET', '/api/compartimentos')
    assert compartments[3]['ocupacao'] == 1

    today = str(date.today())
    obj = {
        'nome': 'Livro de teste',
        'categoria': 'Material Escolar',
        'cor': 'Verde',
        'local_encontrado': 'Sala de teste',
        'data_encontrado': today,
        'compartimento_id': 6,
        'descricao': 'Teste completo',
    }
    new = ok('POST', '/api/objetos', obj)
    oid = new['id']
    assert oid > 10
    assert ok('GET', f'/api/objetos/{oid}')['nome'] == 'Livro de teste'
    ok('PUT', f'/api/objetos/{oid}', {**obj, 'nome': 'Livro testado'})

    conflict = client.post('/api/objetos', json=obj)
    assert conflict.status_code == 409 and conflict.json()['detail']['codigo'] == 'DUPLICIDADE'
    anchored_id = ok('POST', '/api/objetos', {**obj, 'confirmar_duplicidade': True})['id']

    # Histórico de transações blockchain sem sobrescrever o registro anterior
    tx1 = '0x' + 'a' * 64
    tx2 = '0x' + 'b' * 64
    resumo1 = '0x' + '1' * 64
    wallet = '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd'
    ok('POST', f'/api/objetos/{anchored_id}/comprovante', {
        'tx_hash': tx1,
        'etapa': 'Registrado',
        'resumo_hash': resumo1,
        'carteira': wallet,
        'contrato_endereco': contract_addr,
        'bloco': 1001,
        'observacao': 'Registro inicial',
    })
    ok('POST', f'/api/objetos/{anchored_id}/comprovante', {
        'tx_hash': tx2,
        'etapa': 'Atualizado',
        'resumo_hash': resumo1,
        'carteira': wallet,
        'contrato_endereco': contract_addr,
        'bloco': 1002,
        'observacao': 'Atualização de custódia',
    })
    hist = ok('GET', f'/api/objetos/{anchored_id}/custodia')
    assert len(hist) == 2 and hist[0]['tx_hash'] == tx1 and hist[1]['tx_hash'] == tx2
    assert ok('GET', f'/api/objetos/{anchored_id}')['tx_hash'] == tx2
    assert client.delete(f'/api/objetos/{anchored_id}').status_code == 409

    full = client.post('/api/objetos', json={**obj, 'compartimento_id': 4})
    assert full.status_code == 409
    inactive = client.post('/api/objetos', json={**obj, 'compartimento_id': 5})
    assert inactive.status_code == 409

    ret = ok('POST', '/api/devolucoes', {'pessoa_id': 1, 'objeto_id': oid, 'data_devolucao': today})['id']
    assert ok('GET', f'/api/objetos/{oid}')['status'] == 'Devolvido'
    assert ok('GET', f'/api/objetos/{oid}')['devolucao_data'] == today

    another = ok('POST', '/api/objetos', {**obj, 'nome': 'Outro livro', 'local_encontrado': 'Pátio'})['id']
    coll = client.post('/api/devolucoes', json={'pessoa_id': 1, 'objeto_id': another, 'data_devolucao': today})
    assert coll.status_code == 409 and coll.json()['detail']['codigo'] == 'CONFIRMACAO_15_DIAS'
    ok('POST', '/api/devolucoes', {
        'pessoa_id': 1,
        'objeto_id': another,
        'data_devolucao': today,
        'confirmacao_adicional': True,
    })

    assert client.delete(f'/api/objetos/{oid}').status_code == 409
    ok('DELETE', f'/api/devolucoes/{ret}')
    assert ok('GET', f'/api/objetos/{oid}')['status'] == 'Disponível'
    ok('DELETE', f'/api/objetos/{oid}')

    # Relatórios CSV e HTML/PDF imprimível
    assert client.get('/api/relatorios/objetos.csv').status_code == 200
    assert client.get('/api/relatorios/devolucoes.csv').status_code == 200
    rep_obj = client.get('/api/relatorios/objetos/imprimir')
    assert rep_obj.status_code == 200 and 'window.print()' in rep_obj.text
    rep_dev = client.get('/api/relatorios/devolucoes/imprimir')
    assert rep_dev.status_code == 200 and 'window.print()' in rep_dev.text

    ok('POST', '/api/avisos', {'titulo': 'Teste', 'mensagem': 'Comunicado'})
    assert any(a['titulo'] == 'Teste' for a in ok('GET', '/api/avisos'))
    painel = ok('GET', '/api/painel')
    assert painel['total_objetos'] >= 10 and painel['ancorados'] >= 1
    assert len(ok('GET', '/api/auditoria')) > 1
    assert client.get('/styles.css').status_code == 200
    assert client.get('/app.js').status_code == 200

    # Operações administrativas de banco de dados
    assert other.post('/api/admin/banco/zerar').status_code == 403
    assert other.post('/api/admin/banco/popular-regras').status_code == 403
    assert other.post('/api/admin/banco/popular-lote', json={'quantidade': 20}).status_code == 403

    cleared = ok('POST', '/api/admin/banco/zerar')
    assert cleared['ok'] is True
    assert cleared['total_objetos'] == 0
    assert cleared['total_devolucoes'] == 0
    assert cleared['total_pessoas'] == 0
    assert cleared['total_compartimentos'] == 0
    assert client.get('/api/auth/eu').status_code == 200
    assert ok('GET', '/api/config/blockchain')['contrato_endereco'] == contract_addr

    batch1 = ok('POST', '/api/admin/banco/popular-lote', {'quantidade': 20})
    assert batch1['ok'] is True and batch1['adicionados'] == 20
    assert batch1['total_objetos'] == 20 and batch1['total_devolucoes'] == 3
    assert batch1['total_pessoas'] >= 4 and batch1['total_compartimentos'] >= 1

    batch2 = ok('POST', '/api/admin/banco/popular-lote', {'quantidade': 20})
    assert batch2['ok'] is True and batch2['adicionados'] == 20
    assert batch2['total_objetos'] == 40 and batch2['total_devolucoes'] == 6

    # Aceita body vazio e {} com default 20, e rejeita fora de 1..200
    batch_empty = client.post('/api/admin/banco/popular-lote')
    assert batch_empty.status_code == 200 and batch_empty.json()['total_objetos'] == 60
    batch_obj_empty = ok('POST', '/api/admin/banco/popular-lote', {})
    assert batch_obj_empty['adicionados'] == 20 and batch_obj_empty['total_objetos'] == 80
    assert client.post('/api/admin/banco/popular-lote', json={'quantidade': 0}).status_code == 422
    assert client.post('/api/admin/banco/popular-lote', json={'quantidade': 201}).status_code == 422

    # Verifica cobertura das 8 categorias e respeito à capacidade dos compartimentos
    all_objs = ok('GET', '/api/objetos')
    assert len({o['categoria'] for o in all_objs}) == 8
    for comp in ok('GET', '/api/compartimentos'):
        assert comp['ocupacao'] <= comp['capacidade_maxima']

    rules = ok('POST', '/api/admin/banco/popular-regras')
    assert rules['ok'] is True
    assert rules['total_objetos'] == 10
    assert rules['total_pessoas'] == 5
    assert rules['total_compartimentos'] == 6
    assert rules['total_devolucoes'] == 2
    assert client.get('/api/auth/eu').status_code == 200
    assert ok('GET', '/api/config/blockchain')['contrato_endereco'] == contract_addr

    ok('POST', '/api/auth/sair')
    assert client.get('/api/objetos').status_code == 401
    print('OK: login/cadastro, permissões, config blockchain, histórico custódia, CRUD, capacidade, duplicidade, 15 dias, CSV/PDF, mural, admin banco e sessão.')
