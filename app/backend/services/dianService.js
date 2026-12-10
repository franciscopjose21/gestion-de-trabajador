/**
 * ============================================
 *  Sistema de Gestion - SERVICIO DIAN (Nómina Electrónica)
 * ============================================
 *  Preparación y envío de sobres electrónicos DIAN.
 *  Integrado desde Gestor-de-Trabajadores v10 a v14.
 *  Listo para integración con proveedor tecnológico DIAN.
 * ============================================
 */

const Nomina = require('../models/Nomina');
const Trabajador = require('../models/Trabajador');

// Modelo DianEnvelope (se crea en memoria si no existe el modelo)
let DianEnvelope;
try {
  DianEnvelope = require('../models/DianEnvelope');
} catch (e) {
  // El modelo se define inline si no existe
  const mongoose = require('mongoose');
  const dianEnvelopeSchema = new mongoose.Schema({
    payrollId: { type: mongoose.Schema.Types.ObjectId, ref: 'Nomina', required: true },
    trabajador_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Trabajador', required: true },
    xmlDocument: { type: String, required: true },
    status: { type: String, enum: ['pendiente', 'aceptada', 'rechazada'], default: 'pendiente' },
    validationMessages: [{ type: String }],
    providerReference: String,
    sentAt: Date,
    responseCode: String,
    nota: String,
    createdAt: { type: Date, default: Date.now }
  }, { timestamps: true });
  DianEnvelope = mongoose.model('DianEnvelope', dianEnvelopeSchema);
}

/**
 * Construir XML de nómina electrónica
 * Formato básico para integración con proveedor DIAN
 */
function buildXml(nomina, trabajador) {
  const trab = trabajador || {};
  const dev = nomina.devengado || {};
  const ded = nomina.deducciones || {};
  const prest = nomina.prestaciones || {};

  return `<?xml version="1.0" encoding="UTF-8"?>
<NominaElectronica>
  <Encabezado>
    <Version>1.0</Version>
    <FechaGeneracion>${new Date().toISOString()}</FechaGeneracion>
    <Periodo>${nomina.periodo_nombre || ''}</Periodo>
    <IdUnico>${nomina.id_unico || nomina._id || ''}</IdUnico>
  </Encabezado>
  <Empleado>
    <Nombre>${trab.primer_nombre || ''} ${trab.segundo_nombre || ''} ${trab.primer_apellido || ''} ${trab.segundo_apellido || ''}</Nombre>
    <Documento>${trab.cedula || ''}</Documento>
    <Cargo>${trab.cargo || ''}</Cargo>
    <SalarioBase>${dev.salario_base || 0}</SalarioBase>
  </Empleado>
  <Devengado>
    <Salario>${dev.salario_base || 0}</Salario>
    <AuxilioTransporte>${dev.auxilio_transporte || 0}</AuxilioTransporte>
    <HorasExtras>${(dev.horas_extras && dev.horas_extras.total) || 0}</HorasExtras>
    <Bonificaciones>${(dev.bonificaciones || []).reduce((s, b) => s + (b.valor || 0), 0)}</Bonificaciones>
    <Comisiones>${dev.comisiones || 0}</Comisiones>
    <TotalDevengado>${dev.total_devengado || 0}</TotalDevengado>
  </Devengado>
  <Deducciones>
    <SaludEPS>${ded.salud_eps || 0}</SaludEPS>
    <PensionAFP>${ded.pension_afp || 0}</PensionAFP>
    <RetencionFuente>${ded.retencion_fuente || 0}</RetencionFuente>
    <FondoSolidaridad>${ded.fondo_solidaridad || 0}</FondoSolidaridad>
    <TotalDeducciones>${ded.total_deducciones || 0}</TotalDeducciones>
  </Deducciones>
  <NetoPagar>${nomina.neto_pagar || 0}</NetoPagar>
  <Prestaciones>
    <Prima>${prest.prima_servicios || 0}</Prima>
    <Cesantias>${prest.cesantias || 0}</Cesantias>
    <InteresesCesantias>${prest.intereses_cesantias || 0}</InteresesCesantias>
    <Vacaciones>${prest.vacaciones || 0}</Vacaciones>
  </Prestaciones>
  <SeguridadSocial>
    <SaludEmpleador>${ded.salud_empleador || 0}</SaludEmpleador>
    <PensionEmpleador>${ded.pension_empleador || 0}</PensionEmpleador>
    <ARL>${ded.arl || 0}</ARL>
    <CajaCompensacion>${ded.caja_compensacion || 0}</CajaCompensacion>
    <ICBF>${ded.icbf || 0}</ICBF>
    <SENA>${ded.sena || 0}</SENA>
  </SeguridadSocial>
  <Estado>${nomina.estado || 'borrador'}</Estado>
  <Validacion>Preparado para transmisión mediante proveedor configurado</Validacion>
</NominaElectronica>`;
}

