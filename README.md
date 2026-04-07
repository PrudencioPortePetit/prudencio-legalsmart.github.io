# Prudencio LegalSmart 🏛️⚖️

**Plataforma SaaS de contratos legales autoejecutables para México**  
Prudencio Abogados · Mérida, Yucatán  
Desarrollado 100% legal bajo: CCF art. 1803, Cód. Comercio art. 89, LFEA, NOM-151

---

## Stack tecnológico

| Capa | Tecnología |
|------|-----------|
| Frontend | Next.js 14, Tailwind CSS, Formik |
| Backend | Node.js, Express, Vercel Serverless |
| Base de datos | Supabase (PostgreSQL + realtime) |
| Blockchain | Polygon Mumbai (Thirdweb SDK) |
| Pagos | Stripe (webhooks + Identity KYC) |
| CRM | HubSpot API v3 |
| Firma | AutenticaFIRMA / Adobe Sign |
| PDF | Puppeteer + jsPDF |
| Email | SendGrid |
| IA | Claude API (Anthropic) |

## Estructura del repositorio

```
prudencio-legalsmart/
├── apps/
│   ├── web/          # Next.js frontend
│   └── api/          # Node.js backend
├── contracts/
│   └── solidity/     # Smart contracts ERC-721/ERC-20
└── docs/             # Documentación legal y técnica
```

## Instalación rápida (MVP 2 semanas)

```bash
git clone https://github.com/prudencio-abogados/prudencio-legalsmart
cd prudencio-legalsmart
cp .env.example .env.local    # Configurar variables
npm install
npm run dev
```

## Variables de entorno requeridas

```env
# Supabase
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=eyJ...

# Stripe
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# HubSpot
HUBSPOT_API_KEY=...

# Blockchain (Thirdweb)
THIRDWEB_SECRET_KEY=...
POLYGON_RPC_URL=https://rpc-mumbai.maticvigil.com

# IA
ANTHROPIC_API_KEY=sk-ant-...

# Firma electrónica
AUTENTICA_API_KEY=...

# Email
SENDGRID_API_KEY=SG....
```

## Hoja de ruta MVP

- **Semana 1**: Wizard arrendamiento + generación PDF + Stripe pagos básicos
- **Semana 2**: Firma electrónica + tokens Polygon + notificaciones email
- **Semana 3**: HubSpot CRM + chatbot IA + dashboard métricas
- **Semana 4**: Testing, QA legal, deploy producción

## Cumplimiento legal México

Este software opera bajo el principio de **equivalencia funcional** (art. 89 Cód. Comercio) y **neutralidad tecnológica** (LFEA). Los tokens digitales son evidencia documental de acuerdo, no instrumentos financieros regulados por CNBV/Banxico.

> **Aviso**: Esta plataforma es una herramienta de apoyo. Toda contratación de valor elevado requiere revisión por abogado colegiado. Prudencio Abogados S.C. no se hace responsable por uso indebido.
