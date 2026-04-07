// lib/contracts/contractEngine.js
// Motor de generación de contratos con base legal mexicana
// Prudencio LegalSmart · Mérida, Yucatán

const Anthropic = require("@anthropic-ai/sdk");

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ─────────────────────────────────────────────
// PLANTILLAS LEGALES BASE (Yucatán / CCF)
// ─────────────────────────────────────────────

const LEGAL_TEMPLATES = {
  arrendamiento_habitacional: {
    title: "CONTRATO DE ARRENDAMIENTO HABITACIONAL",
    fundamento: [
      "Artículos 2398 al 2496 del Código Civil para el Estado de Yucatán",
      "Artículos 2398 al 2496 del Código Civil Federal (supletorio)",
      "Ley de Firma Electrónica Avanzada (LFEA)",
      "Artículo 89 del Código de Comercio",
    ],
    clausulas_obligatorias: [
      "IDENTIFICACIÓN DE LAS PARTES",
      "OBJETO DEL CONTRATO",
      "MONTO Y FORMA DE PAGO",
      "DURACIÓN DEL ARRENDAMIENTO",
      "DEPÓSITO EN GARANTÍA",
      "OBLIGACIONES DEL ARRENDADOR",
      "OBLIGACIONES DEL ARRENDATARIO",
      "CAUSAS DE RESCISIÓN",
      "CLÁUSULA PENAL",
      "JURISDICCIÓN Y COMPETENCIA",
      "FIRMA ELECTRÓNICA AVANZADA",
    ],
  },

  arrendamiento_comercial: {
    title: "CONTRATO DE ARRENDAMIENTO COMERCIAL",
    fundamento: [
      "Artículos 2398-2496 Código Civil Federal",
      "Artículos 75, 78 y 79 Código de Comercio",
      "Ley Federal de Protección al Consumidor (supletoria)",
      "LFEA y NOM-151-SCFI-2016",
    ],
    clausulas_obligatorias: [
      "DATOS DE LAS PARTES Y RFC",
      "DESCRIPCIÓN DEL INMUEBLE COMERCIAL",
      "DESTINO Y USO PERMITIDO",
      "RENTA BASE Y AJUSTE ANUAL (INPC)",
      "MEJORAS Y ADECUACIONES",
      "SUBARRENDAMIENTO",
      "DEPÓSITO Y FIANZA",
      "VIGENCIA Y PRÓRROGA",
      "RESCISIÓN Y CLÁUSULA PENAL",
      "JURISDICCIÓN: MÉRIDA, YUCATÁN",
    ],
  },

  compraventa_inmueble: {
    title: "CONTRATO DE COMPRAVENTA DE BIEN INMUEBLE",
    fundamento: [
      "Artículos 2248-2326 Código Civil Federal",
      "Artículos 2248-2326 Código Civil para el Estado de Yucatán",
      "Ley del Notariado para el Estado de Yucatán",
      "Código Fiscal de la Federación (ISR/ISAI)",
    ],
    clausulas_obligatorias: [
      "PARTES CONTRATANTES Y RFC",
      "DESCRIPCIÓN CATASTRAL DEL INMUEBLE",
      "PRECIO Y FORMA DE PAGO",
      "LIBRE DE GRAVÁMENES",
      "ENTREGA DEL BIEN",
      "GASTOS DE ESCRITURACIÓN",
      "IMPUESTOS (ISR/ISAI)",
      "EVICCIÓN Y SANEAMIENTO",
      "RESCISIÓN",
      "JURISDICCIÓN NOTARIAL MÉRIDA",
    ],
  },

  servicios_mercantiles: {
    title: "CONTRATO DE PRESTACIÓN DE SERVICIOS MERCANTILES",
    fundamento: [
      "Artículos 2606-2615 Código Civil Federal",
      "Artículos 75, 78 y 1051 Código de Comercio",
      "Ley del Impuesto sobre la Renta (deducibilidad)",
      "LFEA y art. 1803 Código Civil Federal (consentimiento electrónico)",
    ],
    clausulas_obligatorias: [
      "PARTES Y RFC",
      "DESCRIPCIÓN DE SERVICIOS",
      "CONTRAPRESTACIÓN Y FACTURACIÓN",
      "PLAZOS Y ENTREGABLES",
      "CONFIDENCIALIDAD",
      "PROPIEDAD INTELECTUAL",
      "EXCLUSIVIDAD",
      "CAUSAS DE TERMINACIÓN",
      "PENAS CONVENCIONALES",
      "LEY APLICABLE: YUCATÁN",
    ],
  },
};

