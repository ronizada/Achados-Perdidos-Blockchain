"""Achados & Perdidos Web — API e arquivos estáticos.
Execução: python -m uvicorn server:app --reload --host 127.0.0.1 --port 8000
Autenticação com hash Argon2, cookies HttpOnly e sessões persistidas no SQLite.
"""
from __future__ import annotations

import csv
import hashlib
import html
import io
import os
import re
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, VerificationError
from fastapi import Body, Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse, HTMLResponse
from pydantic import BaseModel, Field

BASE = Path(__file__).resolve().parent
DATA = Path(os.getenv('ACHADOS_DB', BASE / 'data' / 'achados.sqlite3'))
DATA.parent.mkdir(parents=True, exist_ok=True)
COOKIE = 'achados_session'
DEFAULT_CONTRACT = os.getenv('ACHADOS_CONTRACT', '').strip()
PH = PasswordHasher()
app = FastAPI(title='Achados & Perdidos Inteligente — API', docs_url='/api/docs', redoc_url=None)


@contextmanager
def db():
    connection = sqlite3.connect(DATA, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute('PRAGMA foreign_keys = ON')
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def row_dict(row):
    return dict(row) if row else None


OPERATIONAL_TABLES = (
    'devolucao_objeto',
    'custodia_transacao',
    'objeto_encontrado',
    'compartimento_armazenamento',
    'pessoa',
    'aviso',
    'auditoria',
)

BATCH_LOCATIONS = (
    'Biblioteca',
    'Pátio',
    'Lab 1',
    'Lab 2',
    'Cantina',
    'Auditório',
    'Secretaria',
    'Quadra',
    'Sala 102',
    'Sala 204',
    'Bloco B',
    'Estacionamento',
)

BATCH_PEOPLE = (
    ('Lucas Ferreira', '32165498700', '28998110011', 'lucas.ferreira@email.com', 'Aluno', 'Ativo'),
    ('Beatriz Almeida', '45678912300', '28998110022', 'beatriz.almeida@email.com', 'Aluna', 'Ativo'),
    ('Rafael Nogueira', '74185296300', '28998110033', 'rafael.nogueira@email.com', 'Professor', 'Ativo'),
    ('Camila Ribeiro', '85296374100', '28998110044', 'camila.ribeiro@email.com', 'Funcionário', 'Ativo'),
)

BATCH_CATALOG = (
    ('Documento', 'Carteirinha Estudantil', 'Azul', 'Carteirinha estudantil em porta-crachá transparente'),
    ('Eletrônico', 'Carregador USB-C', 'Preto', 'Carregador rápido USB-C com cabo de 1,5m'),
    ('Chaves', 'Molho de Chaves', 'Prata', 'Molho com três chaves residenciais e pingente metálico'),
    ('Acessório', 'Óculos de Grau', 'Preto', 'Óculos de grau com armação retangular em estojo rígido'),
    ('Material Escolar', 'Calculadora Científica', 'Cinza', 'Calculadora científica com tampa protetora'),
    ('Roupa', 'Jaqueta Corta-Vento', 'Verde', 'Jaqueta leve com capuz dobrável e zíper frontal'),
    ('Bolsa / Mochila', 'Mochila Escolar', 'Preta', 'Mochila com dois compartimentos e bolso lateral para garrafa'),
    ('Outros', 'Garrafa Térmica', 'Inox', 'Garrafa térmica de 750ml com tampa rosqueável'),
    ('Documento', 'CNH', 'Verde', 'Carteira Nacional de Habilitação protegida em capa plástica'),
    ('Eletrônico', 'Fone Bluetooth', 'Branco', 'Par de fones sem fio dentro do estojo de carregamento'),
    ('Chaves', 'Chave de Moto', 'Preto', 'Chave automotiva com controle de alarme acoplado'),
    ('Acessório', 'Relógio de Pulso', 'Prata', 'Relógio analógico com pulseira de aço escovado'),
    ('Material Escolar', 'Caderno Universitário', 'Vermelho', 'Caderno espiral de 10 matérias com capa dura'),
    ('Roupa', 'Moletom com Capuz', 'Cinza', 'Moletom fechado tamanho M com bolso canguru'),
    ('Bolsa / Mochila', 'Estojo Organizador', 'Azul', 'Bolsa organizadora pequena para cabos e acessórios'),
    ('Outros', 'Guarda-Chuva Dobrável', 'Azul', 'Guarda-chuva compacto dobrável com capa protetora'),
    ('Documento', 'Cartão de Transporte', 'Amarelo', 'Cartão de passe escolar encontrado próximo à catraca'),
    ('Eletrônico', 'Power Bank 10000mAh', 'Preto', 'Bateria portátil com duas saídas USB e indicador LED'),
    ('Chaves', 'Chave de Armário', 'Dourado', 'Chave pequena numerada com etiqueta plástica'),
    ('Acessório', 'Boné Esportivo', 'Preto', 'Boné de tecido leve com ajuste traseiro'),
    ('Material Escolar', 'Livro de Algoritmos', 'Azul', 'Livro didático com marcadores de página coloridos'),
    ('Roupa', 'Camisa Polo', 'Branca', 'Camisa polo dobrada dentro de sacola esportiva'),
    ('Bolsa / Mochila', 'Sacola Térmica', 'Cinza', 'Lancheira térmica com alça tiracolo ajustável'),
    ('Outros', 'Cadeado de Bicicleta', 'Preto', 'Cadeado espiral com segredo numérico'),
    ('Documento', 'CPF e Comprovante', 'Branco', 'Envelope plástico com documentos pessoais'),
    ('Eletrônico', 'Pendrive 64GB', 'Prata', 'Pendrive metálico com alça para chaveiro'),
    ('Chaves', 'Chaveiro com Controle', 'Azul', 'Chaveiro emborrachado com controle de portão'),
    ('Acessório', 'Pulseira Esportiva', 'Preta', 'Pulseira simples em silicone encontrada no banco'),
    ('Material Escolar', 'Conjunto de Canetas', 'Colorido', 'Kit com canetas marca-texto e esferográficas'),
    ('Roupa', 'Agasalho Esportivo', 'Azul', 'Agasalho de tactel deixado após atividade física'),
    ('Bolsa / Mochila', 'Pasta de Documentos', 'Preta', 'Pasta executiva com zíper para folhas A4'),
    ('Outros', 'Marmita Hermética', 'Verde', 'Pote hermético limpo com talheres acoplados'),
)

BATCH_RETURN_NOTES = (
    'Retirada validada mediante conferência de documento.',
    'Proprietário descreveu detalhes internos do item.',
    'Devolução concluída na secretaria após identificação.',
    'Item entregue com assinatura de recebimento.',
)


def _db_counts(c):
    return {
        'total_objetos': c.execute('SELECT COUNT(*) FROM objeto_encontrado').fetchone()[0],
        'total_devolucoes': c.execute('SELECT COUNT(*) FROM devolucao_objeto').fetchone()[0],
        'total_pessoas': c.execute('SELECT COUNT(*) FROM pessoa').fetchone()[0],
        'total_compartimentos': c.execute('SELECT COUNT(*) FROM compartimento_armazenamento').fetchone()[0],
    }


def clear_operational_data(c):
    for table in OPERATIONAL_TABLES:
        c.execute(f'DELETE FROM {table}')
    try:
        placeholders = ','.join('?' for _ in OPERATIONAL_TABLES)
        c.execute(f'DELETE FROM sqlite_sequence WHERE name IN ({placeholders})', OPERATIONAL_TABLES)
    except sqlite3.OperationalError:
        pass


def seed_business_rules(c):
    c.executemany(
        'INSERT INTO pessoa(nome,documento,telefone,email,tipo,status) VALUES(?,?,?,?,?,?)',
        [
            ('Carlos Eduardo', '12345678900', '28999990001', 'carlos@email.com', 'Aluno', 'Ativo'),
            ('Mariana Lopes', '98765432100', '28999990002', 'mariana@email.com', 'Aluna', 'Ativo'),
            ('Ana Paula Martins', '11122233344', '28999990003', 'ana@email.com', 'Funcionário', 'Ativo'),
            ('João Visitante', '55566677788', '28999990004', 'joao@email.com', 'Visitante', 'Ativo'),
            ('Pessoa Inativa Teste', '99988877766', '28999990005', 'inativa@email.com', 'Professor', 'Inativo'),
        ],
    )
    c.executemany(
        'INSERT INTO compartimento_armazenamento(nome,tipo,capacidade_maxima,status,observacao) VALUES(?,?,?,?,?)',
        [
            ('Armário A', 'Geral', 10, 'Ativo', 'Objetos comuns'),
            ('Caixa de Eletrônicos', 'Eletrônicos', 5, 'Ativo', 'Dispositivos eletrônicos'),
            ('Cofre da Secretaria', 'Segurança', 3, 'Ativo', 'Documentos e chaves'),
            ('Caixa Cheia de Teste', 'Geral', 1, 'Ativo', 'Demonstração de capacidade'),
            ('Armário Desativado', 'Geral', 10, 'Inativo', 'Compartimento desativado'),
            ('Prateleira de Materiais', 'Outros', 8, 'Ativo', 'Materiais escolares'),
        ],
    )
    today = date.today()
    c.executemany(
        '''INSERT INTO objeto_encontrado(nome,categoria,cor,local_encontrado,data_encontrado,descricao,status,compartimento_id)
           VALUES(?,?,?,?,?,?,?,?)''',
        [
            ('Carteira', 'Documento', 'Preta', 'Biblioteca', str(today - timedelta(days=6)), 'Carteira preta com documentos pessoais', 'Disponível', 1),
            ('Chaveiro', 'Chaves', 'Prata', 'Pátio', str(today - timedelta(days=5)), 'Chaveiro com duas chaves', 'Disponível', 3),
            ('Pendrive Antigo', 'Eletrônico', 'Preto', 'Laboratório 1', str(today - timedelta(days=4)), 'Pendrive devolvido', 'Devolvido', 2),
            ('Mouse', 'Eletrônico', 'Preto', 'Laboratório 1', str(today - timedelta(days=3)), 'Mouse de laboratório', 'Disponível', 2),
            ('Guarda-chuva', 'Acessório', 'Preto', 'Corredor Principal', str(today - timedelta(days=2)), 'Guarda-chuva preto', 'Disponível', 1),
            ('Caderno', 'Material Escolar', 'Azul', 'Sala 204', str(today - timedelta(days=2)), 'Caderno azul com anotações', 'Disponível', 6),
            ('Estojo', 'Material Escolar', 'Verde', 'Secretaria', str(today - timedelta(days=1)), 'Usado para ocupar a caixa de teste', 'Disponível', 4),
            ('RG', 'Documento', 'Branco', 'Secretaria', str(today - timedelta(days=20)), 'Documento já devolvido', 'Devolvido', 3),
            ('Fone de Ouvido', 'Eletrônico', 'Branco', 'Laboratório 2', str(today - timedelta(days=1)), 'Fone encontrado no laboratório', 'Disponível', 2),
            ('Casaco', 'Roupa', 'Azul', 'Quadra', str(today), 'Casaco azul', 'Disponível', 1),
        ],
    )
    c.executemany(
        'INSERT INTO devolucao_objeto(pessoa_id,objeto_id,data_devolucao,observacao,confirmacao_adicional) VALUES(?,?,?,?,?)',
        [
            (1, 3, str(today - timedelta(days=3)), 'Pendrive devolvido ao Carlos', 0),
            (2, 8, str(today - timedelta(days=20)), 'RG devolvido para Mariana', 0),
        ],
    )
    c.executemany(
        'INSERT INTO aviso(titulo,mensagem) VALUES(?,?)',
        [
            ('Boas-vindas ao novo painel', 'Todas as informações do sistema foram organizadas para acesso web.'),
            ('Proteção de objetos', 'Os registros de custódia podem ser ancorados na blockchain Ethereum (Sepolia).'),
        ],
    )


def _batch_compartment_group(categoria: str) -> str:
    if categoria == 'Eletrônico':
        return 'eletronicos'
    if categoria in ('Documento', 'Chaves'):
        return 'documentos'
    return 'geral'


def _ensure_batch_compartments(c, needed_by_group: dict[str, int]) -> dict[str, list[dict]]:
    specs = {
        'geral': ('Acervo em Lote', 'Geral', 'Compartimento de expansão automática para lotes'),
        'eletronicos': ('Setor Eletrônicos (Lote)', 'Eletrônicos', 'Expansão automática para eletrônicos em lote'),
        'documentos': ('Setor Documentos (Lote)', 'Segurança', 'Expansão automática para documentos e chaves em lote'),
    }
    type_match = {
        'eletronicos': {'eletrônicos', 'eletronicos'},
        'documentos': {'segurança', 'seguranca', 'documentos'},
        'geral': {'geral', 'outros'},
    }

    def load_active():
        return [
            dict(r)
            for r in c.execute(
                '''SELECT c.id, c.nome, c.tipo, c.capacidade_maxima,
                          (SELECT COUNT(*) FROM objeto_encontrado o
                           WHERE o.compartimento_id = c.id AND o.status = 'Disponível') AS ocupacao
                   FROM compartimento_armazenamento c
                   WHERE lower(c.status) = 'ativo'
                   ORDER BY c.id'''
            )
        ]

    active = load_active()
    total_free = sum(max(0, row['capacidade_maxima'] - row['ocupacao']) for row in active)
    total_needed = sum(needed_by_group.values())

    if total_free < total_needed:
        for group, need in needed_by_group.items():
            if need <= 0:
                continue
            free_in_group = sum(
                max(0, row['capacidade_maxima'] - row['ocupacao'])
                for row in active
                if row['tipo'].lower() in type_match[group]
            )
            deficit = need - free_in_group
            if deficit <= 0:
                continue
            nome, tipo, obs = specs[group]
            existing = c.execute(
                'SELECT id, capacidade_maxima FROM compartimento_armazenamento WHERE nome=?',
                (nome,),
            ).fetchone()
            if existing:
                occ = c.execute(
                    "SELECT COUNT(*) FROM objeto_encontrado WHERE compartimento_id=? AND status='Disponível'",
                    (existing['id'],),
                ).fetchone()[0]
                new_cap = max(existing['capacidade_maxima'] + deficit, occ + need)
                c.execute(
                    "UPDATE compartimento_armazenamento SET capacidade_maxima=?, status='Ativo' WHERE id=?",
                    (new_cap, existing['id']),
                )
            else:
                cap = max(20, need)
                c.execute(
                    'INSERT INTO compartimento_armazenamento(nome,tipo,capacidade_maxima,status,observacao) VALUES(?,?,?,?,?)',
                    (nome, tipo, cap, 'Ativo', obs),
                )
        active = load_active()

    pools: dict[str, list[dict]] = {'geral': [], 'eletronicos': [], 'documentos': []}
    for row in active:
        row['free'] = max(0, row['capacidade_maxima'] - row['ocupacao'])
        if row['free'] <= 0:
            continue
        t = row['tipo'].lower()
        if t in type_match['eletronicos']:
            pools['eletronicos'].append(row)
        elif t in type_match['documentos']:
            pools['documentos'].append(row)
        else:
            pools['geral'].append(row)
    return pools


def seed_batch(c, quantidade: int = 20):
    active_people = [
        r['id']
        for r in c.execute("SELECT id FROM pessoa WHERE lower(status)='ativo' ORDER BY id")
    ]
    if len(active_people) < 4:
        existing_names = {r['nome'].lower() for r in c.execute('SELECT nome FROM pessoa')}
        for p in BATCH_PEOPLE:
            if len(active_people) >= 4:
                break
            if p[0].lower() in existing_names:
                continue
            cur = c.execute(
                'INSERT INTO pessoa(nome,documento,telefone,email,tipo,status) VALUES(?,?,?,?,?,?)',
                p,
            )
            active_people.append(cur.lastrowid)
            existing_names.add(p[0].lower())

    offset = c.execute('SELECT COUNT(*) FROM objeto_encontrado').fetchone()[0]
    today = date.today()
    planned = []
    needed_by_group = {'geral': 0, 'eletronicos': 0, 'documentos': 0}

    for i in range(quantidade):
        idx = offset + i
        cat, base_name, cor, desc = BATCH_CATALOG[idx % len(BATCH_CATALOG)]
        cycle = idx // len(BATCH_CATALOG)
        nome = f'{base_name} #{cycle + 1}' if cycle > 0 else base_name
        local = BATCH_LOCATIONS[(idx * 5 + 3) % len(BATCH_LOCATIONS)]
        days_ago = (idx * 3 + 1) % 28
        found_date = today - timedelta(days=days_ago)
        group = _batch_compartment_group(cat)
        needed_by_group[group] += 1
        planned.append((nome, cat, cor, local, found_date, desc, group))

    pools = _ensure_batch_compartments(c, needed_by_group)
    all_slots = pools['geral'] + pools['eletronicos'] + pools['documentos']

    def pick_compartment(group: str) -> int:
        for slot in pools[group]:
            if slot['free'] > 0:
                slot['free'] -= 1
                return slot['id']
        for slot in all_slots:
            if slot['free'] > 0:
                slot['free'] -= 1
                return slot['id']
        cur = c.execute(
            'INSERT INTO compartimento_armazenamento(nome,tipo,capacidade_maxima,status,observacao) VALUES(?,?,?,?,?)',
            ('Acervo em Lote Extra', 'Geral', max(20, quantidade), 'Ativo', 'Expansão automática'),
        )
        new_slot = {'id': cur.lastrowid, 'free': max(20, quantidade) - 1}
        pools['geral'].append(new_slot)
        all_slots.append(new_slot)
        return new_slot['id']

    inserted = []
    for nome, cat, cor, local, found_date, desc, group in planned:
        comp_id = pick_compartment(group)
        cur = c.execute(
            '''INSERT INTO objeto_encontrado(nome,categoria,cor,local_encontrado,data_encontrado,descricao,status,compartimento_id)
               VALUES(?,?,?,?,?,?,'Disponível',?)''',
            (nome, cat, cor, local, str(found_date), desc, comp_id),
        )
        inserted.append((cur.lastrowid, found_date))

    returns_to_create = (quantidade * 3) // 20
    if returns_to_create > 0 and active_people:
        step = max(1, len(inserted) // returns_to_create)
        chosen = [inserted[min(i * step, len(inserted) - 1)] for i in range(returns_to_create)]
        seen_obj = set()
        for r_idx, (obj_id, found_date) in enumerate(chosen):
            if obj_id in seen_obj:
                continue
            seen_obj.add(obj_id)
            person_id = active_people[(offset + r_idx) % len(active_people)]
            ret_date = min(today, found_date + timedelta(days=1))
            note = BATCH_RETURN_NOTES[(offset + r_idx) % len(BATCH_RETURN_NOTES)]
            c.execute(
                'INSERT INTO devolucao_objeto(pessoa_id,objeto_id,data_devolucao,observacao,confirmacao_adicional) VALUES(?,?,?,?,?)',
                (person_id, obj_id, str(ret_date), note, 0),
            )
            c.execute("UPDATE objeto_encontrado SET status='Devolvido' WHERE id=?", (obj_id,))


def init_db():
    with db() as c:
        c.executescript('''
        CREATE TABLE IF NOT EXISTS usuario(
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          nome TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE COLLATE NOCASE,
          senha_hash TEXT NOT NULL,
          perfil TEXT NOT NULL CHECK(perfil IN ('Administrador','Operador')),
          criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS sessao(
          hash_token TEXT PRIMARY KEY,
          usuario_id INTEGER NOT NULL,
          expira_em TEXT NOT NULL,
          FOREIGN KEY(usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS pessoa(
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          nome TEXT NOT NULL,
          documento TEXT NOT NULL,
          telefone TEXT DEFAULT '',
          email TEXT DEFAULT '',
          tipo TEXT NOT NULL DEFAULT 'Visitante',
          status TEXT NOT NULL DEFAULT 'Ativo'
        );
        CREATE TABLE IF NOT EXISTS compartimento_armazenamento(
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          nome TEXT NOT NULL,
          tipo TEXT NOT NULL DEFAULT 'Geral',
          capacidade_maxima INTEGER NOT NULL CHECK(capacidade_maxima>0),
          status TEXT NOT NULL DEFAULT 'Ativo',
          observacao TEXT DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS objeto_encontrado(
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          nome TEXT NOT NULL,
          categoria TEXT NOT NULL,
          cor TEXT NOT NULL,
          local_encontrado TEXT NOT NULL,
          data_encontrado TEXT NOT NULL,
          descricao TEXT DEFAULT '',
          status TEXT NOT NULL DEFAULT 'Disponível',
          compartimento_id INTEGER NOT NULL,
          tx_hash TEXT DEFAULT '',
          FOREIGN KEY(compartimento_id) REFERENCES compartimento_armazenamento(id)
        );
        CREATE TABLE IF NOT EXISTS devolucao_objeto(
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          pessoa_id INTEGER NOT NULL,
          objeto_id INTEGER NOT NULL UNIQUE,
          data_devolucao TEXT NOT NULL,
          observacao TEXT DEFAULT '',
          confirmacao_adicional INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY(pessoa_id) REFERENCES pessoa(id),
          FOREIGN KEY(objeto_id) REFERENCES objeto_encontrado(id)
        );
        CREATE TABLE IF NOT EXISTS aviso(
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          titulo TEXT NOT NULL,
          mensagem TEXT NOT NULL,
          criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          usuario_id INTEGER,
          FOREIGN KEY(usuario_id) REFERENCES usuario(id)
        );
        CREATE TABLE IF NOT EXISTS auditoria(
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          usuario_id INTEGER,
          acao TEXT NOT NULL,
          entidade TEXT NOT NULL,
          entidade_id INTEGER,
          criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(usuario_id) REFERENCES usuario(id)
        );
        CREATE TABLE IF NOT EXISTS configuracao(
          chave TEXT PRIMARY KEY,
          valor TEXT NOT NULL,
          atualizado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS custodia_transacao(
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          objeto_id INTEGER NOT NULL,
          tx_hash TEXT NOT NULL,
          etapa TEXT NOT NULL DEFAULT 'Registrado',
          resumo_hash TEXT DEFAULT '',
          carteira TEXT DEFAULT '',
          contrato_endereco TEXT DEFAULT '',
          bloco INTEGER,
          observacao TEXT DEFAULT '',
          usuario_id INTEGER,
          criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(objeto_id) REFERENCES objeto_encontrado(id),
          FOREIGN KEY(usuario_id) REFERENCES usuario(id)
        );
        CREATE INDEX IF NOT EXISTS idx_obj_status ON objeto_encontrado(status);
        CREATE INDEX IF NOT EXISTS idx_obj_categoria ON objeto_encontrado(categoria);
        CREATE INDEX IF NOT EXISTS idx_dev_data ON devolucao_objeto(data_devolucao);
        CREATE INDEX IF NOT EXISTS idx_custodia_obj ON custodia_transacao(objeto_id);
        ''')
        if DEFAULT_CONTRACT and re.fullmatch(r'0x[a-fA-F0-9]{40}', DEFAULT_CONTRACT):
            c.execute(
                'INSERT OR IGNORE INTO configuracao(chave, valor) VALUES(?, ?)',
                ('contrato_endereco', DEFAULT_CONTRACT),
            )
        if c.execute('SELECT COUNT(*) FROM pessoa').fetchone()[0] == 0:
            seed_business_rules(c)


init_db()


def error(msg, status=400):
    raise HTTPException(status_code=status, detail=msg)


def clean(value, field, maxlen=255):
    value = str(value or '').strip()
    if not value:
        error(f'{field} é obrigatório.')
    if len(value) > maxlen:
        error(f'{field} ultrapassa {maxlen} caracteres.')
    return value


def audit(c, user_id, action, entity, entity_id=None):
    c.execute(
        'INSERT INTO auditoria(usuario_id,acao,entidade,entidade_id) VALUES(?,?,?,?)',
        (user_id, action, entity, entity_id),
    )


class Credentials(BaseModel):
    email: str
    senha: str
    lembrar: bool = False


class Register(Credentials):
    nome: str


class Person(BaseModel):
    nome: str
    documento: str
    telefone: str = ''
    email: str = ''
    tipo: str = 'Visitante'
    status: str = 'Ativo'


class Compartment(BaseModel):
    nome: str
    tipo: str = 'Geral'
    capacidade_maxima: int = Field(ge=1, le=100000)
    status: str = 'Ativo'
    observacao: str = ''


class ObjectIn(BaseModel):
    nome: str
    categoria: str
    cor: str
    local_encontrado: str
    data_encontrado: date
    descricao: str = ''
    compartimento_id: int
    confirmar_duplicidade: bool = False


class ReturnIn(BaseModel):
    pessoa_id: int
    objeto_id: int
    data_devolucao: date
    observacao: str = ''
    confirmacao_adicional: bool = False


class Notice(BaseModel):
    titulo: str
    mensagem: str


class Proof(BaseModel):
    tx_hash: str
    etapa: str = 'Registrado'
    resumo_hash: str = ''
    carteira: str = ''
    contrato_endereco: str = ''
    bloco: Optional[int] = None
    observacao: str = ''


class BlockchainConfig(BaseModel):
    contrato_endereco: str


class BatchSeed(BaseModel):
    quantidade: int = Field(default=20, ge=1, le=200)


def who(request: Request):
    token = request.cookies.get(COOKIE)
    if not token:
        error('Faça login para continuar.', 401)
    with db() as c:
        row = c.execute(
            '''SELECT u.id,u.nome,u.email,u.perfil FROM sessao s
               JOIN usuario u ON u.id=s.usuario_id WHERE s.hash_token=? AND s.expira_em > ?''',
            (hashlib.sha256(token.encode()).hexdigest(), datetime.now(timezone.utc).isoformat()),
        ).fetchone()
    if not row:
        error('Sua sessão expirou. Entre novamente.', 401)
    return dict(row)


def admin(user=Depends(who)):
    if user['perfil'] != 'Administrador':
        error('Apenas administradores podem realizar esta ação.', 403)
    return user


def session(c, response, user_id, remember):
    token = secrets.token_urlsafe(48)
    lifetime = timedelta(days=7) if remember else timedelta(hours=12)
    end = datetime.now(timezone.utc) + lifetime
    c.execute(
        'INSERT INTO sessao(hash_token,usuario_id,expira_em) VALUES(?,?,?)',
        (hashlib.sha256(token.encode()).hexdigest(), user_id, end.isoformat()),
    )
    response.set_cookie(
        COOKIE,
        token,
        max_age=int(lifetime.total_seconds()),
        httponly=True,
        samesite='strict',
        secure=os.getenv('ACHADOS_HTTPS', '0') == '1',
        path='/',
    )


@app.post('/api/auth/registrar')
def register(payload: Register, response: Response):
    nome = clean(payload.nome, 'Nome', 100)
    email = clean(payload.email, 'E-mail', 254).lower()
    if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email):
        error('Informe um e-mail válido.')
    if len(payload.senha) < 8 or len(payload.senha) > 128:
        error('A senha deve ter entre 8 e 128 caracteres.')
    with db() as c:
        perfil = 'Administrador' if c.execute('SELECT COUNT(*) FROM usuario').fetchone()[0] == 0 else 'Operador'
        try:
            cur = c.execute(
                'INSERT INTO usuario(nome,email,senha_hash,perfil) VALUES(?,?,?,?)',
                (nome, email, PH.hash(payload.senha), perfil),
            )
        except sqlite3.IntegrityError:
            error('Esse e-mail já está cadastrado.', 409)
        user = {'id': cur.lastrowid, 'nome': nome, 'email': email, 'perfil': perfil}
        session(c, response, user['id'], payload.lembrar)
        audit(c, user['id'], 'Criou conta', 'usuario', user['id'])
    return {'usuario': user}


@app.post('/api/auth/entrar')
def login(payload: Credentials, response: Response):
    with db() as c:
        row = c.execute('SELECT * FROM usuario WHERE email=?', (payload.email.strip().lower(),)).fetchone()
        try:
            ok = bool(row) and PH.verify(row['senha_hash'], payload.senha)
        except (VerifyMismatchError, VerificationError):
            ok = False
        if not ok:
            error('E-mail ou senha incorretos.', 401)
        session(c, response, row['id'], payload.lembrar)
        return {'usuario': {k: row[k] for k in ('id', 'nome', 'email', 'perfil')}}


@app.get('/api/auth/eu')
def me(user=Depends(who)):
    return {'usuario': user}


@app.post('/api/auth/sair')
def logout(request: Request, response: Response):
    token = request.cookies.get(COOKIE)
    if token:
        with db() as c:
            c.execute('DELETE FROM sessao WHERE hash_token=?', (hashlib.sha256(token.encode()).hexdigest(),))
    response.delete_cookie(COOKIE, path='/')
    return {'ok': True}


@app.get('/api/config/blockchain')
def get_blockchain_config(user=Depends(who)):
    with db() as c:
        row = c.execute("SELECT valor FROM configuracao WHERE chave='contrato_endereco'").fetchone()
    addr = row['valor'] if row else DEFAULT_CONTRACT
    return {'contrato_endereco': addr or '', 'rede': 'Sepolia', 'chain_id': 11155111}


@app.put('/api/config/blockchain')
def save_blockchain_config(payload: BlockchainConfig, user=Depends(admin)):
    addr = payload.contrato_endereco.strip()
    if addr and not re.fullmatch(r'0x[a-fA-F0-9]{40}', addr):
        error('Informe um endereço Ethereum válido com 42 caracteres (0x...).')
    with db() as c:
        c.execute(
            '''INSERT INTO configuracao(chave, valor, atualizado_em) VALUES('contrato_endereco', ?, CURRENT_TIMESTAMP)
               ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor, atualizado_em=CURRENT_TIMESTAMP''',
            (addr,),
        )
        audit(c, user['id'], 'Atualizou contrato blockchain', 'configuracao', None)
    return {'ok': True, 'contrato_endereco': addr}


@app.get('/api/pessoas')
def people(user=Depends(who)):
    with db() as c:
        return [dict(r) for r in c.execute('SELECT * FROM pessoa ORDER BY id DESC')]


@app.post('/api/pessoas')
def add_person(payload: Person, user=Depends(who)):
    with db() as c:
        cur = c.execute(
            'INSERT INTO pessoa(nome,documento,telefone,email,tipo,status) VALUES(?,?,?,?,?,?)',
            (
                clean(payload.nome, 'Nome', 100),
                clean(payload.documento, 'Documento', 20),
                payload.telefone[:20],
                payload.email[:100],
                payload.tipo[:30],
                payload.status[:20],
            ),
        )
        audit(c, user['id'], 'Cadastrou', 'pessoa', cur.lastrowid)
        return {'id': cur.lastrowid}


@app.put('/api/pessoas/{person_id}')
def edit_person(person_id: int, payload: Person, user=Depends(who)):
    with db() as c:
        cur = c.execute(
            'UPDATE pessoa SET nome=?,documento=?,telefone=?,email=?,tipo=?,status=? WHERE id=?',
            (
                clean(payload.nome, 'Nome', 100),
                clean(payload.documento, 'Documento', 20),
                payload.telefone[:20],
                payload.email[:100],
                payload.tipo[:30],
                payload.status[:20],
                person_id,
            ),
        )
        if not cur.rowcount:
            error('Pessoa não encontrada.', 404)
        audit(c, user['id'], 'Editou', 'pessoa', person_id)
    return {'ok': True}


@app.get('/api/compartimentos')
def compartments(user=Depends(who)):
    with db() as c:
        return [
            dict(r)
            for r in c.execute(
                '''SELECT c.*,
                          (SELECT COUNT(*) FROM objeto_encontrado o
                           WHERE o.compartimento_id=c.id AND o.status='Disponível') AS ocupacao
                   FROM compartimento_armazenamento c ORDER BY c.id'''
            )
        ]


@app.post('/api/compartimentos')
def add_compartment(payload: Compartment, user=Depends(who)):
    with db() as c:
        cur = c.execute(
            'INSERT INTO compartimento_armazenamento(nome,tipo,capacidade_maxima,status,observacao) VALUES(?,?,?,?,?)',
            (
                clean(payload.nome, 'Nome', 100),
                payload.tipo[:50],
                payload.capacidade_maxima,
                payload.status[:20],
                payload.observacao[:255],
            ),
        )
        audit(c, user['id'], 'Cadastrou', 'compartimento', cur.lastrowid)
    return {'id': cur.lastrowid}


@app.put('/api/compartimentos/{comp_id}')
def edit_compartment(comp_id: int, payload: Compartment, user=Depends(who)):
    with db() as c:
        occupied = c.execute(
            "SELECT COUNT(*) FROM objeto_encontrado WHERE compartimento_id=? AND status='Disponível'",
            (comp_id,),
        ).fetchone()[0]
        if payload.capacidade_maxima < occupied:
            error(f'A capacidade não pode ser menor que a ocupação atual ({occupied}).')
        cur = c.execute(
            'UPDATE compartimento_armazenamento SET nome=?,tipo=?,capacidade_maxima=?,status=?,observacao=? WHERE id=?',
            (
                clean(payload.nome, 'Nome', 100),
                payload.tipo[:50],
                payload.capacidade_maxima,
                payload.status[:20],
                payload.observacao[:255],
                comp_id,
            ),
        )
        if not cur.rowcount:
            error('Compartimento não encontrado.', 404)
        audit(c, user['id'], 'Editou', 'compartimento', comp_id)
    return {'ok': True}


OBJECT_SELECT = '''
SELECT o.*,
       c.nome AS compartimento_nome,
       d.data_devolucao AS devolucao_data,
       (SELECT COUNT(*) FROM custodia_transacao ct WHERE ct.objeto_id = o.id) AS total_tx
FROM objeto_encontrado o
JOIN compartimento_armazenamento c ON c.id = o.compartimento_id
LEFT JOIN devolucao_objeto d ON d.objeto_id = o.id
'''


@app.get('/api/objetos')
def objects(user=Depends(who)):
    with db() as c:
        return [dict(r) for r in c.execute(OBJECT_SELECT + ' ORDER BY o.id DESC')]


@app.post('/api/objetos')
def add_object(payload: ObjectIn, user=Depends(who)):
    with db() as c:
        comp = c.execute('SELECT * FROM compartimento_armazenamento WHERE id=?', (payload.compartimento_id,)).fetchone()
        if not comp:
            error('Compartimento não encontrado.', 404)
        if comp['status'].lower() != 'ativo':
            error('O compartimento selecionado não está ativo.', 409)
        occupied = c.execute(
            "SELECT COUNT(*) FROM objeto_encontrado WHERE compartimento_id=? AND status='Disponível'",
            (payload.compartimento_id,),
        ).fetchone()[0]
        if occupied >= comp['capacidade_maxima']:
            error('O compartimento selecionado atingiu sua capacidade máxima.', 409)
        duplicate = c.execute(
            '''SELECT id FROM objeto_encontrado
               WHERE status='Disponível' AND lower(categoria)=lower(?) AND lower(cor)=lower(?)
                 AND lower(local_encontrado)=lower(?) AND compartimento_id=? LIMIT 1''',
            (payload.categoria, payload.cor, payload.local_encontrado, payload.compartimento_id),
        ).fetchone()
        if duplicate and not payload.confirmar_duplicidade:
            raise HTTPException(
                status_code=409,
                detail={
                    'codigo': 'DUPLICIDADE',
                    'mensagem': 'Já existe um objeto semelhante disponível. Confirme para cadastrar mesmo assim.',
                },
            )
        cur = c.execute(
            '''INSERT INTO objeto_encontrado(nome,categoria,cor,local_encontrado,data_encontrado,descricao,status,compartimento_id)
               VALUES(?,?,?,?,?,?,'Disponível',?)''',
            (
                clean(payload.nome, 'Nome', 100),
                clean(payload.categoria, 'Categoria', 50),
                clean(payload.cor, 'Cor', 30),
                clean(payload.local_encontrado, 'Local', 100),
                str(payload.data_encontrado),
                payload.descricao[:255],
                payload.compartimento_id,
            ),
        )
        audit(c, user['id'], 'Registrou', 'objeto', cur.lastrowid)
    return {'id': cur.lastrowid}


@app.get('/api/devolucoes')
def returns(user=Depends(who)):
    with db() as c:
        return [
            dict(r)
            for r in c.execute(
                '''SELECT d.*, p.nome pessoa_nome, o.nome objeto_nome, o.categoria
                   FROM devolucao_objeto d
                   JOIN pessoa p ON p.id=d.pessoa_id
                   JOIN objeto_encontrado o ON o.id=d.objeto_id
                   ORDER BY d.id DESC'''
            )
        ]


@app.post('/api/devolucoes')
def add_return(payload: ReturnIn, user=Depends(who)):
    with db() as c:
        p = c.execute('SELECT * FROM pessoa WHERE id=?', (payload.pessoa_id,)).fetchone()
        o = c.execute('SELECT * FROM objeto_encontrado WHERE id=?', (payload.objeto_id,)).fetchone()
        if not p:
            error('Pessoa não encontrada.', 404)
        if p['status'].lower() != 'ativo':
            error('Pessoa inativa não pode receber objetos.', 409)
        if not o:
            error('Objeto não encontrado.', 404)
        if o['status'] != 'Disponível':
            error('Esse objeto não está disponível para devolução.', 409)
        cutoff = str(payload.data_devolucao - timedelta(days=15))
        previous = c.execute(
            '''SELECT COUNT(*) FROM devolucao_objeto d
               JOIN objeto_encontrado o ON o.id=d.objeto_id
               WHERE d.pessoa_id=? AND lower(o.categoria)=lower(?)
                 AND d.data_devolucao BETWEEN ? AND ?''',
            (payload.pessoa_id, o['categoria'], cutoff, str(payload.data_devolucao)),
        ).fetchone()[0]
        if previous and not payload.confirmacao_adicional:
            raise HTTPException(
                status_code=409,
                detail={
                    'codigo': 'CONFIRMACAO_15_DIAS',
                    'mensagem': 'Essa pessoa recebeu um objeto da mesma categoria nos últimos 15 dias. Confirme a devolução.',
                },
            )
        cur = c.execute(
            '''INSERT INTO devolucao_objeto(pessoa_id,objeto_id,data_devolucao,observacao,confirmacao_adicional)
               VALUES(?,?,?,?,?)''',
            (
                payload.pessoa_id,
                payload.objeto_id,
                str(payload.data_devolucao),
                payload.observacao[:255],
                int(payload.confirmacao_adicional),
            ),
        )
        c.execute("UPDATE objeto_encontrado SET status='Devolvido' WHERE id=?", (payload.objeto_id,))
        audit(c, user['id'], 'Devolveu', 'objeto', payload.objeto_id)
    return {'id': cur.lastrowid}


@app.get('/api/painel')
def dashboard(user=Depends(who)):
    with db() as c:
        def count(sql):
            return c.execute(sql).fetchone()[0]

        cats = [
            dict(r)
            for r in c.execute(
                'SELECT categoria AS nome,COUNT(*) AS total FROM objeto_encontrado GROUP BY categoria ORDER BY total DESC'
            )
        ]
        recent = [
            dict(r)
            for r in c.execute(
                'SELECT id, nome,categoria,status,data_encontrado FROM objeto_encontrado ORDER BY id DESC LIMIT 6'
            )
        ]
        activities = [
            dict(r)
            for r in c.execute(
                '''SELECT a.*,u.nome usuario_nome FROM auditoria a
                   LEFT JOIN usuario u ON u.id=a.usuario_id ORDER BY a.id DESC LIMIT 8'''
            )
        ]
        return {
            'total_objetos': count('SELECT COUNT(*) FROM objeto_encontrado'),
            'disponiveis': count("SELECT COUNT(*) FROM objeto_encontrado WHERE status='Disponível'"),
            'devolvidos': count("SELECT COUNT(*) FROM objeto_encontrado WHERE status='Devolvido'"),
            'ancorados': count("SELECT COUNT(*) FROM objeto_encontrado WHERE tx_hash <> ''"),
            'pessoas': count('SELECT COUNT(*) FROM pessoa'),
            'compartimentos': count('SELECT COUNT(*) FROM compartimento_armazenamento'),
            'categorias': cats,
            'recentes': recent,
            'atividades': activities,
        }


@app.get('/api/avisos')
def notices(user=Depends(who)):
    with db() as c:
        return [dict(r) for r in c.execute('SELECT * FROM aviso ORDER BY id DESC LIMIT 50')]


@app.post('/api/avisos')
def add_notice(payload: Notice, user=Depends(who)):
    with db() as c:
        cur = c.execute(
            'INSERT INTO aviso(titulo,mensagem,usuario_id) VALUES(?,?,?)',
            (clean(payload.titulo, 'Título', 120), clean(payload.mensagem, 'Mensagem', 1500), user['id']),
        )
        audit(c, user['id'], 'Publicou', 'aviso', cur.lastrowid)
    return {'id': cur.lastrowid}


@app.delete('/api/avisos/{notice_id}')
def delete_notice(notice_id: int, user=Depends(admin)):
    with db() as c:
        cur = c.execute('DELETE FROM aviso WHERE id=?', (notice_id,))
        if not cur.rowcount:
            error('Aviso não encontrado.', 404)
        audit(c, user['id'], 'Excluiu', 'aviso', notice_id)
    return {'ok': True}


@app.get('/api/objetos/{object_id}/custodia')
def custody_history(object_id: int, user=Depends(who)):
    with db() as c:
        item = c.execute('SELECT id FROM objeto_encontrado WHERE id=?', (object_id,)).fetchone()
        if not item:
            error('Objeto não encontrado.', 404)
        rows = c.execute(
            '''SELECT ct.*, u.nome AS usuario_nome
               FROM custodia_transacao ct
               LEFT JOIN usuario u ON u.id = ct.usuario_id
               WHERE ct.objeto_id = ?
               ORDER BY ct.id ASC''',
            (object_id,),
        ).fetchall()
        return [dict(r) for r in rows]


@app.post('/api/objetos/{object_id}/comprovante')
def save_proof(object_id: int, payload: Proof, user=Depends(who)):
    if not re.fullmatch(r'0x[a-fA-F0-9]{64}', payload.tx_hash):
        error('Hash de transação inválido.')
    if payload.resumo_hash and not re.fullmatch(r'0x[a-fA-F0-9]{64}', payload.resumo_hash):
        error('Hash de resumo inválido.')
    if payload.carteira and not re.fullmatch(r'0x[a-fA-F0-9]{40}', payload.carteira):
        error('Endereço de carteira inválido.')
    if payload.contrato_endereco and not re.fullmatch(r'0x[a-fA-F0-9]{40}', payload.contrato_endereco):
        error('Endereço do contrato inválido.')
    etapa = payload.etapa.strip()[:30] or 'Registrado'
    obs = payload.observacao.strip()[:160]
    with db() as c:
        cur = c.execute('UPDATE objeto_encontrado SET tx_hash=? WHERE id=?', (payload.tx_hash, object_id))
        if not cur.rowcount:
            error('Objeto não encontrado.', 404)
        c.execute(
            '''INSERT INTO custodia_transacao(
                 objeto_id, tx_hash, etapa, resumo_hash, carteira, contrato_endereco, bloco, observacao, usuario_id
               ) VALUES(?,?,?,?,?,?,?,?,?)''',
            (
                object_id,
                payload.tx_hash,
                etapa,
                payload.resumo_hash,
                payload.carteira,
                payload.contrato_endereco,
                payload.bloco,
                obs,
                user['id'],
            ),
        )
        audit(c, user['id'], f'Registrou transação blockchain ({etapa})', 'objeto', object_id)
    return {
        'ok': True,
        'aviso': 'Comprovante salvo no histórico local. A validação definitiva pode ser auditada no contrato e no Etherscan.',
    }


@app.get('/api/relatorios/{kind}.csv')
def csv_report(kind: str, user=Depends(who)):
    queries = {
        'objetos': '''SELECT o.id, o.nome, o.categoria, o.cor, o.local_encontrado, o.data_encontrado,
                             o.descricao, o.status, c.nome AS compartimento, o.tx_hash
                      FROM objeto_encontrado o
                      JOIN compartimento_armazenamento c ON c.id = o.compartimento_id
                      ORDER BY o.id''',
        'devolucoes': '''SELECT d.id, p.nome AS pessoa, o.nome AS objeto, o.categoria,
                                d.data_devolucao, d.confirmacao_adicional, d.observacao
                         FROM devolucao_objeto d
                         JOIN pessoa p ON p.id=d.pessoa_id
                         JOIN objeto_encontrado o ON o.id=d.objeto_id
                         ORDER BY d.id''',
    }
    if kind not in queries:
        error('Relatório não encontrado.', 404)
    with db() as c:
        cur = c.execute(queries[kind])
        rows = cur.fetchall()
        keys = [x[0] for x in cur.description]
    out = io.StringIO()
    out.write('\ufeff')
    writer = csv.writer(out, delimiter=';')
    writer.writerow(keys)
    writer.writerows([list(r) for r in rows])
    out.seek(0)
    return Response(
        out.getvalue(),
        media_type='text/csv; charset=utf-8',
        headers={'Content-Disposition': f'attachment; filename="relatorio_{kind}.csv"'},
    )


@app.get('/api/relatorios/{kind}/imprimir', response_class=HTMLResponse)
def printable_report(kind: str, user=Depends(who)):
    if kind not in {'objetos', 'devolucoes'}:
        error('Relatório não encontrado.', 404)
    now_str = datetime.now().strftime('%d/%m/%Y às %H:%M')
    with db() as c:
        cfg = c.execute("SELECT valor FROM configuracao WHERE chave='contrato_endereco'").fetchone()
        contract_addr = (cfg['valor'] if cfg else DEFAULT_CONTRACT) or 'Não configurado'
        if kind == 'objetos':
            title = 'Relatório de Objetos Encontrados e Cadeia de Custódia'
            rows = c.execute(
                '''SELECT o.id, o.nome, o.categoria, o.cor, o.local_encontrado, o.data_encontrado,
                          o.status, c.nome AS compartimento, o.tx_hash
                   FROM objeto_encontrado o
                   JOIN compartimento_armazenamento c ON c.id = o.compartimento_id
                   ORDER BY o.id'''
            ).fetchall()
            headers = ['Código', 'Objeto', 'Categoria', 'Cor', 'Local', 'Data', 'Compartimento', 'Status', 'Blockchain (Tx)']
            body_rows = ''.join(
                f'''<tr>
                    <td><code>ARQ-{r["id"]:05d}</code></td>
                    <td><strong>{html.escape(r["nome"])}</strong></td>
                    <td>{html.escape(r["categoria"])}</td>
                    <td>{html.escape(r["cor"])}</td>
                    <td>{html.escape(r["local_encontrado"])}</td>
                    <td>{html.escape(r["data_encontrado"])}</td>
                    <td>{html.escape(r["compartimento"])}</td>
                    <td>{html.escape("Em custódia" if r["status"] == "Disponível" else r["status"])}</td>
                    <td><code>{html.escape((r["tx_hash"][:14] + "...") if r["tx_hash"] else "Pendente")}</code></td>
                </tr>'''
                for r in rows
            )
            disponiveis = sum(1 for r in rows if r['status'] == 'Disponível')
            ancorados = sum(1 for r in rows if r['tx_hash'])
            summary = f'Total: <strong>{len(rows)}</strong> · Em custódia: <strong>{disponiveis}</strong> · Devolvidos: <strong>{len(rows)-disponiveis}</strong> · Ancorados na Sepolia: <strong>{ancorados}</strong>'
        else:
            title = 'Relatório de Devoluções Realizadas'
            rows = c.execute(
                '''SELECT d.id, p.nome AS pessoa, p.documento, o.id AS objeto_id, o.nome AS objeto,
                          o.categoria, d.data_devolucao, d.confirmacao_adicional, d.observacao
                   FROM devolucao_objeto d
                   JOIN pessoa p ON p.id=d.pessoa_id
                   JOIN objeto_encontrado o ON o.id=d.objeto_id
                   ORDER BY d.id'''
            ).fetchall()
            headers = ['Código', 'Objeto', 'Categoria', 'Pessoa', 'Documento', 'Data', 'Validação', 'Observação']
            body_rows = ''.join(
                f'''<tr>
                    <td><code>DEV-{r["id"]:04d}</code></td>
                    <td><strong>ARQ-{r["objeto_id"]:05d} — {html.escape(r["objeto"])}</strong></td>
                    <td>{html.escape(r["categoria"])}</td>
                    <td>{html.escape(r["pessoa"])}</td>
                    <td>{html.escape(r["documento"])}</td>
                    <td>{html.escape(r["data_devolucao"])}</td>
                    <td>{"Confirmação 15 dias" if r["confirmacao_adicional"] else "Padrão"}</td>
                    <td>{html.escape(r["observacao"] or "—")}</td>
                </tr>'''
                for r in rows
            )
            especiais = sum(1 for r in rows if r['confirmacao_adicional'])
            summary = f'Total de devoluções: <strong>{len(rows)}</strong> · Com confirmação adicional (15 dias): <strong>{especiais}</strong>'

    ths = ''.join(f'<th>{h}</th>' for h in headers)
    page_html = f'''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>{html.escape(title)} — Arquivo</title>
<style>
  @page {{ size: A4 landscape; margin: 14mm; }}
  * {{ box-sizing: border-box; }}
  body {{ font-family: "Segoe UI", Arial, sans-serif; color: #1e2923; margin: 0; padding: 24px; background: #f8f7f3; }}
  .sheet {{ max-width: 1120px; margin: 0 auto; background: #fff; border: 1px solid #e2e4dc; border-radius: 12px; padding: 28px; }}
  .top {{ display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #3c6247; padding-bottom: 14px; margin-bottom: 16px; }}
  h1 {{ margin: 0 0 6px; font-size: 20px; color: #233e30; }}
  .meta {{ font-size: 12px; color: #5f6961; line-height: 1.6; }}
  .actions {{ display: flex; gap: 8px; }}
  .btn {{ background: #3c6247; color: #fff; border: 0; border-radius: 8px; padding: 9px 14px; font-weight: 600; font-size: 12px; cursor: pointer; }}
  .btn.sec {{ background: #edf1ea; color: #233e30; }}
  .summary {{ background: #f3f6ef; border: 1px solid #dce5d7; border-radius: 8px; padding: 10px 14px; font-size: 12px; margin-bottom: 16px; }}
  table {{ width: 100%; border-collapse: collapse; font-size: 11.5px; }}
  th {{ background: #eff2eb; color: #233e30; text-align: left; padding: 9px 10px; border-bottom: 1px solid #d5ddd2; }}
  td {{ padding: 8px 10px; border-bottom: 1px solid #ecece6; vertical-align: top; }}
  code {{ font-family: Consolas, monospace; font-size: 10.5px; background: #f2f4ee; padding: 2px 5px; border-radius: 4px; }}
  .foot {{ margin-top: 18px; font-size: 11px; color: #6e776f; display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }}
  @media print {{
    body {{ background: #fff; padding: 0; }}
    .sheet {{ border: 0; border-radius: 0; padding: 0; max-width: none; }}
    .actions {{ display: none !important; }}
  }}
</style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div>
        <h1>Arquivo — {html.escape(title)}</h1>
        <div class="meta">
          IFES Campus Cachoeiro de Itapemirim · Sistemas Distribuídos · Emitido por {html.escape(user["nome"])} em {now_str}
        </div>
      </div>
      <div class="actions">
        <button class="btn" onclick="window.print()">Salvar / Imprimir PDF</button>
        <button class="btn sec" onclick="window.close()">Fechar</button>
      </div>
    </div>
    <div class="summary">{summary}</div>
    <table>
      <thead><tr>{ths}</tr></thead>
      <tbody>{body_rows or f'<tr><td colspan="{len(headers)}">Nenhum registro encontrado.</td></tr>'}</tbody>
    </table>
    <div class="foot">
      <span>Smart Contract (Sepolia): <code>{html.escape(contract_addr)}</code></span>
      <span>Relatório gerado pelo sistema Arquivo Web</span>
    </div>
  </div>
</body>
</html>'''
    return HTMLResponse(page_html)


@app.get('/api/objetos/{object_id}')
def get_object(object_id: int, user=Depends(who)):
    with db() as c:
        item = c.execute(OBJECT_SELECT + ' WHERE o.id=?', (object_id,)).fetchone()
        if not item:
            error('Objeto não encontrado.', 404)
        return dict(item)


@app.put('/api/objetos/{object_id}')
def edit_object(object_id: int, payload: ObjectIn, user=Depends(who)):
    with db() as c:
        item = c.execute('SELECT * FROM objeto_encontrado WHERE id=?', (object_id,)).fetchone()
        if not item:
            error('Objeto não encontrado.', 404)
        comp = c.execute('SELECT * FROM compartimento_armazenamento WHERE id=?', (payload.compartimento_id,)).fetchone()
        if not comp:
            error('Compartimento não encontrado.', 404)
        if payload.compartimento_id != item['compartimento_id']:
            if comp['status'].lower() != 'ativo':
                error('O compartimento de destino está inativo.', 409)
            occupied = c.execute(
                "SELECT COUNT(*) FROM objeto_encontrado WHERE compartimento_id=? AND status='Disponível'",
                (payload.compartimento_id,),
            ).fetchone()[0]
            if item['status'] == 'Disponível' and occupied >= comp['capacidade_maxima']:
                error('O compartimento de destino está cheio.', 409)
        c.execute(
            '''UPDATE objeto_encontrado
               SET nome=?,categoria=?,cor=?,local_encontrado=?,data_encontrado=?,descricao=?,compartimento_id=?
               WHERE id=?''',
            (
                clean(payload.nome, 'Nome', 100),
                clean(payload.categoria, 'Categoria', 50),
                clean(payload.cor, 'Cor', 30),
                clean(payload.local_encontrado, 'Local', 100),
                str(payload.data_encontrado),
                payload.descricao[:255],
                payload.compartimento_id,
                object_id,
            ),
        )
        audit(c, user['id'], 'Atualizou', 'objeto', object_id)
    return {'ok': True}


@app.delete('/api/objetos/{object_id}')
def delete_object(object_id: int, user=Depends(admin)):
    with db() as c:
        if c.execute('SELECT 1 FROM devolucao_objeto WHERE objeto_id=?', (object_id,)).fetchone():
            error('Objeto com histórico de devolução não pode ser excluído. Preserve a rastreabilidade.', 409)
        item = c.execute('SELECT tx_hash FROM objeto_encontrado WHERE id=?', (object_id,)).fetchone()
        if not item:
            error('Objeto não encontrado.', 404)
        has_chain = bool(item['tx_hash']) or bool(
            c.execute('SELECT 1 FROM custodia_transacao WHERE objeto_id=?', (object_id,)).fetchone()
        )
        if has_chain:
            error('Objeto com comprovante blockchain não pode ser excluído.', 409)
        c.execute('DELETE FROM objeto_encontrado WHERE id=?', (object_id,))
        audit(c, user['id'], 'Excluiu', 'objeto', object_id)
    return {'ok': True}


@app.delete('/api/pessoas/{person_id}')
def delete_person(person_id: int, user=Depends(admin)):
    with db() as c:
        if c.execute('SELECT 1 FROM devolucao_objeto WHERE pessoa_id=?', (person_id,)).fetchone():
            error('Pessoa possui devoluções vinculadas. Prefira marcar como inativa.', 409)
        cur = c.execute('DELETE FROM pessoa WHERE id=?', (person_id,))
        if not cur.rowcount:
            error('Pessoa não encontrada.', 404)
        audit(c, user['id'], 'Excluiu', 'pessoa', person_id)
    return {'ok': True}


@app.delete('/api/compartimentos/{comp_id}')
def delete_compartment(comp_id: int, user=Depends(admin)):
    with db() as c:
        if c.execute('SELECT 1 FROM objeto_encontrado WHERE compartimento_id=?', (comp_id,)).fetchone():
            error('Compartimento possui objetos vinculados. Transfira-os antes de excluir.', 409)
        cur = c.execute('DELETE FROM compartimento_armazenamento WHERE id=?', (comp_id,))
        if not cur.rowcount:
            error('Compartimento não encontrado.', 404)
        audit(c, user['id'], 'Excluiu', 'compartimento', comp_id)
    return {'ok': True}


@app.put('/api/devolucoes/{return_id}')
def edit_return(return_id: int, payload: ReturnIn, user=Depends(who)):
    with db() as c:
        old = c.execute('SELECT * FROM devolucao_objeto WHERE id=?', (return_id,)).fetchone()
        if not old:
            error('Devolução não encontrada.', 404)
        p = c.execute('SELECT * FROM pessoa WHERE id=?', (payload.pessoa_id,)).fetchone()
        o = c.execute('SELECT * FROM objeto_encontrado WHERE id=?', (payload.objeto_id,)).fetchone()
        if not p or not o:
            error('Pessoa ou objeto não encontrado.', 404)
        if p['status'].lower() != 'ativo':
            error('Pessoa inativa não pode receber objetos.', 409)
        if payload.objeto_id != old['objeto_id'] and o['status'] != 'Disponível':
            error('Objeto não disponível.', 409)
        cutoff = str(payload.data_devolucao - timedelta(days=15))
        last = c.execute(
            '''SELECT COUNT(*) FROM devolucao_objeto d
               JOIN objeto_encontrado o ON o.id=d.objeto_id
               WHERE d.id<>? AND d.pessoa_id=? AND lower(o.categoria)=lower(?)
                 AND d.data_devolucao BETWEEN ? AND ?''',
            (return_id, payload.pessoa_id, o['categoria'], cutoff, str(payload.data_devolucao)),
        ).fetchone()[0]
        if last and not payload.confirmacao_adicional:
            raise HTTPException(
                status_code=409,
                detail={
                    'codigo': 'CONFIRMACAO_15_DIAS',
                    'mensagem': 'Pessoa com devolução da mesma categoria nos últimos 15 dias. Confirme a operação.',
                },
            )
        c.execute(
            '''UPDATE devolucao_objeto
               SET pessoa_id=?,objeto_id=?,data_devolucao=?,observacao=?,confirmacao_adicional=?
               WHERE id=?''',
            (
                payload.pessoa_id,
                payload.objeto_id,
                str(payload.data_devolucao),
                payload.observacao[:255],
                int(payload.confirmacao_adicional),
                return_id,
            ),
        )
        if payload.objeto_id != old['objeto_id']:
            c.execute("UPDATE objeto_encontrado SET status='Disponível' WHERE id=?", (old['objeto_id'],))
            c.execute("UPDATE objeto_encontrado SET status='Devolvido' WHERE id=?", (payload.objeto_id,))
        audit(c, user['id'], 'Atualizou', 'devolucao', return_id)
    return {'ok': True}


@app.delete('/api/devolucoes/{return_id}')
def delete_return(return_id: int, user=Depends(admin)):
    with db() as c:
        old = c.execute('SELECT * FROM devolucao_objeto WHERE id=?', (return_id,)).fetchone()
        if not old:
            error('Devolução não encontrada.', 404)
        obj_row = c.execute('SELECT tx_hash FROM objeto_encontrado WHERE id=?', (old['objeto_id'],)).fetchone()
        has_chain = bool(obj_row['tx_hash']) or bool(
            c.execute('SELECT 1 FROM custodia_transacao WHERE objeto_id=?', (old['objeto_id'],)).fetchone()
        )
        if has_chain:
            error('Devolução vinculada a registro blockchain não pode ser apagada.', 409)
        c.execute('DELETE FROM devolucao_objeto WHERE id=?', (return_id,))
        c.execute("UPDATE objeto_encontrado SET status='Disponível' WHERE id=?", (old['objeto_id'],))
        audit(c, user['id'], 'Excluiu', 'devolucao', return_id)
    return {'ok': True}


@app.get('/api/auditoria')
def timeline(objeto_id: Optional[int] = None, user=Depends(who)):
    with db() as c:
        if objeto_id is None:
            rows = c.execute(
                '''SELECT a.*,u.nome usuario_nome FROM auditoria a
                   LEFT JOIN usuario u ON u.id=a.usuario_id ORDER BY a.id DESC LIMIT 100'''
            ).fetchall()
        else:
            rows = c.execute(
                '''SELECT a.*,u.nome usuario_nome FROM auditoria a
                   LEFT JOIN usuario u ON u.id=a.usuario_id
                   WHERE a.entidade='objeto' AND a.entidade_id=? ORDER BY a.id DESC LIMIT 100''',
                (objeto_id,),
            ).fetchall()
        return [dict(r) for r in rows]


@app.get('/api/usuarios')
def users(user=Depends(admin)):
    with db() as c:
        return [dict(r) for r in c.execute('SELECT id,nome,email,perfil,criado_em FROM usuario ORDER BY id')]


@app.post('/api/admin/banco/zerar')
def admin_reset_db(user=Depends(admin)):
    with db() as c:
        clear_operational_data(c)
        audit(c, user['id'], 'Zerou banco operacional', 'banco', None)
        counts = _db_counts(c)
    return {'ok': True, **counts}


@app.post('/api/admin/banco/popular-regras')
def admin_seed_rules(user=Depends(admin)):
    with db() as c:
        clear_operational_data(c)
        seed_business_rules(c)
        audit(c, user['id'], 'Carregou cenário de regras de negócio', 'banco', None)
        counts = _db_counts(c)
    return {'ok': True, **counts}


@app.post('/api/admin/banco/popular-lote')
def admin_seed_batch(payload: Optional[BatchSeed] = Body(default=None), user=Depends(admin)):
    batch = payload if payload is not None else BatchSeed()
    with db() as c:
        seed_batch(c, batch.quantidade)
        audit(c, user['id'], f'Populou lote (+{batch.quantidade} objetos)', 'banco', None)
        counts = _db_counts(c)
    return {'ok': True, 'adicionados': batch.quantidade, **counts}


@app.get('/')
def index():
    return FileResponse(BASE / 'index.html')


@app.get('/{path:path}')
def static_file(path: str):
    if path.startswith('api/') or path.startswith('data/') or path.startswith('.') or '..' in Path(path).parts:
        error('Arquivo não encontrado.', 404)
    target = (BASE / path).resolve()
    if (
        not target.is_relative_to(BASE)
        or not target.is_file()
        or target.suffix.lower() not in {'.js', '.css', '.png', '.jpg', '.jpeg', '.svg', '.webp', '.ico'}
    ):
        error('Arquivo não encontrado.', 404)
    return FileResponse(target)
