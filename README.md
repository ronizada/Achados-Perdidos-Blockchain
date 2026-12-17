# Arquivo — Achados & Perdidos Inteligente

![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=flat&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-REST%20API-009688?style=flat&logo=fastapi&logoColor=white)
![Solidity](https://img.shields.io/badge/Solidity-%5E0.8.20-363636?style=flat&logo=solidity&logoColor=white)
![Ethereum](https://img.shields.io/badge/Ethereum-Sepolia%20Testnet-627EEA?style=flat&logo=ethereum&logoColor=white)
![MetaMask](https://img.shields.io/badge/MetaMask-ethers.js%20v6-F6851B?style=flat)

Sistema web de gestão de **Achados e Perdidos** com **Cadeia de Custódia imutável na Blockchain Ethereum (Sepolia)** via **MetaMask**, desenvolvido como **Trabalho 2 de Sistemas Distribuídos** no **IFES — Campus Cachoeiro de Itapemirim** (Bacharelado em Sistemas de Informação).

> Evolução web do Trabalho 1 ([`Achados-Perdidos-gRPC`](https://github.com/ronizada/Achados-Perdidos-gRPC)), preservando as regras de negócio operacionais e adicionando prova criptográfica de integridade on-chain para prevenção de disputas.

---

## Arquitetura Híbrida (Off-chain + On-chain)

Para equilibrar desempenho, custo de gás e conformidade com a **LGPD (Lei nº 13.709/2018)**, o sistema separa o armazenamento em duas camadas:

- **Off-chain (`FastAPI` + `SQLite`):** armazena dados operacionais, cadastros de pessoas, compartimentos, devoluções, auditoria local, configurações e histórico de comprovantes (`tx_hash`).
- **On-chain (`contracts/CadeiaCustodia.sol` na Ethereum Sepolia):** grava apenas `objetoId`, resumo criptográfico `keccak256` (`bytes32`), etapa (`Registrado`, `Atualizado`, `Devolvido`), carteira assinante, carimbo de tempo e observação operacional curta (até 160 bytes) — **nenhum dado pessoal vai para a blockchain**.

---

## Funcionalidades

- **Autenticação e Perfis (RBAC):** cadastro, login, logout e "manter conectado" com hash **Argon2** e cookie `HttpOnly` (`SameSite=Lax`). A primeira conta cadastrada recebe perfil **Administrador**; as demais recebem **Operador**.
- **Painel de Controle (Dashboard):** indicadores em tempo real (incluindo itens ancorados na Ethereum), gráficos por categoria/status e linha do tempo de auditoria.
- **Gestão Operacional e Regras de Negócio:**
  - Bloqueio de compartimentos inativos ou com capacidade máxima atingida (`HTTP 409`).
  - Alerta de possível duplicidade de objetos (`HTTP 409 DUPLICIDADE`) com confirmação explícita.
  - Bloqueio de devoluções para pessoas inativas e transição automática de status (`Disponível` ↔ `Devolvido`).
  - **Regra dos 15 dias:** exige confirmação adicional quando a mesma pessoa retira outro objeto da mesma categoria em até 15 dias (`HTTP 409 CONFIRMACAO_15_DIAS`).
  - Integridade referencial impedindo exclusão de itens já ancorados na blockchain, objetos devolvidos, compartimentos ocupados ou pessoas com histórico.
- **Cadeia de Custódia (Ethereum Sepolia + MetaMask):**
  - Cálculo determinístico do hash `keccak256` incluindo nome, categoria, cor, local, data, **descrição**, status, compartimento e data de devolução.
  - Detecção imediata de adulteração local (`CONFERE` vs `DIVERGÊNCIA DETECTADA`).
  - Leitura do histórico completo de marcos (`obterHistorico`) e links diretos para o **Sepolia Etherscan**.
  - Governança multioperador (`autorizarOperador` / `ehOperador`) diretamente em **Configurações**.
- **Relatórios e Administração:** exportação em **CSV**, relatórios prontos para **Imprimir / Salvar em PDF**, tema claro e escuro, layout responsivo (`1920×1200` / `1920×1080`) e painel administrativo para popular cenários de teste ou zerar dados operacionais preservando login e endereço do contrato.

---

## Como Executar Localmente

**Pré-requisitos:** Python **3.11+** e navegador com a extensão [MetaMask](https://metamask.io/).

### Windows (automático)
1. Dê duplo clique em `INICIAR_WINDOWS.bat` (cria o `.venv`, instala dependências e inicia o servidor).
2. Acesse `http://127.0.0.1:8000` no navegador.
3. Clique em **Criar conta** para cadastrar o primeiro usuário (**Administrador**).

### Linux / macOS
```bash
bash INICIAR_LINUX.sh
```

### Execução manual
```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
python -m uvicorn server:app --host 127.0.0.1 --port 8000 --reload
```

> **Atenção:** não abra o `index.html` diretamente pelo explorador de arquivos; acesse sempre via `http://127.0.0.1:8000`.

---

## Como Implantar e Testar na Ethereum Sepolia

1. Na **MetaMask**, ative as redes de teste, selecione **Sepolia** (`Chain ID 11155111`) e certifique-se de ter saldo de SepoliaETH.
2. Abra o [Remix IDE](https://remix.ethereum.org/) e crie `CadeiaCustodia.sol` com o conteúdo de [`contracts/CadeiaCustodia.sol`](contracts/CadeiaCustodia.sol).
3. Em **Solidity Compiler**, selecione `0.8.20` (ou superior `0.8.x`) e compile.
4. Em **Deploy & Run Transactions**, escolha **Injected Provider – MetaMask**, confirme a rede **Sepolia** e clique em **Deploy**.
5. Copie o endereço gerado (`0x...`) e salve em **Configurações → Blockchain / Ethereum** no sistema web.
6. *(Opcional)* Em **Configurações → Operadores autorizados no contrato**, autorize outras carteiras MetaMask da equipe.
7. Na tela **Custódia**, selecione um objeto, conecte a MetaMask e clique em **Registrar na blockchain**.
8. Clique em **Consultar contrato & verificar integridade** para validar o selo **CONFERE** e visualizar os marcos on-chain.
9. *(Teste de disputa)* Edite a descrição do objeto em **Objetos** sem atualizar a custódia e consulte novamente em **Custódia** — o sistema acusará **DIVERGÊNCIA DETECTADA**.

### Funções do Smart Contract (`contracts/CadeiaCustodia.sol`)

| Função | Tipo | Finalidade |
| :--- | :--- | :--- |
| `registrarObjeto(objetoId, resumo, observacao)` | Escrita (`somenteOperador`) | Grava o Marco #1 (`Registrado`) e emite `ObjetoRegistrado`. |
| `atualizarCustodia(objetoId, novoResumo, novaEtapa, observacao)` | Escrita (`somenteOperador`) | Anexa novo marco (`Atualizado` ou `Devolvido`) sem sobrescrever o histórico. |
| `autorizarOperador(operador, autorizado)` | Escrita (`somenteAdministrador`) | Autoriza ou revoga carteiras MetaMask operadoras sem novo deploy. |
| `consultarObjeto(objetoId)` | Leitura (`view`) | Retorna resumo atual, responsáveis, datas, etapa e total de marcos. |
| `obterHistorico(objetoId)` | Leitura (`view`) | Lista todos os marcos imutáveis registrados para o objeto. |
| `verificarIntegridade(objetoId, resumoAtual)` | Leitura (`view`) | Compara o hash off-chain atual com o último hash gravado on-chain. |
| `existeObjeto(objetoId)` / `ehOperador(conta)` | Leitura (`view`) | Verifica existência do registro e permissão da carteira. |

---

## Estrutura do Projeto

```text
.
├── contracts/
│   └── CadeiaCustodia.sol   # Smart contract Solidity (^0.8.20)
├── tests/
│   └── test_api.py          # Suíte automatizada de testes da API e regras de negócio
├── server.py                # Backend FastAPI + SQLite + Argon2 + relatórios CSV/PDF
├── index.html               # Entrada da aplicação web
├── app.js                   # Interface SPA + integração MetaMask (ethers.js v6)
├── styles.css               # Design system (tema claro/escuro e responsividade)
├── requirements.txt         # Dependências Python
├── INICIAR_WINDOWS.bat      # Inicialização rápida no Windows
└── INICIAR_LINUX.sh         # Inicialização rápida no Linux/macOS
```

---

## Testes Automatizados

```bash
# Windows
.\.venv\Scripts\python.exe tests\test_api.py

# Linux / macOS
./.venv/bin/python tests/test_api.py
```

A documentação interativa da API fica disponível em `http://127.0.0.1:8000/api/docs`.

---

## Autores

- **Antonio Augusto**
- **Roni Herculano**

*Disciplina de Sistemas Distribuídos — Prof. João Paulo de Brito Gonçalves · IFES Campus Cachoeiro de Itapemirim (2026).*
