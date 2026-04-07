// components/wizard/ContractWizard.jsx
// Wizard de 10-15 preguntas para generar contratos legales
// Prudencio LegalSmart · Next.js + Formik + Tailwind

"use client";

import { useState } from "react";
import { Formik, Form, Field, ErrorMessage } from "formik";
import * as Yup from "yup";

const TIPOS_CONTRATO = [
  {
    id: "arrendamiento_habitacional",
    label: "Arrendamiento habitacional",
    icon: "🏠",
    desc: "Casa, departamento · Art. 2398 CC Yucatán",
  },
  {
    id: "arrendamiento_comercial",
    label: "Arrendamiento comercial",
    icon: "🏢",
    desc: "Local, oficina · Cód. Comercio art. 75",
  },
  {
    id: "compraventa_inmueble",
    label: "Compraventa inmueble",
    icon: "📋",
    desc: "Casa, terreno · Arts. 2248-2326 CCF",
  },
  {
    id: "servicios_mercantiles",
    label: "Servicios mercantiles",
    icon: "⚖️",
    desc: "Consultoría, representación · Cód. Comercio",
  },
];

const PASOS_ARRENDAMIENTO = [
  {
    paso: 1,
    titulo: "Tipo de arrendamiento",
    campo: "tipo_bien",
    tipo: "select",
    opciones: ["Habitacional", "Comercial - local", "Comercial - oficina", "Mixto"],
    placeholder: "Selecciona el tipo de bien",
    fundamento: "Art. 2398 CCF",
  },
  {
    paso: 2,
    titulo: "Datos del arrendador",
    campos: [
      { id: "arrendador_nombre", label: "Nombre completo", tipo: "text" },
      { id: "arrendador_rfc", label: "RFC", tipo: "text" },
      { id: "arrendador_email", label: "Correo electrónico", tipo: "email" },
    ],
  },
  {
    paso: 3,
    titulo: "Datos del arrendatario",
    campos: [
      { id: "arrendatario_nombre", label: "Nombre completo", tipo: "text" },
      { id: "arrendatario_rfc", label: "RFC", tipo: "text" },
      { id: "arrendatario_email", label: "Correo electrónico", tipo: "email" },
    ],
  },
  {
    paso: 4,
    titulo: "Bien inmueble",
    campos: [
      {
        id: "domicilio_inmueble",
        label: "Domicilio completo",
        tipo: "textarea",
        placeholder: "Calle, número, colonia, Mérida, Yucatán, C.P.",
      },
      { id: "superficie_m2", label: "Superficie en m²", tipo: "number" },
    ],
  },
  {
    paso: 5,
    titulo: "Monto y forma de pago",
    campos: [
      { id: "monto_renta_mxn", label: "Renta mensual (MXN)", tipo: "number" },
      {
        id: "forma_pago",
        label: "Forma de pago",
        tipo: "select",
        opciones: ["Plataforma digital (Stripe)", "Transferencia SPEI", "Cheque"],
      },
      { id: "dia_pago", label: "Día de pago mensual", tipo: "number", placeholder: "1-28" },
    ],
    fundamento: "Art. 2399 CCF",
  },
  {
    paso: 6,
    titulo: "Vigencia del contrato",
    campos: [
      { id: "fecha_inicio", label: "Fecha de inicio", tipo: "date" },
      {
        id: "duracion",
        label: "Duración",
        tipo: "select",
        opciones: ["6 meses", "12 meses", "24 meses", "36 meses", "Indefinido"],
      },
    ],
  },
  {
    paso: 7,
    titulo: "Depósito y garantías",
    campos: [
      {
        id: "deposito_meses",
        label: "Depósito en garantía",
        tipo: "select",
        opciones: ["1 mes de renta", "2 meses de renta", "3 meses de renta"],
      },
      {
        id: "tipo_garantia",
        label: "Garantía adicional",
        tipo: "select",
        opciones: ["Ninguna", "Aval", "Fianza", "Seguro de arrendamiento"],
      },
    ],
    fundamento: "Art. 2412 CCF",
  },
  {
    paso: 8,
    titulo: "Cláusula penal por mora",
    campos: [
      {
        id: "penalidad_mora_pct",
        label: "Porcentaje mensual de mora (%)",
        tipo: "number",
        placeholder: "2",
        default: 2,
      },
      {
        id: "dias_gracia",
        label: "Días de gracia",
        tipo: "select",
        opciones: ["0 días", "3 días", "5 días", "10 días"],
      },
    ],
    fundamento: "Art. 2117 CCF",
  },
  {
    paso: 9,
    titulo: "Servicios incluidos",
    campo: "servicios_incluidos",
    tipo: "multicheck",
    opciones: ["Agua", "Predial", "Gas", "Mantenimiento áreas comunes", "Ninguno (todos a cargo del arrendatario)"],
  },
  {
    paso: 10,
    titulo: "Auto-ejecución y tokens",
    campos: [
      {
        id: "auto_ejecucion_stripe",
        label: "Activar cobro automático mensual vía Stripe",
        tipo: "boolean",
        desc: "El sistema verificará el pago y liberará fondos automáticamente",
      },
      {
        id: "emitir_token_blockchain",
        label: "Emitir token de evidencia en Polygon blockchain",
        tipo: "boolean",
        desc: "Registro inmutable conforme art. 89 Cód. Comercio y LFEA",
      },
      {
        id: "firma_electronica",
        label: "Firma electrónica avanzada (AutenticaFIRMA)",
        tipo: "boolean",
        desc: "Cumple LFEA y equivalencia funcional art. 1803 CCF",
      },
    ],
  },
];

// ─────────────────────────────────────────────
// COMPONENTE WIZARD
// ─────────────────────────────────────────────