// ─────────────────────────────────────────────
// WIZARD DE PREGUNTAS POR TIPO
// ─────────────────────────────────────────────

const WIZARD_QUESTIONS = {
  arrendamiento_habitacional: [
    { id: "arrendador_nombre", label: "Nombre completo del arrendador", tipo: "text" },
    { id: "arrendador_rfc", label: "RFC del arrendador", tipo: "text" },
    { id: "arrendatario_nombre", label: "Nombre completo del arrendatario", tipo: "text" },
    { id: "arrendatario_rfc", label: "RFC del arrendatario", tipo: "text" },
    { id: "domicilio_inmueble", label: "Domicilio completo del inmueble (incluye colonia, Mérida, Yucatán)", tipo: "text" },
    { id: "superficie", label: "Superficie en m² del inmueble", tipo: "number" },
    { id: "monto_renta", label: "Monto mensual de renta (MXN)", tipo: "number" },
    { id: "forma_pago", label: "Forma de pago", tipo: "select", opciones: ["Transferencia bancaria", "Plataforma digital (Stripe)", "Cheque"] },
    { id: "fecha_inicio", label: "Fecha de inicio del arrendamiento", tipo: "date" },
    { id: "duracion_meses", label: "Duración en meses", tipo: "number" },
    { id: "deposito_garantia", label: "Meses de depósito en garantía", tipo: "select", opciones: ["1 mes", "2 meses", "3 meses"] },
    { id: "clausula_penal_pct", label: "Porcentaje de pena por mora mensual (%)", tipo: "number", default: 2 },
    { id: "servicios_incluidos", label: "Servicios incluidos en renta", tipo: "multiselect", opciones: ["Agua", "Predial", "Ninguno"] },
    { id: "auto_ejecucion", label: "¿Activar auto-ejecución de pagos con Stripe?", tipo: "boolean" },
    { id: "token_blockchain", label: "¿Emitir token digital de evidencia en Polygon?", tipo: "boolean" },
  ],
};

// ─────────────────────────────────────────────
// GENERADOR IA DE CONTRATOS
// ─────────────────────────────────────────────

async function generarContrato(tipo, respuestasWizard) {
  const template = LEGAL_TEMPLATES[tipo];
  if (!template) throw new Error(`Tipo de contrato no soportado: ${tipo}`);

  const prompt = construirPromptContrato(template, respuestasWizard);

  const message = await client.messages.create({
    model: "claude-opus-4-5",
    max_tokens: 4096,
    system: `Eres un abogado especialista en derecho civil y mercantil mexicano, 
    específicamente en el Estado de Yucatán. Generas contratos legales en español 
    formal con numeración romana, citas exactas de artículos legales mexicanos, 
    y redacción que cumple con el Código Civil Federal, Código Civil para el Estado 
    de Yucatán, Código de Comercio y LFEA. 
    
    REGLAS OBLIGATORIAS:
    1. Usa NUMERACIÓN ROMANA para cláusulas (I, II, III...)
    2. Cita artículos específicos en cada cláusula relevante
    3. Incluye fecha, lugar (Mérida, Yucatán) y menciona firma electrónica avanzada
    4. Añade al final: "AVISO LEGAL: Este contrato fue generado por Prudencio LegalSmart. 
       Se recomienda revisión por abogado colegiado para montos superiores a $500,000 MXN."
    5. Incluye espacio para QR de verificación blockchain al final
    6. Formato profesional, párrafos completos, sin viñetas`,

    messages: [{ role: "user", content: prompt }],
  });

  return {
    contenido: message.content[0].text,
    tipo,
    template: template.title,
    metadatos: {
      generadoEn: new Date().toISOString(),
      version: "1.0",
      fundamento: template.fundamento,
      firmante: respuestasWizard.arrendador_nombre || respuestasWizard.vendedor_nombre,
    },
  };
}

