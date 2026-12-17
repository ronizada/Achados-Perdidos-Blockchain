// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title CadeiaCustodia
 * @notice Cadeia de custodia imutavel para o sistema Achados & Perdidos Inteligente.
 * @dev Armazena apenas identificadores, hashes criptograficos (keccak256), etapas e
 *      observacoes operacionais curtas. Dados pessoais (nome, documento, telefone, e-mail)
 *      permanecem exclusivamente fora da blockchain (LGPD).
 */
contract CadeiaCustodia {
    enum Etapa {
        NaoRegistrado,
        Registrado,
        Atualizado,
        Devolvido
    }

    struct RegistroAtual {
        bytes32 resumo;
        address responsavelInicial;
        address ultimoResponsavel;
        uint256 criadoEm;
        uint256 atualizadoEm;
        Etapa etapa;
        uint256 totalEventos;
    }

    struct MarcoCustodia {
        bytes32 resumo;
        address responsavel;
        uint256 data;
        Etapa etapa;
        string observacao;
    }

    address public immutable administrador;
    uint256 public totalObjetosRegistrados;

    mapping(address => bool) public operadores;
    mapping(uint256 => RegistroAtual) private registros;
    mapping(uint256 => MarcoCustodia[]) private historico;

    event OperadorAtualizado(address indexed operador, bool autorizado);
    event ObjetoRegistrado(
        uint256 indexed objetoId,
        bytes32 resumo,
        address indexed responsavel,
        uint256 data,
        string observacao
    );
    event CustodiaAtualizada(
        uint256 indexed objetoId,
        bytes32 novoResumo,
        Etapa etapa,
        address indexed responsavel,
        uint256 data,
        string observacao
    );

    modifier somenteAdministrador() {
        require(msg.sender == administrador, "Somente o administrador do contrato");
        _;
    }

    modifier somenteOperador() {
        require(
            msg.sender == administrador || operadores[msg.sender],
            "Carteira nao autorizada como operadora"
        );
        _;
    }

    constructor() {
        administrador = msg.sender;
        operadores[msg.sender] = true;
        emit OperadorAtualizado(msg.sender, true);
    }

    /**
     * @notice Autoriza ou revoga uma carteira MetaMask de operador da equipe.
     */
    function autorizarOperador(address operador, bool autorizado) external somenteAdministrador {
        require(operador != address(0), "Endereco invalido");
        require(operador != administrador, "Administrador nao pode ser revogado");
        operadores[operador] = autorizado;
        emit OperadorAtualizado(operador, autorizado);
    }

    /**
     * @notice Verifica se uma conta tem permissao para gravar eventos de custodia.
     */
    function ehOperador(address conta) external view returns (bool) {
        return conta == administrador || operadores[conta];
    }

    /**
     * @notice Verifica se um objeto ja possui registro inicial na blockchain.
     */
    function existeObjeto(uint256 objetoId) external view returns (bool) {
        return registros[objetoId].criadoEm != 0;
    }

    /**
     * @notice Registra o primeiro marco de custodia de um objeto encontrado.
     * @param objetoId Identificador unico do objeto no sistema web.
     * @param resumo Hash keccak256 dos atributos do objeto (sem dados pessoais).
     * @param observacao Descricao operacional curta da etapa (ate 160 bytes).
     */
    function registrarObjeto(
        uint256 objetoId,
        bytes32 resumo,
        string calldata observacao
    ) external somenteOperador {
        require(objetoId > 0, "ID invalido");
        require(resumo != bytes32(0), "Resumo vazio");
        require(registros[objetoId].criadoEm == 0, "Objeto ja registrado");
        require(bytes(observacao).length <= 160, "Observacao muito longa");

        string memory nota = bytes(observacao).length > 0
            ? observacao
            : "Registro inicial de custodia";

        registros[objetoId] = RegistroAtual({
            resumo: resumo,
            responsavelInicial: msg.sender,
            ultimoResponsavel: msg.sender,
            criadoEm: block.timestamp,
            atualizadoEm: block.timestamp,
            etapa: Etapa.Registrado,
            totalEventos: 1
        });

        historico[objetoId].push(
            MarcoCustodia({
                resumo: resumo,
                responsavel: msg.sender,
                data: block.timestamp,
                etapa: Etapa.Registrado,
                observacao: nota
            })
        );

        totalObjetosRegistrados += 1;

        emit ObjetoRegistrado(objetoId, resumo, msg.sender, block.timestamp, nota);
    }

    /**
     * @notice Registra uma nova etapa na cadeia de custodia (atualizacao ou devolucao).
     * @param objetoId Identificador do objeto.
     * @param novoResumo Novo hash keccak256 do estado atual do objeto.
     * @param novaEtapa Etapa da custodia: 2 (Atualizado) ou 3 (Devolvido).
     * @param observacao Nota operacional curta (sem dados pessoais, ate 160 bytes).
     */
    function atualizarCustodia(
        uint256 objetoId,
        bytes32 novoResumo,
        Etapa novaEtapa,
        string calldata observacao
    ) external somenteOperador {
        RegistroAtual storage r = registros[objetoId];
        require(r.criadoEm != 0, "Objeto nao registrado");
        require(novoResumo != bytes32(0), "Resumo vazio");
        require(
            novaEtapa == Etapa.Atualizado || novaEtapa == Etapa.Devolvido,
            "Etapa invalida"
        );
        require(bytes(observacao).length <= 160, "Observacao muito longa");

        string memory nota = bytes(observacao).length > 0
            ? observacao
            : (novaEtapa == Etapa.Devolvido ? "Devolucao registrada em custodia" : "Atualizacao de custodia");

        r.resumo = novoResumo;
        r.ultimoResponsavel = msg.sender;
        r.atualizadoEm = block.timestamp;
        r.etapa = novaEtapa;
        r.totalEventos += 1;

        historico[objetoId].push(
            MarcoCustodia({
                resumo: novoResumo,
                responsavel: msg.sender,
                data: block.timestamp,
                etapa: novaEtapa,
                observacao: nota
            })
        );

        emit CustodiaAtualizada(objetoId, novoResumo, novaEtapa, msg.sender, block.timestamp, nota);
    }

    /**
     * @notice Consulta o estado consolidado atual de um objeto na blockchain.
     */
    function consultarObjeto(uint256 objetoId)
        external
        view
        returns (
            bytes32 resumo,
            address responsavelInicial,
            address ultimoResponsavel,
            uint256 criadoEm,
            uint256 atualizadoEm,
            uint8 etapa,
            uint256 totalEventos
        )
    {
        RegistroAtual memory r = registros[objetoId];
        require(r.criadoEm != 0, "Objeto nao encontrado");
        return (
            r.resumo,
            r.responsavelInicial,
            r.ultimoResponsavel,
            r.criadoEm,
            r.atualizadoEm,
            uint8(r.etapa),
            r.totalEventos
        );
    }

    /**
     * @notice Retorna todos os marcos da cadeia de custodia registrados para o objeto.
     */
    function obterHistorico(uint256 objetoId) external view returns (MarcoCustodia[] memory) {
        return historico[objetoId];
    }

    /**
     * @notice Compara um hash calculado off-chain com o ultimo hash gravado on-chain.
     */
    function verificarIntegridade(uint256 objetoId, bytes32 resumoAtual)
        external
        view
        returns (
            bool registrado,
            bool integro,
            bytes32 resumoRegistrado,
            uint8 etapa
        )
    {
        RegistroAtual memory r = registros[objetoId];
        if (r.criadoEm == 0) {
            return (false, false, bytes32(0), uint8(Etapa.NaoRegistrado));
        }
        return (true, r.resumo == resumoAtual, r.resumo, uint8(r.etapa));
    }
}
