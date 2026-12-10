/**
 * ============================================
 *  Sistema de Gestion - CALCULADORA DE NÓMINA
 * ============================================
 *  Cálculos de liquidacion mensual, seguridad social,
 *  prestaciones sociales, parafiscales y retención.
 *
 *  MEJORADO v14+:
 *  - Usa PayrollSettings para valores parametrizables
 *  - SMMLV, AuxTransporte y tasas desde BD
 *  - Mantiene compatibilidad con valores hardcodeados como fallback
 * ============================================
 */

const mongoose = require('mongoose');
const config = require('../../config/config');

// ============================================
// VALORES POR DEFECTO (fallback sin PayrollSettings)
// ============================================
const SMMLV = 1300000;
const AUXILIO_TRANSPORTE = 162000;
const UVT = 47065; // Unidad de Valor Tributario 2024

const PORCENTAJES_DEFECTO = {
    salud_empleado: 0.04,
    pension_empleado: 0.04,
    fondo_solidaridad: 0.01,
    salud_empleador: 0.085,
    pension_empleador: 0.12,
    arl: {
        riesgo_1: 0.00522,
        riesgo_2: 0.01044,
        riesgo_3: 0.02436,
        riesgo_4: 0.04350,
        riesgo_5: 0.06960
    },
    caja_compensacion: 0.04,
    icbf: 0.03,
    sena: 0.02,
    prima_servicios: 0.0833,
    cesantias: 0.0833,
    intereses_cesantias: 0.01,
    vacaciones: 0.0417
};

const HORAS_EXTRA = {
    diurna: { recargo: 1.25 },
    nocturna: { recargo: 1.75 },
    festiva_diurna: { recargo: 2.00 },
    festiva_nocturna: { recargo: 2.50 },
    recargo_nocturno: { recargo: 1.35 }
};

const TABLA_RETENCION = [
    { desde: 0, hasta: 95, tarifa: 0, resta: 0 },
    { desde: 95, hasta: 150, tarifa: 0.19, resta: 18 },
    { desde: 150, hasta: 360, tarifa: 0.28, resta: 32 },
    { desde: 360, hasta: 999999, tarifa: 0.33, resta: 50 }
];

class NominaCalculator {

    /**
     * Obtener configuración activa de PayrollSettings
     */
    static async getSettings() {
        try {
            const PayrollSettings = require('../../models/PayrollSettings');
            const settings = config.isProduction
                ? await PayrollSettings.findOne({ activo: true }).sort({ effectiveFrom: -1, createdAt: -1 })
                : await PayrollSettings.getActive();
            return settings;
        } catch (e) {
            return null;
        }
    }

    /**
     * Convertir PayrollSettings a formato de porcentajes
     */
    static adaptSettings(settings) {
        if (!settings) return null;
        const sr = settings.socialRates || {};
        const ar = sr.arl || {};
        return {
            minimumWage: settings.minimumWage || SMMLV,
            transportAllowance: settings.transportAllowance || AUXILIO_TRANSPORTE,
            uvt: settings.uvt || UVT,
            retentionTable: settings.retentionTable || null,
            salud_empleado: sr.health || PORCENTAJES_DEFECTO.salud_empleado,
            pension_empleado: sr.pension || PORCENTAJES_DEFECTO.pension_empleado,
            fondo_solidaridad: PORCENTAJES_DEFECTO.fondo_solidaridad,
            salud_empleador: sr.salud_empleador || PORCENTAJES_DEFECTO.salud_empleador,
            pension_empleador: sr.pension_empleador || PORCENTAJES_DEFECTO.pension_empleador,
            arl: {
                riesgo_1: ar[1] || PORCENTAJES_DEFECTO.arl.riesgo_1,
                riesgo_2: ar[2] || PORCENTAJES_DEFECTO.arl.riesgo_2,
                riesgo_3: ar[3] || PORCENTAJES_DEFECTO.arl.riesgo_3,
                riesgo_4: ar[4] || PORCENTAJES_DEFECTO.arl.riesgo_4,
                riesgo_5: ar[5] || PORCENTAJES_DEFECTO.arl.riesgo_5
            },
            caja_compensacion: sr.caja || PORCENTAJES_DEFECTO.caja_compensacion,
            icbf: sr.icbf || PORCENTAJES_DEFECTO.icbf,
            sena: sr.sena || PORCENTAJES_DEFECTO.sena,
            prima_servicios: PORCENTAJES_DEFECTO.prima_servicios,
            cesantias: PORCENTAJES_DEFECTO.cesantias,
            intereses_cesantias: PORCENTAJES_DEFECTO.intereses_cesantias,
            vacaciones: PORCENTAJES_DEFECTO.vacaciones,
            overtimeMultipliers: settings.overtimeMultipliers || null,
            wageTable: settings.wageTable || null,
            retentionTable: settings.retentionTable || null
        };
    }