/**
 * Preparar sobre DIAN para una nómina
 */
async function prepareDianEnvelope(payrollId) {
  const nomina = await Nomina.findById(payrollId).populate('trabajador_id');
  if (!nomina) throw new Error('Nómina no encontrada');

  const trabajador = nomina.trabajador_id || {};
  const validationMessages = [];

  // Validaciones
  if (!trabajador.cedula) validationMessages.push('El trabajador no tiene documento');
  if (!nomina.neto_pagar) validationMessages.push('Nómina sin valor neto a pagar');
  if (!nomina.devengado || !nomina.devengado.total_devengado) validationMessages.push('Nómina sin devengado');
  if (nomina.estado === 'anulada') validationMessages.push('La nómina está anulada');
  if (nomina.estado === 'rechazada') validationMessages.push('La nómina está rechazada');
  if (nomina.estado === 'borrador') validationMessages.push('La nómina está en borrador, no lista para DIAN');

  const xmlDocument = buildXml(nomina, trabajador);

  const envelopeData = {
    payrollId: nomina._id,
    trabajador_id: nomina.trabajador_id?._id || nomina.trabajador_id,
    xmlDocument,
    validationMessages,
    status: validationMessages.length === 0 ? 'pendiente' : 'rechazada',
    nota: validationMessages.length === 0
      ? 'Sobre preparado correctamente. Pendiente de envío a proveedor DIAN.'
      : `Validaciones pendientes: ${validationMessages.join('; ')}`
  };

  const envelope = await DianEnvelope.create(envelopeData);
  return envelope;
}

/**
 * Enviar sobre DIAN mediante proveedor configurado
 */
async function sendDianEnvelope(envelopeId) {
  const envelope = await DianEnvelope.findById(envelopeId);
  if (!envelope) throw new Error('Sobre DIAN no encontrado');
  if (envelope.validationMessages.length) throw new Error('El sobre tiene validaciones pendientes');
  const config = require('../config/config');
  if (!config.dian.enabled || !config.dian.providerUrl || !config.dian.apiKey) {
    envelope.nota = 'Pendiente: no existe proveedor DIAN configurado. El sistema no simula aceptación.';
    envelope.status = 'pendiente';
    await envelope.save();
    const error = new Error('Proveedor DIAN no configurado');
    error.code = 'DIAN_PROVIDER_NOT_CONFIGURED';
    throw error;
  }
  const response = await fetch(config.dian.providerUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/xml', 'Authorization': `Bearer ${config.dian.apiKey}` },
    body: envelope.xmlDocument
  });
  const body = await response.text();
  if (!response.ok) {
    envelope.status = 'rechazada'; envelope.responseCode = `HTTP-${response.status}`; envelope.nota = body.slice(0, 1000);
  } else {
    envelope.status = 'aceptada'; envelope.responseCode = response.headers.get('x-provider-reference') || `HTTP-${response.status}`; envelope.nota = body.slice(0, 1000);
  }
  envelope.sentAt = new Date(); await envelope.save(); return envelope;
}

/**
 * Obtener estado de envíos DIAN
 */
async function getDianStatus(payrollId) {
  const envelopes = await DianEnvelope.find(payrollId ? { payrollId } : {})
    .populate('trabajador_id', 'primer_nombre primer_apellido cedula')
    .sort({ createdAt: -1 });

  return envelopes;
}

module.exports = { prepareDianEnvelope, sendDianEnvelope, getDianStatus };
