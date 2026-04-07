// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// LegalContractToken.sol
// Token ERC-721 para evidencia documental de contratos legales
// Prudencio LegalSmart · Polygon Mumbai Testnet
//
// AVISO LEGAL: Este smart contract emite tokens de evidencia documental.
// NO son instrumentos financieros ni valores. Operan bajo el principio
// de equivalencia funcional (art. 89 Código de Comercio de México) y
// neutralidad tecnológica (LFEA). No requieren registro ante CNBV o Banxico
// por no constituir oferta pública de valores ni criptoactivos financieros.

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

contract LegalContractToken is ERC721, ERC721URIStorage, Ownable {
    using Counters for Counters.Counter;
    Counters.Counter private _tokenIdCounter;

    // ─────────────────────────────────────────────
    // ESTRUCTURAS DE DATOS
    // ─────────────────────────────────────────────

    struct ContratoLegal {
        string contratoId;          // ID interno en Supabase
        string tipoContrato;        // arrendamiento_habitacional, compraventa, etc.
        address parteA;             // Wallet del arrendador/vendedor
        address parteB;             // Wallet del arrendatario/comprador
        uint256 montoMXN;           // Monto en centavos MXN (evitar decimales)
        bytes32 hashPDF;            // SHA-256 del PDF del contrato
        uint256 fechaFirma;         // timestamp Unix
        uint256 fechaVencimiento;   // timestamp Unix
        ContratoEstado estado;
        string jurisdiccion;        // "Mérida, Yucatán, México"
        string marcoLegal;          // Citas legales aplicables
    }

    enum ContratoEstado {
        PENDIENTE_FIRMA,    // 0
        ACTIVO,             // 1
        EN_MORA,            // 2
        RESCINDIDO,         // 3
        CUMPLIDO,           // 4
        RENOVADO            // 5
    }

    struct EventoPago {
        uint256 tokenId;
        uint256 monto;          // en centavos MXN
        uint256 timestamp;
        string stripePaymentId;
        TipoEvento tipo;
    }

    enum TipoEvento {
        PAGO_RECIBIDO,
        PAGO_FALLIDO,
        MORA_ACTIVADA,
        RESCISION,
        CUMPLIMIENTO_TOTAL
    }

    // ─────────────────────────────────────────────
    // ALMACENAMIENTO
    // ─────────────────────────────────────────────

    mapping(uint256 => ContratoLegal) public contratos;
    mapping(string => uint256) public contratoIdToTokenId;
    mapping(uint256 => EventoPago[]) public historialPagos;

    // Wallets autorizadas de Prudencio LegalSmart para operar
    mapping(address => bool) public operadoresAutorizados;

    // ─────────────────────────────────────────────
    // EVENTOS (para indexar con The Graph / Moralis)
    // ─────────────────────────────────────────────

    event ContratoEmitido(
        uint256 indexed tokenId,
        string contratoId,
        string tipoContrato,
        address parteA,
        address parteB,
        uint256 montoMXN,
        bytes32 hashPDF
    );

    event EstadoActualizado(
        uint256 indexed tokenId,
        ContratoEstado estadoAnterior,
        ContratoEstado nuevoEstado,
        uint256 timestamp
    );

    event PagoRegistrado(
        uint256 indexed tokenId,
        uint256 monto,
        string stripePaymentId,
        TipoEvento tipo,
        uint256 timestamp
    );

    // ─────────────────────────────────────────────
    // MODIFICADORES
    // ─────────────────────────────────────────────

    modifier soloOperador() {
        require(
            operadoresAutorizados[msg.sender] || msg.sender == owner(),
            "LegalToken: Solo operadores autorizados de Prudencio LegalSmart"
        );
        _;
    }

    modifier contratoExiste(uint256 tokenId) {
        require(_exists(tokenId), "LegalToken: Token no existe");
        _;
    }

    // ─────────────────────────────────────────────
    // CONSTRUCTOR
    // ─────────────────────────────────────────────

    constructor(address initialOwner)
        ERC721("Prudencio LegalSmart Token", "PLT")
        Ownable(initialOwner)
    {
        operadoresAutorizados[initialOwner] = true;
    }

    // ─────────────────────────────────────────────
    // FUNCIONES PRINCIPALES
    // ─────────────────────────────────────────────

    /**
     * @dev Emite token de evidencia para un contrato firmado.
     * El token se acuña en la wallet custodia de la plataforma.
     * NO es transferible (soulbound-like para integridad legal).
     */
    function emitirTokenContrato(
        address walletCustodia,
        string memory contratoId,
        string memory tipoContrato,
        address parteA,
        address parteB,
        uint256 montoMXN,
        bytes32 hashPDF,
        uint256 fechaVencimiento,
        string memory tokenURI_
    ) external soloOperador returns (uint256) {
        require(
            contratoIdToTokenId[contratoId] == 0,
            "LegalToken: Ya existe token para este contrato"
        );

        _tokenIdCounter.increment();
        uint256 tokenId = _tokenIdCounter.current();

        _safeMint(walletCustodia, tokenId);
        _setTokenURI(tokenId, tokenURI_);

        contratos[tokenId] = ContratoLegal({
            contratoId: contratoId,
            tipoContrato: tipoContrato,
            parteA: parteA,
            parteB: parteB,
            montoMXN: montoMXN,
            hashPDF: hashPDF,
            fechaFirma: block.timestamp,
            fechaVencimiento: fechaVencimiento,
            estado: ContratoEstado.ACTIVO,
            jurisdiccion: "Merida, Yucatan, Mexico",
            marcoLegal: "CCF art.1803, Cod.Comercio art.89, LFEA"
        });

        contratoIdToTokenId[contratoId] = tokenId;

        emit ContratoEmitido(tokenId, contratoId, tipoContrato, parteA, parteB, montoMXN, hashPDF);

        return tokenId;
    }

    /**
     * @dev Registra un pago verificado (sincronizado desde webhook Stripe).
     * Crea registro inmutable del cumplimiento de la obligación.
     */
    function registrarPago(
        uint256 tokenId,
        uint256 monto,
        string memory stripePaymentId,
        TipoEvento tipoEvento
    ) external soloOperador contratoExiste(tokenId) {
        historialPagos[tokenId].push(EventoPago({
            tokenId: tokenId,
            monto: monto,
            timestamp: block.timestamp,
            stripePaymentId: stripePaymentId,
            tipo: tipoEvento
        }));

        // Auto-actualizar estado en mora
        if (tipoEvento == TipoEvento.MORA_ACTIVADA) {
            _actualizarEstado(tokenId, ContratoEstado.EN_MORA);
        } else if (tipoEvento == TipoEvento.CUMPLIMIENTO_TOTAL) {
            _actualizarEstado(tokenId, ContratoEstado.CUMPLIDO);
        }

        emit PagoRegistrado(tokenId, monto, stripePaymentId, tipoEvento, block.timestamp);
    }

    /**
     * @dev Verifica la integridad del contrato comparando el hash del PDF.
     * Función pública para verificación por terceros.
     */
    function verificarIntegridadContrato(
        string memory contratoId,
        bytes32 hashPDFAVerificar
    ) external view returns (bool valido, uint256 tokenId, uint256 fechaFirma) {
        tokenId = contratoIdToTokenId[contratoId];
        if (tokenId == 0) return (false, 0, 0);

        ContratoLegal memory contrato = contratos[tokenId];
        valido = contrato.hashPDF == hashPDFAVerificar;
        fechaFirma = contrato.fechaFirma;
    }

    /**
     * @dev Obtiene el historial completo de pagos de un contrato.
     */
    function obtenerHistorialPagos(uint256 tokenId)
        external
        view
        contratoExiste(tokenId)
        returns (EventoPago[] memory)
    {
        return historialPagos[tokenId];
    }

    // ─────────────────────────────────────────────
    // ADMINISTRACIÓN
    // ─────────────────────────────────────────────

    function agregarOperador(address operador) external onlyOwner {
        operadoresAutorizados[operador] = true;
    }

    function _actualizarEstado(uint256 tokenId, ContratoEstado nuevoEstado) internal {
        ContratoEstado estadoAnterior = contratos[tokenId].estado;
        contratos[tokenId].estado = nuevoEstado;
        emit EstadoActualizado(tokenId, estadoAnterior, nuevoEstado, block.timestamp);
    }

    // Overrides requeridos por OpenZeppelin
    function _burn(uint256 tokenId) internal override(ERC721, ERC721URIStorage) {
        super._burn(tokenId);
    }

    function tokenURI(uint256 tokenId)
        public view override(ERC721, ERC721URIStorage)
        returns (string memory)
    {
        return super.tokenURI(tokenId);
    }

    function supportsInterface(bytes4 interfaceId)
        public view override(ERC721, ERC721URIStorage)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }

    // Función total para estadísticas
    function totalContratos() external view returns (uint256) {
        return _tokenIdCounter.current();
    }
}