    /**
     * Calcular liquidacion mensual completa (versión asíncrona con PayrollSettings)
     */
    static async liquidarMensualAsync(trabajador, options = {}) {
        let pct = null;
        let settings = null;
        if (options.settings) {
            settings = options.settings;
            pct = NominaCalculator.adaptSettings(settings);
        } else {
            settings = await NominaCalculator.getSettings();
            pct = NominaCalculator.adaptSettings(settings);
        }
        if (!settings && config.isProduction) throw new Error('Configuración de nómina vigente no disponible en producción');
        const result = NominaCalculator._liquidarConPct(trabajador, options, pct);
        if (settings) result._payrollSettings = { id: settings._id, version: settings.version, effectiveFrom: settings.effectiveFrom };
        return result;
    }

    /**
     * Calcular liquidacion mensual completa (síncrona, compatibilidad)
     */
    static liquidarMensual(trabajador, options = {}) {
        const pct = options._porcentajes || null;
        return NominaCalculator._liquidarConPct(trabajador, options, pct);
    }

    /**
     * Lógica interna de liquidación (compartida sync/async)
     */
    static _liquidarConPct(trabajador, options = {}, pct = null) {
        const salarioMinimo = pct?.minimumWage || SMMLV;
        const auxilioTransporteValor = pct?.transportAllowance || AUXILIO_TRANSPORTE;
        const uvtValor = pct?.uvt || UVT;

        const trabTransportElig = options.transportEligibility !== undefined
            ? options.transportEligibility
            : (trabajador.transportEligibility !== undefined ? trabajador.transportEligibility : null);

        const salarioBase = trabajador.salario_base || salarioMinimo;
        const riesgo = options.riesgo_arl || 3;
        const horasExtras = options.horas_extras || { diurnas: 0, nocturnas: 0, festivas: 0, recargo_nocturno: 0 };
        const dias = options.dias_laborados || 30;

        let pagaAuxilio;
        if (trabTransportElig === true) {
            pagaAuxilio = true;
        } else if (trabTransportElig === false) {
            pagaAuxilio = false;
        } else {
            pagaAuxilio = salarioBase <= 2 * salarioMinimo;
        }
        const fechaPago = options.fecha_pago || new Date();

        // ========================================
        // DEVENGADO
        // ========================================
        const salarioProporcional = (salarioBase / 30) * dias;
        const auxilioTransporte = pagaAuxilio ? (auxilioTransporteValor / 30) * dias : 0;
        const valorHora = salarioBase / 240;

        const otMult = pct?.overtimeMultipliers || null;

        const extras = {
            diurnas: {
                horas: horasExtras.diurnas,
                valor: Math.round(valorHora * (otMult?.diurnal || HORAS_EXTRA.diurna.recargo) * horasExtras.diurnas)
            },
            nocturnas: {
                horas: horasExtras.nocturnas,
                valor: Math.round(valorHora * (otMult?.nocturnal || HORAS_EXTRA.nocturna.recargo) * horasExtras.nocturnas)
            },
            festivas: {
                horas: horasExtras.festivas,
                valor: Math.round(valorHora * (otMult?.festive || HORAS_EXTRA.festiva_diurna.recargo) * horasExtras.festivas)
            },
            recargo_nocturno: {
                horas: horasExtras.recargo_nocturno,
                valor: Math.round(valorHora * (otMult?.recargo_nocturno || HORAS_EXTRA.recargo_nocturno.recargo) * horasExtras.recargo_nocturno)
            },
            total: 0
        };
        extras.total = extras.diurnas.valor + extras.nocturnas.valor + extras.festivas.valor + extras.recargo_nocturno.valor;

        const bonificaciones = options.bonificaciones || [];
        const totalBonos = bonificaciones.reduce((s, b) => s + (b.valor || 0), 0);
        const comisiones = options.comisiones || 0;
        const viaticos = options.viaticos || 0;
        const otrosPagos = options.otros_pagos || [];
        const totalOtros = otrosPagos.reduce((s, o) => s + (o.valor || 0), 0);

        const totalDevengado = Math.round(salarioProporcional + auxilioTransporte + extras.total + totalBonos + comisiones + viaticos + totalOtros);

        // ========================================
        // DEDUCCIONES EMPLEADO
        // ========================================
        const saludEPS = Math.round(salarioProporcional * (pct?.salud_empleado || PORCENTAJES_DEFECTO.salud_empleado));
        const pensionAFP = Math.round(salarioProporcional * (pct?.pension_empleado || PORCENTAJES_DEFECTO.pension_empleado));

        const aplicaFondoSolidaridad = salarioBase > 4 * salarioMinimo;
        const fondoSolidaridad = aplicaFondoSolidaridad ? Math.round(salarioProporcional * (pct?.fondo_solidaridad || PORCENTAJES_DEFECTO.fondo_solidaridad)) : 0;

        const retencion = this.calcularRetencionFuente(totalDevengado, {
            wageTable: pct?.wageTable || null,
            retentionTable: pct?.retentionTable || null,
            uvt: uvtValor,
            minimumWage: salarioMinimo
        });

        const embargos = options.embargos || 0;
        const prestamos = options.prestamos || 0;
        const libranzas = options.libranzas || 0;
        const otrasDeducciones = options.otras_deducciones || [];

        const totalDeducciones = saludEPS + pensionAFP + fondoSolidaridad + retencion.retencion +
            embargos + prestamos + libranzas + otrasDeducciones.reduce((s, o) => s + (o.valor || 0), 0);

        // ========================================
        // DEDUCCIONES EMPLEADOR (Parafiscales + Seguridad Social)
        // ========================================
        const arlRates = pct?.arl || PORCENTAJES_DEFECTO.arl;
        const arlKey = 'riesgo_' + riesgo;
        const arlTasa = arlRates[arlKey] || arlRates['riesgo_3'] || PORCENTAJES_DEFECTO.arl.riesgo_3;

        const saludEmpleador = Math.round(salarioProporcional * (pct?.salud_empleador || PORCENTAJES_DEFECTO.salud_empleador));
        const pensionEmpleador = Math.round(salarioProporcional * (pct?.pension_empleador || PORCENTAJES_DEFECTO.pension_empleador));
        const arl = Math.round(salarioProporcional * arlTasa);
        const cajaCompensacion = Math.round(salarioProporcional * (pct?.caja_compensacion || PORCENTAJES_DEFECTO.caja_compensacion));
        const icbf = Math.round(salarioProporcional * (pct?.icbf || PORCENTAJES_DEFECTO.icbf));
        const sena = Math.round(salarioProporcional * (pct?.sena || PORCENTAJES_DEFECTO.sena));

        const totalParafiscales = saludEmpleador + pensionEmpleador + arl + cajaCompensacion + icbf + sena;

        // ========================================
        // PRESTACIONES SOCIALES (Provisiones)
        // ========================================
        const basePrestaciones = salarioProporcional + auxilioTransporte;
        const primaServicios = Math.round(basePrestaciones * (pct?.prima_servicios || PORCENTAJES_DEFECTO.prima_servicios));
        const cesantias = Math.round(basePrestaciones * (pct?.cesantias || PORCENTAJES_DEFECTO.cesantias));
        const interesesCesantias = Math.round(cesantias * (pct?.intereses_cesantias || PORCENTAJES_DEFECTO.intereses_cesantias));
        const vacaciones = Math.round(salarioProporcional * (pct?.vacaciones || PORCENTAJES_DEFECTO.vacaciones));

        const totalPrestaciones = primaServicios + cesantias + interesesCesantias + vacaciones;

        // ========================================
        // TOTALES FINALES
        // ========================================
        const netoPagar = totalDevengado - totalDeducciones;
        const totalEmpleador = totalDevengado + totalParafiscales + totalPrestaciones;

        return {
            periodo: {
                year: fechaPago.getFullYear(),
                mes: fechaPago.getMonth() + 1,
                dias_laborados: dias,
                fecha_inicio: options.fecha_inicio,
                fecha_fin: options.fecha_fin,
                fecha_pago: fechaPago
            },
            devengado: {
                salario_base: Math.round(salarioProporcional),
                auxilio_transporte: Math.round(auxilioTransporte),
                horas_extras: extras,
                bonificaciones,
                comisiones,
                viaticos: Math.round(viaticos),
                otros_pagos: otrosPagos,
                total_devengado: totalDevengado
            },
            deducciones: {
                salud_eps: saludEPS,
                pension_afp: pensionAFP,
                fondo_solidaridad: fondoSolidaridad,
                salud_empleador: saludEmpleador,
                pension_empleador: pensionEmpleador,
                arl,
                caja_compensacion: cajaCompensacion,
                icbf,
                sena,
                total_parafiscales: totalParafiscales,
                retencion_fuente: retencion.retencion,
                base_retencion: retencion.base,
                embargos,
                prestamos,
                libranzas,
                otras_deducciones: otrasDeducciones,
                total_deducciones: totalDeducciones
            },
            prestaciones: {
                prima_servicios: primaServicios,
                cesantias,
                intereses_cesantias: interesesCesantias,
                vacaciones,
                total_prestaciones: totalPrestaciones
            },
            total_empleado: netoPagar,
            total_empleador: totalEmpleador,
            neto_pagar: netoPagar,
            auxilio_aplica: pagaAuxilio,
            valor_hora: Math.round(valorHora),
            valor_dia: Math.round(salarioBase / 30),
            _settings_used: pct ? {
                minimumWage: salarioMinimo,
                uvt: pct?.uvt || UVT,
                transportAllowance: auxilioTransporteValor,
                transportEligibility: trabTransportElig
            } : null
        };
    }

