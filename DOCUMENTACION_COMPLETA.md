# Prudencio LegalSmart · Documentación completa

## 1. Diagrama de flujo completo (Mermaid)

```mermaid
flowchart TD
    A[Usuario llega a prudenciolegalsmart.mx] --> B{¿Registrado?}
    B -- No --> C[Registro + KYC Stripe Identity]
    B -- Sí --> D[Dashboard]
    C --> C1[HubSpot: Crea lead 'Nuevo usuario']
    C1 --> D

    D --> E[Selecciona tipo de contrato]
    E --> F[Wizard 10-15 preguntas]
    F --> G[Claude API genera contrato personalizado]
    G --> H[Usuario revisa y edita]
    H --> I{¿Activa auto-ejecución?}

    I -- Sí --> J[Stripe: crea suscripción recurrente]
    I -- No --> K[Descarga PDF básico]

    J --> L[AutenticaFIRMA: envía para firma electrónica avanzada]
    L --> M{¿Ambas partes firman?}
    M -- No --> N[Recordatorio automático SendGrid]
    N --> M
    M -- Sí --> O[Contrato firmado - LFEA compliant]

    O --> P[Polygon: emite NFT token de evidencia]
    P --> Q[PDF final con QR verificación]
    Q --> R[Guarda en Google Drive]
    Q --> S[Envía por email a ambas partes]

    O --> T[HubSpot: Deal stage = 'Firmado']
    T --> U[Workflow: upsell revisión mensual $5k MXN]

    subgraph AUTO-EJECUCIÓN MENSUAL
        AA[Scheduler Vercel Cron - día de pago] --> BB{Stripe: ¿pago recibido?}
        BB -- Sí --> CC[Transfer: arrendador menos 10% fee]
        CC --> DD[Registro inmutable en Polygon]
        DD --> EE[Genera acta PDF]
        EE --> FF[HubSpot: actualiza LTV]
        BB -- No --> GG[Notifica mora a ambas partes]
        GG --> HH[Aplica cláusula penal]
        HH --> II[HubSpot: ticket soporte legal]
        II --> JJ[Noel Velázquez interviene]
    end
```

---

## 2. Configuración Bubble.io (No-code prompts)

### Prompt para replicar en Bubble.io:

```
Crea una app Bubble.io para "Prudencio LegalSmart" con:

PÁGINAS:
1. Landing: hero "Contratos legales en 5 min · Mérida, Yucatán"
   - CTA primario: "Crear contrato gratis"
   - Testimonios de abogados y pymes locales
   
2. Register/Login con Google OAuth
3. Dashboard con métricas (contratos activos, pagos, tokens)
4. Wizard de contrato:
   - Repeating group de preguntas dinámicas
   - Progress bar Step indicator
   - Llamada API plugin a Claude claude-opus-4-5
5. Vista de contrato generado (texto editable)
6. Página de firma (embed AutenticaFIRMA)
7. Página de pagos (embed Stripe Elements)
8. CRM: tabla de leads con filtros

WORKFLOWS BUBBLE:
- "Cuando usuario crea cuenta" → API call HubSpot crear contacto
- "Cuando contrato se genera" → API call HubSpot crear deal
- "Cuando Stripe webhook recibe pago" → actualizar estado contrato
- Scheduled workflow diario: revisar contratos con pago vencido

PLUGINS A INSTALAR:
- API Connector (para Claude, HubSpot, Polygon)
- Stripe.js
- PDF Conjurer (para generar PDFs)
- Bubble File Uploader + Google Drive
- SendGrid
- QR Code Generator

DATA TYPES:
- Usuario: email, nombre, RFC, stripe_customer_id, hubspot_contact_id
- Contrato: tipo, estado, monto_mxn, fecha_inicio, fecha_fin, pdf_url, token_id
- Pago: contrato, monto, fecha, stripe_payment_id, estado
- Token: contrato, token_id, tx_hash, network, metadata_url
```

---

## 3. Plan de marketing · Pymes Yucatán 2026

### Segmentos objetivo

**Inmobiliario (prioridad 1)**
- Desarrolladores en zonas: Norte (Altabrisa, Montebello, Temozón), Centro, Cholul
- Agencias inmobiliarias con >10 propiedades en renta
- Propietarios particulares con 2-5 inmuebles
- Estimado de mercado Mérida: ~15,000 contratos de arrendamiento anuales

**Agroindustria (prioridad 2)**
- Contratos de prestación de servicios: campo henequenero, citrícola, apicultura
- Asociaciones de productores: CANAINPA, CANAIVE Yucatán
- Contratos de arrendamiento de tierras ejidales (con adaptación legal específica)

**PyMEs generales**
- Restaurantes (arrendamiento de locales · Paseo Montejo, Av. Itzáes)
- Franquicias locales (contratos de servicios mercantiles)
- Despachos contables y consultoras

### Estrategia de adquisición

**Canal 1: LinkedIn local (orgánico)**
- Contenido semanal de Noel Velázquez: "¿Sabías que en México la firma electrónica avanzada tiene la misma validez que la autógrafa? (LFEA art. 7)"
- Videos cortos: demostración del wizard en 3 minutos
- Casos de éxito (con permiso): "Arrendador de Mérida cobró renta automáticamente sin llamar al inquilino"

**Canal 2: Google Ads (búsqueda local)**
- Keywords: "contrato arrendamiento Mérida", "abogado contratos Yucatán", "contrato compraventa Mérida"
- Budget: $8,000 MXN/mes · estimado 40-60 leads/mes
- Landing page dedicada: prudenciolegalsmart.mx/arrendamiento-merida