export default function ContractWizard({ onContratoGenerado }) {
  const [tipoSeleccionado, setTipoSeleccionado] = useState(null);
  const [pasoActual, setPasoActual] = useState(0);
  const [generando, setGenerando] = useState(false);
  const [respuestas, setRespuestas] = useState({});

  const pasos = tipoSeleccionado?.startsWith("arrendamiento")
    ? PASOS_ARRENDAMIENTO
    : PASOS_ARRENDAMIENTO; // Extender para otros tipos

  const totalPasos = pasos.length;
  const progreso = ((pasoActual + 1) / totalPasos) * 100;

  async function generarContrato(valoresFinales) {
    setGenerando(true);
    try {
      const res = await fetch("/api/contratos/generar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: tipoSeleccionado,
          respuestas: { ...respuestas, ...valoresFinales },
        }),
      });

      const data = await res.json();
      onContratoGenerado?.(data);
    } catch (err) {
      console.error("Error generando contrato:", err);
    } finally {
      setGenerando(false);
    }
  }

  // PASO 0: Selección de tipo
  if (!tipoSeleccionado) {
    return (
      <div className="max-w-2xl mx-auto p-6">
        <h1 className="text-2xl font-medium text-gray-900 mb-2">
          Nuevo contrato legal
        </h1>
        <p className="text-sm text-gray-500 mb-6">
          Selecciona el tipo de contrato. Todos cumplen con el marco legal mexicano.
        </p>

        <div className="grid grid-cols-2 gap-4">
          {TIPOS_CONTRATO.map((tipo) => (
            <button
              key={tipo.id}
              onClick={() => setTipoSeleccionado(tipo.id)}
              className="p-4 border border-gray-200 rounded-xl text-left hover:border-indigo-300 hover:bg-indigo-50 transition-all group"
            >
              <div className="text-2xl mb-2">{tipo.icon}</div>
              <div className="font-medium text-gray-900 text-sm">{tipo.label}</div>
              <div className="text-xs text-gray-500 mt-1">{tipo.desc}</div>
            </button>
          ))}
        </div>

        <p className="text-xs text-gray-400 mt-6 p-3 bg-gray-50 rounded-lg">
          ⚖️ Aviso legal: Los contratos generados son una herramienta de apoyo. 
          Se recomienda revisión por abogado colegiado para montos superiores a $500,000 MXN. 
          Noel Velázquez Prudencio · Prudencio Abogados S.C.
        </p>
      </div>
    );
  }

  const pasoInfo = pasos[pasoActual];

  return (
    <div className="max-w-2xl mx-auto p-6">
      {/* Encabezado y progreso */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-gray-500">
            Paso {pasoActual + 1} de {totalPasos}
          </span>
          <span className="text-xs text-indigo-600 font-medium">
            {pasoInfo.fundamento || ""}
          </span>
        </div>
        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-indigo-500 rounded-full transition-all duration-300"
            style={{ width: `${progreso}%` }}
          />
        </div>
        <h2 className="text-lg font-medium text-gray-900 mt-4">{pasoInfo.titulo}</h2>
      </div>

      {/* Formulario del paso */}
      <Formik
        initialValues={Object.fromEntries(
          (pasoInfo.campos || [pasoInfo]).map((c) => [c.id || c.campo, respuestas[c.id || c.campo] || ""])
        )}
        onSubmit={(valores) => {
          const nuevasRespuestas = { ...respuestas, ...valores };
          setRespuestas(nuevasRespuestas);

          if (pasoActual < totalPasos - 1) {
            setPasoActual(pasoActual + 1);
          } else {
            generarContrato(valores);
          }
        }}
      >
        {({ isSubmitting }) => (
          <Form className="space-y-4">
            {(pasoInfo.campos || []).map((campo) => (
              <div key={campo.id}>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {campo.label}
                  {campo.desc && (
                    <span className="ml-2 text-xs text-gray-400 font-normal">{campo.desc}</span>
                  )}
                </label>

                {campo.tipo === "select" ? (
                  <Field
                    as="select"
                    name={campo.id}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  >
                    <option value="">Selecciona...</option>
                    {campo.opciones?.map((op) => (
                      <option key={op} value={op}>{op}</option>
                    ))}
                  </Field>
                ) : campo.tipo === "boolean" ? (
                  <div className="flex items-center gap-3">
                    <Field
                      type="checkbox"
                      name={campo.id}
                      className="w-4 h-4 rounded border-gray-300 text-indigo-600"
                    />
                    <span className="text-sm text-gray-600">Activar</span>
                  </div>
                ) : campo.tipo === "textarea" ? (
                  <Field
                    as="textarea"
                    name={campo.id}
                    rows={3}
                    placeholder={campo.placeholder}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  />
                ) : (
                  <Field
                    type={campo.tipo}
                    name={campo.id}
                    placeholder={campo.placeholder}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  />
                )}
                <ErrorMessage name={campo.id} component="p" className="text-xs text-red-500 mt-1" />
              </div>
            ))}

            <div className="flex gap-3 pt-4">
              {pasoActual > 0 && (
                <button
                  type="button"
                  onClick={() => setPasoActual(pasoActual - 1)}
                  className="flex-1 border border-gray-200 rounded-lg py-2.5 text-sm text-gray-600 hover:bg-gray-50"
                >
                  ← Anterior
                </button>
              )}
              <button
                type="submit"
                disabled={generando}
                className="flex-1 bg-indigo-600 text-white rounded-lg py-2.5 text-sm font-medium hover:bg-indigo-700 disabled:opacity-60"
              >
                {generando
                  ? "Generando con IA..."
                  : pasoActual < totalPasos - 1
                  ? "Siguiente →"
                  : "✨ Generar contrato"}
              </button>
            </div>
          </Form>
        )}
      </Formik>
    </div>
  );
}
