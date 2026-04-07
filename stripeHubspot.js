// lib/stripe/stripeService.js
// Pagos recurrentes + KYC + auto-ejecución de contratos
// Prudencio LegalSmart

const Stripe = require("stripe");
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// ─────────────────────────────────────────────
// CREAR SUSCRIPCIÓN DE ARRENDAMIENTO
// ─────────────────────────────────────────────

async function crearSuscripcionArrendamiento({
  arrendatarioEmail,
  arrendatarioNombre,
  montoMXN,
  diaCobranza, // 1-28
  contratoId,
  arrendadorStripeAccountId,
}) {
  // 1. Crear o recuperar customer
  let customer = await buscarOCrearCustomer(arrendatarioEmail, arrendatarioNombre);

  // 2. Crear producto del contrato
  const producto = await stripe.products.create({
    name: `Renta · Contrato ${contratoId}`,
    metadata: { contrato_id: contratoId, plataforma: "prudencio-legalsmart" },
  });

  // 3. Crear precio recurrente mensual
  const precio = await stripe.prices.create({
    product: producto.id,
    unit_amount: montoMXN * 100, // Stripe en centavos
    currency: "mxn",
    recurring: {
      interval: "month",
      interval_count: 1,
    },
    metadata: { contrato_id: contratoId, dia_cobranza: diaCobranza.toString() },
  });

  // 4. Crear suscripción
  const suscripcion = await stripe.subscriptions.create({
    customer: customer.id,
    items: [{ price: precio.id }],
    billing_cycle_anchor: calcularAnchorDate(diaCobranza),
    payment_behavior: "default_incomplete",
    payment_settings: { save_default_payment_method: "on_subscription" },
    expand: ["latest_invoice.payment_intent"],
    metadata: {
      contrato_id: contratoId,
      arrendador_stripe_account: arrendadorStripeAccountId,
      fee_porcentaje: "10",
    },
    application_fee_percent: 10, // 10% para Prudencio Abogados
    transfer_data: {
      destination: arrendadorStripeAccountId,
    },
  });

  return {
    suscripcionId: suscripcion.id,
    clientSecret: suscripcion.latest_invoice.payment_intent.client_secret,
    estado: suscripcion.status,
    proximoPago: new Date(suscripcion.current_period_end * 1000).toISOString(),
  };
}

// ─────────────────────────────────────────────
// WEBHOOK HANDLER (VERCEL SERVERLESS)
// ─────────────────────────────────────────────

async function manejarWebhookStripe(req, res, { db, hubspot, blockchain }) {
  const sig = req.headers["stripe-signature"];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  switch (event.type) {
    // ✅ PAGO EXITOSO → AUTO-EJECUCIÓN
    case "invoice.payment_succeeded": {
      const invoice = event.data.object;
      const contratoId = invoice.metadata?.contrato_id || invoice.subscription_details?.metadata?.contrato_id;

      if (contratoId) {
        // 1. Actualizar estado en DB
        await db.from("pagos_programados").update({
          estado: "pagado",
          stripe_invoice_id: invoice.id,
          pagado_en: new Date().toISOString(),
          monto_pagado: invoice.amount_paid / 100,
        }).eq("contrato_id", contratoId).eq("estado", "pendiente");

        // 2. Registrar en blockchain
        await blockchain.registrarEventoPago({
          tokenId: (await db.from("contratos").select("token_id").eq("id", contratoId).single()).data?.token_id,
          evento: "pago_recibido",
          monto: invoice.amount_paid / 100,
          fecha: new Date().toISOString(),
          stripePaymentId: invoice.payment_intent,
        });

        // 3. Notificar a HubSpot
        await hubspot.actualizarDeal(contratoId, {
          dealstage: "pago_recibido",
          amount: invoice.amount_paid / 100,
        });

        console.log(`✅ Auto-ejecución exitosa: Contrato ${contratoId}`);
      }
      break;
    }

    // ⚠️ PAGO FALLIDO → NOTIFICAR MORA
    case "invoice.payment_failed": {
      const invoice = event.data.object;
      const contratoId = invoice.metadata?.contrato_id;

      if (contratoId) {
        await db.from("contratos").update({ estado_pago: "en_mora" }).eq("id", contratoId);

        // Notificar ambas partes
        await enviarNotificacionMora(invoice, contratoId, db);
      }
      break;
    }

    // 🆕 NUEVO CLIENTE → LEAD EN HUBSPOT
    case "customer.created": {
      const customer = event.data.object;
      await hubspot.crearLead({
        email: customer.email,
        nombre: customer.name,
        fuente: "Prudencio LegalSmart - Stripe",
        dealStage: "nuevo_usuario",
      });
      break;
    }
  }

  res.json({ recibido: true });
}