    /**
     * Calcular retención en la fuente
     * Soporta tabla UVT estándar o tabla personalizada desde settings
     */
    static calcularRetencionFuente(salarioMensual, options = {}) {
        const ingresosAnuales = salarioMensual * 12;
        const uvtValor = options.uvt || UVT;

        // Tabla de retención configurable por vigencia
        if (options.retentionTable && options.retentionTable.length > 0) {
            const table = options.retentionTable;
            const uvtIngresos = ingresosAnuales / uvtValor;
            const tramo = table.find(t => uvtIngresos >= t.min && uvtIngresos <= t.max);
            if (tramo) return { retencion: Math.max(0, Math.round(((uvtIngresos * tramo.rate - (tramo.subtract || 0)) * uvtValor) / 12)), base: Math.round(salarioMensual), tramo: 'configurable', table: true };
        }

        // Si hay tabla personalizada (wageTable), usarla
        if (options.wageTable && options.wageTable.length > 0) {
            const table = options.wageTable;
            const bracket = table.find(item => ingresosAnuales >= item.min && ingresosAnuales <= item.max);
            if (bracket && bracket.rate > 0) {
                const retencionAnual = ingresosAnuales * bracket.rate;
                const retencionMensual = Math.round(retencionAnual / 12);
                return { retencion: Math.max(0, retencionMensual), base: Math.round(ingresosAnuales / 12), tramo: 'personalizado', table: true };
            }
            return { retencion: 0, base: 0, tramo: 'Exento', table: true };
        }

        // Tabla UVT estándar
        const uvtIngresos = ingresosAnuales / uvtValor;

        for (const tramo of TABLA_RETENCION) {
            if (uvtIngresos > tramo.desde && uvtIngresos <= tramo.hasta) {
                const baseGravable = uvtIngresos - tramo.desde;
                const impuestoUVT = (baseGravable * tramo.tarifa) + (tramo.resta || 0);
                const saludPensionAnual = (salarioMensual * 0.08) * 12;
                const ingresosNetos = ingresosAnuales - saludPensionAnual;
                const uvtNetos = ingresosNetos / uvtValor;

                if (uvtNetos <= 95) return { retencion: 0, base: 0, tramo: 'Exento' };

                const baseGravableNeto = Math.max(0, uvtNetos - 95);
                for (const t of TABLA_RETENCION) {
                    if (uvtNetos > t.desde && uvtNetos <= t.hasta) {
                        const impuesto = (baseGravableNeto * t.tarifa) + (t.resta || 0);
                        const retencionMensual = Math.round((impuesto * uvtValor) / 12);
                        return { retencion: Math.max(0, retencionMensual), base: Math.round(ingresosNetos / 12), tramo: uvtIngresos };
                    }
                }
            }
        }

        return { retencion: 0, base: 0, tramo: 'Exento' };
    }

