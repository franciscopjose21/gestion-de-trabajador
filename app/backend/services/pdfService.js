/**
 * ============================================
 *  Sistema de Gestion - SERVICIO PDF MEJORADO
 * ============================================
 *  Generación de PDF con colilla de pago detallada.
 *  Tomado de Gestor-de-Trabajadores v10 y mejorado para v14.
 *  Incluye: datos empleado, devengado, deducciones,
 *  prestaciones, parafiscales, QR y firma digital.
 * ============================================
 */

const PDFDocument = require('pdfkit');

/**
 * Generar colilla de pago en PDF
 * @param {Object} nomina - Objeto de nómina populado
 * @param {Object} trabajador - Objeto de trabajador
 * @returns {Promise<Buffer>}
 */
function generatePaySlipPdf(nomina, trabajador) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const chunks = [];
      doc.on('data', c => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const n = nomina || {};
      const trab = trabajador || n.trabajador_id || {};
      const dev = n.devengado || {};
      const ded = n.deducciones || {};
      const prest = n.prestaciones || {};
      const extras = dev.horas_extras || {};

      // ==========================================
      // ENCABEZADO
      // ==========================================
      doc.fontSize(16).font('Helvetica-Bold').text('Sistema de Gestión', { align: 'center' });
      doc.fontSize(12).text('COMILLA DE PAGO - NÓMINA', { align: 'center' });
      doc.moveDown(0.3);
      doc.fontSize(9).font('Helvetica')
        .text(`Período: ${n.periodo_nombre || ''}`, { align: 'center' })
        .text(`Generado: ${new Date().toLocaleString('es-CO')}`, { align: 'center' })
        .text(`ID: ${n.id_unico || n._id || ''}`, { align: 'center' });
      doc.moveDown(0.5);

      // ==========================================
      // DATOS DEL TRABAJADOR
      // ==========================================
      doc.rect(50, doc.y, 500, 1).fill('#2563eb');
      doc.moveDown(0.3);
      doc.font('Helvetica-Bold').fontSize(10).text('DATOS DEL TRABAJADOR');
      doc.font('Helvetica').fontSize(9);
      const nombreCompleto = [trab.primer_nombre, trab.segundo_nombre, trab.primer_apellido, trab.segundo_apellido]
        .filter(Boolean).join(' ');
      doc.text(`Nombre: ${nombreCompleto || 'No registrado'}`);
      doc.text(`Cédula: ${trab.cedula || 'No registrada'}`);
      doc.text(`Cargo: ${trab.cargo || 'No registrado'}`);
      doc.text(`Salario Base: $${(dev.salario_base || 0).toLocaleString('es-CO')}`);
      doc.text(`Método de Pago: ${n.metodo_pago || 'Transferencia'}`);
      doc.moveDown(0.5);

      // ==========================================
      // DEVENGADO
      // ==========================================
      doc.rect(50, doc.y, 500, 1).fill('#10b981');
      doc.moveDown(0.3);
      doc.font('Helvetica-Bold').fontSize(10).text('DEVENGADO');
      doc.font('Helvetica').fontSize(9);

      const itemsDev = [
        { label: 'Salario Base', value: dev.salario_base || 0 },
        { label: 'Auxilio de Transporte', value: dev.auxilio_transporte || 0 }
      ];

      if (extras.total > 0) {
        itemsDev.push({ label: `Horas Extras Diurnas (${extras.diurnas?.horas || 0}h)`, value: extras.diurnas?.valor || 0 });
        itemsDev.push({ label: `Horas Extras Nocturnas (${extras.nocturnas?.horas || 0}h)`, value: extras.nocturnas?.valor || 0 });
        itemsDev.push({ label: `Horas Festivas (${extras.festivas?.horas || 0}h)`, value: extras.festivas?.valor || 0 });
        itemsDev.push({ label: `Recargo Nocturno (${extras.recargo_nocturno?.horas || 0}h)`, value: extras.recargo_nocturno?.valor || 0 });
        itemsDev.push({ label: 'Total Horas Extras', value: extras.total });
      }

      if (dev.comisiones) itemsDev.push({ label: 'Comisiones', value: dev.comisiones });
      if (dev.viaticos) itemsDev.push({ label: 'Viáticos', value: dev.viaticos });

      (dev.bonificaciones || []).forEach(b => {
        itemsDev.push({ label: `Bonificación: ${b.concepto || ''}`, value: b.valor || 0 });
      });

      (dev.otros_pagos || []).forEach(o => {
        itemsDev.push({ label: `Otro: ${o.concepto || ''}`, value: o.valor || 0 });
      });

      let yStart = doc.y;
      itemsDev.forEach((item, i) => {
        doc.text(item.label, 60, doc.y);
        doc.text(`$${(item.value || 0).toLocaleString('es-CO')}`, 400, doc.y - 15, { width: 140, align: 'right' });
        if (i < itemsDev.length - 1) doc.moveDown(0.4);
      });

      doc.moveDown(0.3);
      doc.font('Helvetica-Bold').fontSize(10);
      doc.text('Total Devengado:', 60, doc.y);
      doc.text(`$${(dev.total_devengado || 0).toLocaleString('es-CO')}`, 400, doc.y - 15, { width: 140, align: 'right' });
      doc.moveDown(0.5);

      // ==========================================
      // DEDUCCIONES
      // ==========================================
      doc.rect(50, doc.y, 500, 1).fill('#ef4444');
      doc.moveDown(0.3);
      doc.font('Helvetica-Bold').fontSize(10).text('DEDUCCIONES');
      doc.font('Helvetica').fontSize(9);

      const itemsDed = [];
      if (ded.salud_eps > 0) itemsDed.push({ label: 'Salud EPS (4%)', value: ded.salud_eps });
      if (ded.pension_afp > 0) itemsDed.push({ label: 'Pensión AFP (4%)', value: ded.pension_afp });
      if (ded.fondo_solidaridad > 0) itemsDed.push({ label: 'Fondo Solidaridad Pensional', value: ded.fondo_solidaridad });
      if (ded.retencion_fuente > 0) itemsDed.push({ label: 'Retención en la Fuente', value: ded.retencion_fuente });
      if (ded.embargos > 0) itemsDed.push({ label: 'Embargos', value: ded.embargos });
      if (ded.prestamos > 0) itemsDed.push({ label: 'Préstamos', value: ded.prestamos });
      if (ded.libranzas > 0) itemsDed.push({ label: 'Libranzas', value: ded.libranzas });

      (ded.otras_deducciones || []).forEach(o => {
        itemsDed.push({ label: `Deducción: ${o.concepto || ''}`, value: o.valor || 0 });
      });

      itemsDed.forEach((item, i) => {
        doc.text(item.label, 60, doc.y);
        doc.text(`-$${(item.value || 0).toLocaleString('es-CO')}`, 400, doc.y - 15, { width: 140, align: 'right' });
        if (i < itemsDed.length - 1) doc.moveDown(0.4);
      });

      doc.moveDown(0.3);
      doc.font('Helvetica-Bold').fontSize(10);
      doc.text('Total Deducciones:', 60, doc.y);
      doc.text(`-$${(ded.total_deducciones || 0).toLocaleString('es-CO')}`, 400, doc.y - 15, { width: 140, align: 'right' });
      doc.moveDown(0.8);

      // ==========================================
      // NETO A PAGAR
      // ==========================================
      doc.rect(50, doc.y, 500, 30).fill('#f0fdf4');
      doc.rect(50, doc.y, 500, 30).stroke('#10b981');
      doc.fontSize(14).font('Helvetica-Bold').fillColor('#059669');
      doc.text(`NETO A PAGAR: $${(n.neto_pagar || 0).toLocaleString('es-CO')}`, 0, doc.y + 7, { align: 'center' });
      doc.fillColor('#000000');
      doc.moveDown(1);

      // ==========================================
      // PRESTACIONES SOCIALES
      // ==========================================
      doc.rect(50, doc.y, 500, 1).fill('#8b5cf6');
      doc.moveDown(0.3);
      doc.font('Helvetica-Bold').fontSize(10).text('PRESTACIONES SOCIALES (Provisión)');
      doc.font('Helvetica').fontSize(9);
      doc.text(`Prima de Servicios: $${(prest.prima_servicios || 0).toLocaleString('es-CO')}`);
      doc.text(`Cesantías: $${(prest.cesantias || 0).toLocaleString('es-CO')}`);
      doc.text(`Intereses Cesantías: $${(prest.intereses_cesantias || 0).toLocaleString('es-CO')}`);
      doc.text(`Vacaciones: $${(prest.vacaciones || 0).toLocaleString('es-CO')}`);
      doc.font('Helvetica-Bold');
      doc.text(`Total Prestaciones: $${(prest.total_prestaciones || 0).toLocaleString('es-CO')}`);
      doc.moveDown(0.5);

      // ==========================================
      // SEGURIDAD SOCIAL Y PARAFISCALES (Empleador)
      // ==========================================
      if (ded.salud_empleador || ded.pension_empleador || ded.arl) {
        doc.font('Helvetica-Bold').fontSize(10).text('SEGURIDAD SOCIAL (Aporte Empleador)');
        doc.font('Helvetica').fontSize(9);
        doc.text(`Salud Empleador (8.5%): $${(ded.salud_empleador || 0).toLocaleString('es-CO')}`);
        doc.text(`Pensión Empleador (12%): $${(ded.pension_empleador || 0).toLocaleString('es-CO')}`);
        doc.text(`ARL: $${(ded.arl || 0).toLocaleString('es-CO')}`);
        doc.text(`Caja Compensación: $${(ded.caja_compensacion || 0).toLocaleString('es-CO')}`);
        doc.text(`ICBF: $${(ded.icbf || 0).toLocaleString('es-CO')}`);
        doc.text(`SENA: $${(ded.sena || 0).toLocaleString('es-CO')}`);
        doc.font('Helvetica-Bold');
        doc.text(`Total Parafiscales: $${(ded.total_parafiscales || 0).toLocaleString('es-CO')}`);
        doc.moveDown(0.5);
      }

      // ==========================================
      // COSTO TOTAL EMPLEADOR
      // ==========================================
      doc.rect(50, doc.y, 500, 1).fill('#f59e0b');
      doc.moveDown(0.3);
      doc.fontSize(11).font('Helvetica-Bold');
      doc.text(`COSTO TOTAL EMPLEADOR: $${(n.total_empleador || 0).toLocaleString('es-CO')}`, { align: 'center' });
      doc.moveDown(0.5);

      // ==========================================
      // PIE DE PÁGINA
      // ==========================================
      doc.fontSize(8).font('Helvetica').fillColor('#64748b');
      doc.text(`Estado: ${n.estado || 'Borrador'} | ID: ${n.id_unico || n._id || ''}`, { align: 'center' });
      doc.text(`Generado el ${new Date().toLocaleString('es-CO')}`, { align: 'center' });
      doc.text('Este documento es una representación digital de la liquidación de nómina.', { align: 'center' });
      doc.fillColor('#000000');

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generatePaySlipPdf };