**Canal 3: WhatsApp Business + grupos inmobiliarios**
- Asociaciones: AMPI Yucatán, Colegio de Ingenieros
- Mensaje: "Genera tu contrato de arrendamiento en 5 minutos, con firma electrónica válida en México, desde $0. Prueba gratis hoy."

**Canal 4: Alianzas estratégicas**
- Notarías de Mérida (fuente de referidos post-firma)
- Contadores IMCP Yucatán (clientes con necesidad de contratos de servicios)
- Asociación de Desarrolladores Inmobiliarios Yucatán (ADICY)

**Canal 5: Contenido SEO**
- Blog: prudenciolegalsmart.mx/blog
  - "¿Qué dice el Código Civil de Yucatán sobre el arrendamiento?"
  - "Firma electrónica en México 2026: todo lo que debes saber"
  - "Smart contracts legales: ¿son válidos en México?"
- Tiempo para posicionamiento: 3-6 meses

### Modelo de precios y proyección

| Tier | Precio | Incluye | Meta usuarios año 1 |
|------|--------|---------|---------------------|
| Freemium | $0 | 1 contrato, PDF sin QR | 500 |
| Pro | $99 USD/mes | Contratos ilimitados + auto-ejecución + tokens | 50 |
| Enterprise | $299 USD/mes + 10% | White-label + soporte legal | 10 |

**Proyección conservadora año 1:**
- 50 Pro × $99 × 12 = $59,400 USD
- 10 Enterprise × $299 × 12 = $35,880 USD
- Fees de transacciones (10% de $500k MXN procesados) = ~$2,500 USD
- **Total: ~$97,780 USD** (~$1.85M MXN)

### Mensaje clave para pymes Yucatán

> "Contrato legal, firmado y ejecutado automáticamente.  
> 5 minutos. Sin juzgados. 100% válido en México.  
> Diseñado por Prudencio Abogados, Mérida, Yucatán."

---

## 4. Marco legal completo · Compliance México 2026

### Fundamentos de validez

| Figura | Fundamento legal | Aplicación en plataforma |
|--------|-----------------|------------------------|
| Consentimiento electrónico | Art. 1803 CCF | Aceptación de términos + firma digital |
| Firma electrónica avanzada | LFEA art. 7, 17 | AutenticaFIRMA integrado |
| Equivalencia funcional | Art. 89 Cód. Comercio | Contratos digitales = contratos en papel |
| Neutralidad tecnológica | LFEA arts. 4-5 | Blockchain como soporte válido |
| Integridad del documento | NOM-151-SCFI-2016 | Hash SHA-256 + timestamp certificado |
| Protección de datos | LPDPPP | Consentimiento explícito + aviso de privacidad |
| Contrato de arrendamiento | Arts. 2398-2496 CC Yucatán | Plantillas específicas estado |
| Compraventa | Arts. 2248-2326 CCF | Con opción escritura notarial |
| Servicios mercantiles | Arts. 75, 78 Cód. Comercio | B2B, facturación electrónica |

### Sobre los tokens blockchain

Los tokens emitidos en Polygon:
- **NO** son criptoactivos financieros (fuera del perímetro regulatorio Banxico circular 4/2019)
- **NO** son valores (no requieren registro CNBV conforme LGOAAC)
- **SÍ** son registros digitales de evidencia documental
- **SÍ** son válidos como medio probatorio (art. 210-A CFPC, código adjetivo)
- Equivalen a un "sello de tiempo" digital con valor probatorio

### Recomendaciones de uso

1. **Montos < $500,000 MXN**: La plataforma es suficiente con firma electrónica avanzada
2. **Montos ≥ $500,000 MXN**: Requiere protocolización ante notario (Ley del Notariado Yucatán)
3. **Inmuebles**: Siempre inscribir en RPP Yucatán para oponibilidad frente a terceros
4. **Tierras ejidales**: Consultar con RAN; contratos ejidales tienen régimen especial
5. **Clientes extranjeros**: Verificar FIEL/e.firma vigente o usar firma manuscrita digitalizada

---

## 5. Variables de entorno · .env.example

```env
# App
NODE_ENV=development
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_APP_NAME=Prudencio LegalSmart

# Supabase
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIs...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIs...

# Stripe
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# HubSpot
HUBSPOT_API_KEY=pat-na1-...
HUBSPOT_PORTAL_ID=12345678

# Anthropic (generación de contratos)
ANTHROPIC_API_KEY=sk-ant-api03-...

# Thirdweb (Polygon)
THIRDWEB_SECRET_KEY=...
NEXT_PUBLIC_THIRDWEB_CLIENT_ID=...
BLOCKCHAIN_PRIVATE_KEY=0x...
PLATFORM_WALLET_ADDRESS=0x...
LEGAL_NFT_CONTRACT_ADDRESS=0x...
POLYGON_RPC_URL=https://rpc-mumbai.maticvigil.com

# AutenticaFIRMA
AUTENTICA_API_KEY=...
AUTENTICA_API_URL=https://api.autentica.mx

# SendGrid
SENDGRID_API_KEY=SG....
SENDGRID_FROM_EMAIL=contratos@prudencioabogados.mx

# Google Drive
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback

# Seguridad
JWT_SECRET=super-secret-key-change-in-production
ENCRYPTION_KEY=32-char-encryption-key
```