    /**
     * Calcular liquidacion definitiva (retiro)
     */
    static liquidarDefinitiva(trabajador, fechaRetiro, options = {}) {
        const salarioMinimo = options.minimumWage || SMMLV;
        const auxilioTransporteValor = options.transportAllowance || AUXILIO_TRANSPORTE;

        if (!trabajador.fecha_ingreso) throw new Error('El trabajador no tiene fecha de ingreso registrada');

        const fechaIngreso = new Date(trabajador.fecha_ingreso);
        const fechaFin = new Date(fechaRetiro);
        const salarioBase = trabajador.salario_base || salarioMinimo;
        const pagaAuxilio = salarioBase <= 2 * salarioMinimo;

        const diasSemestre = Math.min(180, Math.floor((fechaFin - fechaIngreso) / (1000 * 60 * 60 * 24)));

        const prima = Math.round((salarioBase + (pagaAuxilio ? auxilioTransporteValor : 0)) * (diasSemestre / 360));
        const cesantias = Math.round(salarioBase * (diasSemestre / 360));
        const interesesCesantias = Math.round(cesantias * 0.12 * (diasSemestre / 360));

        const anosServicio = (fechaFin - fechaIngreso) / (365.25 * 24 * 60 * 60 * 1000);
        const diasVacaciones = Math.min(15, Math.round(15 * (anosServicio % 1)));
        const vacaciones = Math.round((salarioBase / 30) * diasVacaciones);

        return {
            trabajador: (trabajador.primer_nombre || '') + ' ' + (trabajador.primer_apellido || ''),
            cedula: trabajador.cedula,
            fecha_ingreso: fechaIngreso,
            fecha_retiro: fechaFin,
            salario_base: salarioBase,
            auxilio_transporte: pagaAuxilio,
            total_dias: diasSemestre,
            prima_servicios: prima,
            cesantias,
            intereses_cesantias: interesesCesantias,
            vacaciones,
            total_liquidacion: prima + cesantias + interesesCesantias + vacaciones
        };
    }

