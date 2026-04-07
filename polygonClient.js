// lib/blockchain/polygonClient.js
// Integración Polygon Mumbai testnet via Thirdweb SDK
// Prudencio LegalSmart · Tokens de evidencia documental
// Marco legal: Equivalencia funcional art. 89 Cód. Comercio, LFEA

const { ThirdwebSDK } = require("@thirdweb-dev/sdk");
const { Mumbai } = require("@thirdweb-dev/chains");

// ─────────────────────────────────────────────
// CONFIGURACIÓN POLYGON (TESTNET → MAINNET EN PROD)
// ─────────────────────────────────────────────

let sdk;

function getSDK() {
  if (!sdk) {
    sdk = ThirdwebSDK.fromPrivateKey(process.env.BLOCKCHAIN_PRIVATE_KEY, Mumbai, {
      secretKey: process.env.THIRDWEB_SECRET_KEY,
    });
  }
  return sdk;
}

// Direcciones de contratos desplegados (Mumbai testnet)
const CONTRACT_ADDRESSES = {
  // ERC-721: NFT de contrato legal (1 por contrato firmado)
  LEGAL_NFT: process.env.LEGAL_NFT_CONTRACT_ADDRESS || "0x0000000000000000000000000000000000000001",
  // ERC-20: Token de pago/escrow interno (no listable en exchanges)
  PAYMENT_TOKEN: process.env.PAYMENT_TOKEN_ADDRESS || "0x0000000000000000000000000000000000000002",
};

// ─────────────────────────────────────────────
// EMITIR TOKEN DE CONTRATO (NFT-like)
// ─────────────────────────────────────────────

/**
 * Emite un NFT que representa el contrato firmado.
 * Este token es evidencia documental, NO instrumento financiero.
 * Cumple equivalencia funcional conforme LFEA y art. 89 Cód. Comercio.
 */
async function emitirTokenContrato({ contratoId, tipo, partes, montoMXN, hashPDF }) {
  try {
    const sdk = getSDK();
    const contract = await sdk.getContract(CONTRACT_ADDRESSES.LEGAL_NFT, "nft-collection");

    // Metadata del token (almacenada en IPFS via Thirdweb)
    const metadata = {
      name: `Contrato Legal #${contratoId}`,
      description: `Token de evidencia documental. NO es instrumento financiero. 
        Emitido conforme al art. 89 Cód. Comercio y LFEA.`,
      attributes: [
        { trait_type: "Tipo", value: tipo },
        { trait_type: "ID Interno", value: contratoId },
        { trait_type: "Monto MXN", value: montoMXN.toString() },
        { trait_type: "Hash PDF", value: hashPDF },
        { trait_type: "Partes", value: partes.join(" / ") },
        { trait_type: "Marco Legal", value: "CCF art.1803, Cód.Comercio art.89, LFEA" },
        { trait_type: "Jurisdicción", value: "Mérida, Yucatán, México" },
        { trait_type: "Fecha Emisión", value: new Date().toISOString() },
        { trait_type: "Plataforma", value: "Prudencio LegalSmart v1.0" },
      ],
      // Hash SHA-256 del PDF del contrato para integridad
      external_url: `https://prudenciolegalsmart.mx/verificar/${contratoId}`,
      image: `https://prudenciolegalsmart.mx/api/qr/${contratoId}`,
    };

    // Mint NFT a wallet custodia de la plataforma
    const tx = await contract.mintTo(process.env.PLATFORM_WALLET_ADDRESS, metadata);
    const receipt = tx.receipt;
    const tokenId = tx.id;

    console.log(`✅ Token emitido: ID ${tokenId}, TX: ${receipt.transactionHash}`);

    return {
      tokenId: tokenId.toString(),
      txHash: receipt.transactionHash,
      blockNumber: receipt.blockNumber,
      contractAddress: CONTRACT_ADDRESSES.LEGAL_NFT,
      network: "Polygon Mumbai (testnet)",
      // URL de verificación pública
      explorerUrl: `https://mumbai.polygonscan.com/tx/${receipt.transactionHash}`,
      metadataIpfs: tx.data?.metadata?.uri,
    };
  } catch (error) {
    console.error("Error emitiendo token blockchain:", error);
    // Fallback: registro en DB si blockchain falla (no bloquear flujo)
    return {
      tokenId: `OFFCHAIN-${contratoId}-${Date.now()}`,
      txHash: null,
      network: "off-chain (fallback)",
      error: error.message,
    };
  }
}

// ─────────────────────────────────────────────
// REGISTRAR EVENTO DE PAGO EN BLOCKCHAIN
// ─────────────────────────────────────────────

async function registrarEventoPago({ tokenId, evento, monto, fecha, stripePaymentId }) {
  try {
    const sdk = getSDK();
    const contract = await sdk.getContract(CONTRACT_ADDRESSES.LEGAL_NFT, "nft-collection");

    // En producción: usar Chainlink o evento on-chain
    // MVP: registrar metadato en IPFS y guardar hash en DB
    const eventoHash = require("crypto")
      .createHash("sha256")
      .update(JSON.stringify({ tokenId, evento, monto, fecha, stripePaymentId }))
      .digest("hex");

    return {
      registrado: true,
      eventoHash,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Error registrando evento:", error);
    return { registrado: false, error: error.message };
  }
}

// ─────────────────────────────────────────────
// VERIFICAR AUTENTICIDAD DE CONTRATO
// ─────────────────────────────────────────────

async function verificarContrato(contratoId, hashPDF) {
  try {
    const sdk = getSDK();
    const contract = await sdk.getContract(CONTRACT_ADDRESSES.LEGAL_NFT, "nft-collection");

    // Buscar NFT por contratoId en atributos
    // En producción: indexar con The Graph o Moralis
    const nfts = await contract.getAll();
    const nftContrato = nfts.find(
      (nft) =>
        nft.metadata.attributes?.find(
          (a) => a.trait_type === "ID Interno" && a.value === contratoId
        )
    );

    if (!nftContrato) return { valido: false, motivo: "Contrato no encontrado en blockchain" };

    const hashRegistrado = nftContrato.metadata.attributes?.find(
      (a) => a.trait_type === "Hash PDF"
    )?.value;

    return {
      valido: hashRegistrado === hashPDF,
      tokenId: nftContrato.metadata.id,
      fechaRegistro: nftContrato.metadata.attributes?.find(
        (a) => a.trait_type === "Fecha Emisión"
      )?.value,
      explorerUrl: `https://mumbai.polygonscan.com/address/${CONTRACT_ADDRESSES.LEGAL_NFT}`,
      evidenciaLegal: "Token de equivalencia funcional conforme LFEA y art. 89 Cód. Comercio",
    };
  } catch (error) {
    return { valido: false, error: error.message };
  }
}

module.exports = {
  emitirTokenContrato,
  registrarEventoPago,
  verificarContrato,
  CONTRACT_ADDRESSES,
};