// ─────────────────────────────────────────────
// KYC CON STRIPE IDENTITY
// ─────────────────────────────────────────────

async function iniciarKYC(customerId, redirectUrl) {
  const session = await stripe.identity.verificationSessions.create({
    type: "document",
    metadata: { customer_id: customerId, plataforma: "prudencio-legalsmart" },
    options: {
      document: {
        allowed_types: ["id_card", "passport", "driving_license"],
        require_id_number: true,
        require_live_capture: true,
        require_matching_selfie: true,
      },
    },
    return_url: redirectUrl,
  });

  return { sessionId: session.id, clientSecret: session.client_secret, url: session.url };
}

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

async function buscarOCrearCustomer(email, nombre) {
  const existentes = await stripe.customers.list({ email, limit: 1 });
  if (existentes.data.length > 0) return existentes.data[0];

  return stripe.customers.create({ email, name: nombre, metadata: { plataforma: "prudencio-legalsmart" } });
}

function calcularAnchorDate(dia) {
  const ahora = new Date();
  const proximo = new Date(ahora.getFullYear(), ahora.getMonth() + 1, dia);
  return Math.floor(proximo.getTime() / 1000);
}

async function enviarNotificacionMora(invoice, contratoId, db) {
  // Implementar con SendGrid
  console.log(`⚠️ MORA notificada: Contrato ${contratoId}, Invoice ${invoice.id}`);
}

module.exports = {
  crearSuscripcionArrendamiento,
  manejarWebhookStripe,
  iniciarKYC,
};

// ─────────────────────────────────────────────
// lib/hubspot/hubspotService.js
// ─────────────────────────────────────────────

// HubSpot CRM: Leads automáticos desde contratos generados

const axios = require("axios");

const HUBSPOT_BASE = "https://api.hubapi.com";
const headers = () => ({
  Authorization: `Bearer ${process.env.HUBSPOT_API_KEY}`,
  "Content-Type": "application/json",
});

const DEAL_STAGES = {
  nuevo_usuario: "appointmentscheduled",
  contrato_generado: "qualifiedtobuy",
  firmado: "presentationscheduled",
  pago_recibido: "closedwon",
  en_mora: "closedlost",
};

async function crearLead({ email, nombre, fuente, dealStage, montoMXN, tipoContrato }) {
  // 1. Crear/actualizar contacto
  const contactRes = await axios.post(
    `${HUBSPOT_BASE}/crm/v3/objects/contacts`,
    {
      properties: {
        email,
        firstname: nombre.split(" ")[0],
        lastname: nombre.split(" ").slice(1).join(" "),
        hs_lead_status: "NEW",
        lead_source: fuente || "Prudencio LegalSmart",
        ciudad: "Mérida, Yucatán",
      },
    },
    { headers: headers() }
  );

  // 2. Crear deal asociado
  if (dealStage && montoMXN) {
    await axios.post(
      `${HUBSPOT_BASE}/crm/v3/objects/deals`,
      {
        properties: {
          dealname: `${tipoContrato} - ${nombre}`,
          dealstage: DEAL_STAGES[dealStage] || DEAL_STAGES.nuevo_usuario,
          amount: montoMXN,
          pipeline: "default",
          closedate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          tipo_contrato: tipoContrato,
          plataforma: "Prudencio LegalSmart",
        },
        associations: [
          {
            to: { id: contactRes.data.id },
            types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: 3 }],
          },
        ],
      },
      { headers: headers() }
    );
  }

  return contactRes.data;
}

async function actualizarDeal(contratoId, updates) {
  // Buscar deal por contrato_id y actualizar
  const searchRes = await axios.post(
    `${HUBSPOT_BASE}/crm/v3/objects/deals/search`,
    {
      filterGroups: [
        {
          filters: [
            {
              propertyName: "contrato_id_interno",
              operator: "EQ",
              value: contratoId,
            },
          ],
        },
      ],
    },
    { headers: headers() }
  );

  if (searchRes.data.results.length > 0) {
    const dealId = searchRes.data.results[0].id;
    await axios.patch(
      `${HUBSPOT_BASE}/crm/v3/objects/deals/${dealId}`,
      { properties: { dealstage: DEAL_STAGES[updates.dealstage] || updates.dealstage, amount: updates.amount } },
      { headers: headers() }
    );
  }
}

module.exports = { crearLead, actualizarDeal, DEAL_STAGES };