    /**
     * Calcular horas extras según normativa
     */
    static calcularHorasExtras(salarioBase, horas = {}, multipliers = null) {
        const valorHora = salarioBase / 240;
        const m = multipliers || HORAS_EXTRA;
        return {
            diurnas: { horas: horas.diurnas || 0, valor: Math.round(valorHora * m.diurna.recargo * (horas.diurnas || 0)) },
            nocturnas: { horas: horas.nocturnas || 0, valor: Math.round(valorHora * m.nocturna.recargo * (horas.nocturnas || 0)) },
            festivas: { horas: horas.festivas || 0, valor: Math.round(valorHora * m.festiva_diurna.recargo * (horas.festivas || 0)) },
            recargo_nocturno: { horas: horas.recargo_nocturno || 0, valor: Math.round(valorHora * m.recargo_nocturno.recargo * (horas.recargo_nocturno || 0)) },
            total: 0
        };
    }

    /**
     * Calcular PILA (Planilla Integrada de liquidacion de Aportes)
     */
    static calcularPILA(trabajadores, options = {}) {
        const pct = options._porcentajes || null;
        const salarioMinimo = pct?.minimumWage || SMMLV;

        return {
            total_salarios: trabajadores.reduce((s, t) => s + (t.salario_base || salarioMinimo), 0),
            total_salud: trabajadores.reduce((s, t) => s + Math.round((t.salario_base || salarioMinimo) * (pct?.salud_empleador || PORCENTAJES_DEFECTO.salud_empleador)), 0),
            total_pension: trabajadores.reduce((s, t) => s + Math.round((t.salario_base || salarioMinimo) * (pct?.pension_empleador || PORCENTAJES_DEFECTO.pension_empleador)), 0),
            total_arl: trabajadores.reduce((s, t) => s + Math.round((t.salario_base || salarioMinimo) * 0.00522), 0),
            total_caja: trabajadores.reduce((s, t) => s + Math.round((t.salario_base || salarioMinimo) * (pct?.caja_compensacion || PORCENTAJES_DEFECTO.caja_compensacion)), 0),
            total_icbf: trabajadores.reduce((s, t) => s + Math.round((t.salario_base || salarioMinimo) * (pct?.icbf || PORCENTAJES_DEFECTO.icbf)), 0),
            total_sena: trabajadores.reduce((s, t) => s + Math.round((t.salario_base || salarioMinimo) * (pct?.sena || PORCENTAJES_DEFECTO.sena)), 0),
            gran_total: 0
        };
    }
}

module.exports = NominaCalculator;