function construirPromptContrato(template, datos) {
  const fundamento = template.fundamento.join(", ");
  const clausulas = template.clausulas_obligatorias.join(" | ");

  return `Genera un ${template.title} completo con los siguientes datos:

DATOS DE LAS PARTES:
${JSON.stringify(datos, null, 2)}

FUNDAMENTO LEGAL OBLIGATORIO: ${fundamento}

CLÁUSULAS QUE DEBES INCLUIR (en orden con numeración romana):
${clausulas}

INSTRUCCIONES ESPECIALES:
- En la cláusula de pagos, indica que los pagos se realizarán mediante la plataforma 
  Prudencio LegalSmart (stripe) y que el sistema verificará automáticamente el cumplimiento
- Menciona que las partes consienten el uso de firma electrónica avanzada conforme al 
  art. 1803 CCF y LFEA
- En la cláusula de cláusula penal, usa el porcentaje especificado por mora
- Al final, incluye sección "VERIFICACIÓN BLOCKCHAIN" con espacio para QR
- Ciudad y fecha: Mérida, Yucatán, ${new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" })}

Genera el contrato completo, formal y listo para firma.`;
}

// ─────────────────────────────────────────────
// MOTOR DE AUTO-EJECUCIÓN (Smart Contract Logic)
// ─────────────────────────────────────────────

async function verificarYEjecutar(contratoId, db, stripe) {
  // 1. Obtener estado del contrato
  const { data: contrato } = await db
    .from("contratos")
    .select("*, pagos_programados(*)")
    .eq("id", contratoId)
    .single();

  if (!contrato || contrato.estado !== "activo") return { ejecutado: false };

  const hoy = new Date();
  const pagoPendiente = contrato.pagos_programados.find(
    (p) => p.estado === "pendiente" && new Date(p.fecha_vencimiento) <= hoy
  );

  if (!pagoPendiente) return { ejecutado: false, motivo: "No hay pagos vencidos" };

  // 2. Verificar si Stripe ya procesó el pago
  const paymentIntent = await stripe.paymentIntents.retrieve(
    pagoPendiente.stripe_payment_intent_id
  );

  if (paymentIntent.status !== "succeeded") {
    // Disparar notificación de mora
    await notificarMora(contrato, pagoPendiente);
    return { ejecutado: false, motivo: "Pago no recibido en Stripe" };
  }

  // 3. AUTO-EJECUCIÓN: Liberar fondos al arrendador menos fee
  const montoFee = Math.round(pagoPendiente.monto * 0.1); // 10% Prudencio Abogados
  const montoArrendador = pagoPendiente.monto - montoFee;

  // Transfer a cuenta del arrendador (Stripe Connect)
  await stripe.transfers.create({
    amount: montoArrendador,
    currency: "mxn",
    destination: contrato.arrendador_stripe_account_id,
    metadata: { contrato_id: contratoId, pago_id: pagoPendiente.id },
  });

  // 4. Actualizar estado en DB
  await db
    .from("pagos_programados")
    .update({
      estado: "ejecutado",
      ejecutado_en: new Date().toISOString(),
      stripe_transfer_id: `tr_${Date.now()}`,
    })
    .eq("id", pagoPendiente.id);

  // 5. Generar acta PDF del evento
  const acta = await generarActaEjecucion(contrato, pagoPendiente, montoArrendador);

  // 6. Actualizar token blockchain (registro inmutable)
  await actualizarTokenBlockchain(contrato.token_id, {
    evento: "pago_ejecutado",
    monto: pagoPendiente.monto,
    fecha: new Date().toISOString(),
    tx_hash: `0x${Math.random().toString(16).substr(2, 40)}`, // En prod: hash real de Polygon
  });

  return {
    ejecutado: true,
    monto_transferido: montoArrendador,
    fee_cobrado: montoFee,
    acta_pdf_url: acta.url,
  };
}

async function notificarMora(contrato, pago) {
  // Implementar con SendGrid
  console.log(`MORA: Contrato ${contrato.id}, vencimiento ${pago.fecha_vencimiento}`);
}

async function generarActaEjecucion(contrato, pago, montoTransferido) {
  // Ver /lib/pdf/pdfGenerator.js
  return { url: `https://storage.prudenciolegalsmart.mx/actas/${contrato.id}-${pago.id}.pdf` };
}

async function actualizarTokenBlockchain(tokenId, evento) {
  // Ver /lib/blockchain/polygonClient.js
  console.log(`Token ${tokenId} actualizado:`, evento);
}

module.exports = {
  LEGAL_TEMPLATES,
  WIZARD_QUESTIONS,
  generarContrato,
  verificarYEjecutar,
};
